// Options for a suggested chat. Lists come from Agent Zero when opened, never from the agent.
import { callJsonApi } from "/js/api.js";
import { store as chats } from "/components/sidebar/chats/chats-store.js";

const OVERRIDE = "/plugins/_model_config/model_override";
const choices = new Map();

const currentProject = () => chats.selectedContext?.project?.name || "";

function choiceFor(key) {
  if (!choices.has(key)) choices.set(key, { project: currentProject(), agent: "", preset: "" });
  return choices.get(key);
}

function field(label, options, choice, name) {
  const wrapper = document.createElement("label");
  wrapper.className = "a2ui-field";
  const caption = document.createElement("span");
  caption.className = "a2ui-field-label";
  caption.textContent = label;
  const select = document.createElement("select");
  select.className = "a2ui-input";
  select.append(...options.map(option => new Option(option.label, option.key)));
  select.value = choice[name];
  select.addEventListener("change", () => { choice[name] = select.value; });
  wrapper.append(caption, select);
  return wrapper;
}

export async function fillSettings(panel, key, contextId, prompt) {
  const [projects, agents, models, override] = await Promise.all([
    callJsonApi("/projects", { action: "list_options" }),
    callJsonApi("/agents", { action: "list" }),
    callJsonApi("/plugins/_model_config/model_presets", { action: "get" }),
    callJsonApi(OVERRIDE, { action: "get", context_id: contextId }),
  ]);
  const failed = [projects, agents].find(result => !result.ok);
  if (failed) throw new Error(failed.error || "Chat options could not be loaded.");
  const choice = choiceFor(key);
  const fields = [
    field("Project", [{ key: "", label: "No project" }, ...projects.data], choice, "project"),
    field("Agent", [{ key: "", label: "Default" }, ...agents.data], choice, "agent"),
  ];
  if (override.allowed) {
    const current = override.effective_preset ? `${override.effective_preset} (this chat)` : "Same as this chat";
    const presets = models.presets.filter(preset => preset.name).map(({ name }) => ({ key: name, label: name }));
    fields.push(field("Model preset", [{ key: "", label: current }, ...presets], choice, "preset"));
  }
  const preview = document.createElement("p");
  preview.className = "a2ui-caption a2ui-prompt";
  preview.textContent = prompt;
  panel.replaceChildren(...fields, preview);
}

export async function startChat(key, message) {
  const { project, agent, preset } = choiceFor(key);
  const context = await chats.newChat(project);
  if (!context) return false;
  if (agent) await callJsonApi("/agent_profile_set", { context_id: context, agent_profile: agent });
  if (preset) await callJsonApi(OVERRIDE, { action: "set_preset", context_id: context, preset_name: preset });
  choices.delete(key);
  await globalThis.sendMessage({ message, context, attachments: [], preserveInput: true });
  return true;
}
