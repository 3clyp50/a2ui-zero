// The Options menu of a suggested chat. Lists come from Agent Zero when opened, never from the agent.
import { callJsonApi } from "/js/api.js";
import { callJsExtensions } from "/js/extensions.js";
import { store as chats } from "/components/sidebar/chats/chats-store.js";

const OVERRIDE = "/plugins/_model_config/model_override";
const menus = new Map(); // card key -> the options its menu shows

const currentProject = () => chats.selectedContext?.project?.name || "";

function element(tag, className, text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

/**
 * One option is one row: { id, label, value, choices | control, apply }.
 * `choices` ([{ key, label }]) draws a list, a true/false `value` draws a switch, and `control`
 * takes an element of your own. `apply(contextId, value)` prepares the new chat before its first message.
 */
async function builtInOptions(contextId) {
  const [projects, agents, models, override] = await Promise.all([
    callJsonApi("/projects", { action: "list_options" }),
    callJsonApi("/agents", { action: "list" }),
    callJsonApi("/plugins/_model_config/model_presets", { action: "get" }),
    callJsonApi(OVERRIDE, { action: "get", context_id: contextId }),
  ]);
  const failed = [projects, agents].find(result => !result.ok);
  if (failed) throw new Error(failed.error || "Chat options could not be loaded.");
  const options = [
    { id: "project", label: "Project", value: currentProject(), // a chat is created inside its project
      choices: [{ key: "", label: "No project" }, ...projects.data] },
    { id: "agent", label: "Agent profile", value: "", choices: [{ key: "", label: "Default" }, ...agents.data],
      apply: (context, agent) => agent && callJsonApi("/agent_profile_set", { context_id: context, agent_profile: agent }) },
  ];
  if (override.allowed) {
    const current = override.effective_preset ? `${override.effective_preset} (this chat)` : "Same as this chat";
    const presets = models.presets.filter(preset => preset.name).map(({ name }) => ({ key: name, label: name }));
    options.push({ id: "preset", label: "Model preset", value: "", choices: [{ key: "", label: current }, ...presets],
      apply: (context, preset) => preset && callJsonApi(OVERRIDE, { action: "set_preset", context_id: context, preset_name: preset }) });
  }
  return options;
}

function controlFor(option) {
  if (option.control) return option.control;
  if (option.choices) {
    const wrapper = element("span", "a2ui-menu-select"), select = element("select", ""), chevron = element("x-icon", "");
    select.append(...option.choices.map(({ key, label }) => new Option(label, key)));
    select.value = option.value;
    select.addEventListener("change", () => { option.value = select.value; });
    chevron.setAttribute("name", "expand_more");
    wrapper.append(select, chevron);
    return wrapper;
  }
  const toggle = element("input", "a2ui-menu-switch");
  toggle.type = "checkbox";
  toggle.setAttribute("role", "switch");
  toggle.checked = option.value;
  toggle.addEventListener("change", () => { option.value = toggle.checked; });
  return toggle;
}

function row(option) {
  const node = element("label", "a2ui-menu-row");
  node.dataset.option = option.id;
  node.append(element("span", "a2ui-menu-label", option.label), controlFor(option));
  return node;
}

function promptPreview(prompt) {
  const details = element("details", "a2ui-menu-prompt"), summary = element("summary", "a2ui-menu-row");
  const label = element("span", "a2ui-menu-label", "Show prompt"), chevron = element("x-icon", "");
  chevron.setAttribute("name", "expand_more");
  summary.append(label, chevron);
  details.append(summary, element("p", "a2ui-prompt", prompt));
  details.addEventListener("toggle", () => { label.textContent = details.open ? "Hide prompt" : "Show prompt"; });
  return details;
}

export async function fillSettings(panel, key, contextId, prompt) {
  const options = await builtInOptions(contextId);
  await callJsExtensions("a2ui_chat_options", { options, contextId, prompt });
  for (const option of options) option.value = menus.get(key)?.find(({ id }) => id === option.id)?.value ?? option.value;
  menus.set(key, options);
  panel.replaceChildren(...options.map(row), promptPreview(prompt));
}

/** Start the suggested chat in the background and return its ID. The open chat and its composer stay as they are. */
export async function startChat(key, contextId, message, nest) {
  const options = menus.get(key) || [];
  const { ctxid } = await callJsonApi("/chat_create", {
    current_context: contextId, project_name: options.find(({ id }) => id === "project")?.value ?? currentProject(),
  });
  try {
    await nest(ctxid);
    for (const { apply, value } of options) await apply?.(ctxid, value);
    const sent = await callJsonApi("/message_async", { text: message, context: ctxid });
    if (sent.model_not_configured) throw new Error("The new chat has no model set up yet. Choose another preset in Options.");
  } catch (error) {
    await callJsonApi("/chat_remove", { context: ctxid }).catch(() => {}); // leave no empty chat behind
    throw error;
  }
  menus.delete(key);
  return ctxid;
}
