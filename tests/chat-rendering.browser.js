// Run with playwright-cli run-code --filename tests/chat-rendering.browser.js
// Open the installed WebUI and select a test chat first.
async (page) => {
  await page.waitForFunction(() => window.Alpine?.store("chats")?.selected);
  const result = await page.evaluate(async () => {
    const { store } = await import("/plugins/a2ui_zero/webui/store.js");
    const chats = Alpine.store("chats"), context = chats.selected;
    const fixture = document.createElement("div");
    document.body.append(fixture);
    const assert = (condition, message) => { if (!condition) throw new Error(message); };
    const response = () => {
      const container = document.createElement("div");
      container.className = "process-group-response";
      container.innerHTML = '<div class="message message-agent-response"><div class="message-body"><div class="msg-content">Readable fallback</div></div><div class="step-action-buttons">Response controls</div></div>';
      fixture.append(container);
      return container;
    };
    const rich = response(), media = response();
    let measured = 0;
    rich.firstElementChild.__refreshCollapseOverflow = () => measured++;
    const surface = { id: "render_check", title: "internal_surface_title", revision: 0, data: {}, components: {
      root: { id: "root", component: "Card", child: "copy" },
      copy: { id: "copy", component: "Text", text: "Visible answer" },
    } };
    media.querySelector(".msg-content").innerHTML = '<a href="/a0/usr/workdir/check.mp4">Video</a>';
    const batch = { results: [
      { result: { element: rich }, args: { kvps: { a2ui_zero: { context_id: context, revision: 0, surfaces: { render_check: surface } } } } },
      { result: { element: media }, args: {} },
    ] };
    try {
      await store.afterMessages(batch);
      const first = media.querySelector(".a2ui-attachments");
      await store.afterMessages(batch);
      assert(first === media.querySelector(".a2ui-attachments"), "Unchanged previews were recreated");
      for (const [container, selector] of [[rich, ".a2ui-response"], [media, ".a2ui-attachments"]]) {
        assert(container.querySelectorAll(selector).length === 1, "Duplicate rich content");
        const content = container.querySelector(selector), body = container.querySelector(".message-body");
        assert(content.parentElement === body, "Rich content escaped the response body");
        assert(body.nextElementSibling.classList.contains("step-action-buttons"), "Actions precede content");
      }
      assert(measured === 2, "Response overflow was not remeasured");
      assert(!rich.querySelector(".a2ui-heading, .a2ui-title"), "Generated title remains");
      assert(!rich.querySelector(".a2ui-surface").textContent.includes(surface.title), "Internal title is visible");
      for (const el of fixture.querySelectorAll(".a2ui-surface, .a2ui-card, .a2ui-media")) {
        const css = getComputedStyle(el);
        assert(css.borderTopWidth === "0px" && css.backgroundColor === "rgba(0, 0, 0, 0)", "Decorative frame remains");
      }
      assert(getComputedStyle(rich.querySelector(".msg-content")).display === "none", "Fallback duplicates the rich answer");
      assert(getComputedStyle(rich.querySelector(".message-body")).display !== "none", "Entire response body hidden");
      assert(getComputedStyle(media.querySelector(".msg-content")).display !== "none", "Ordinary answer hidden");
      // Core rerenders only the Markdown node. Rich siblings must survive it.
      rich.querySelector(".msg-content").textContent = "Updated fallback";
      await store.afterMessages(batch);
      assert(rich.querySelectorAll(".a2ui-response").length === 1, "Rerender duplicated the rich answer");
      const { revision, surfaces } = store;
      try {
        await store.afterMessages({ results: [{ result: { element: null, virtualized: true }, args: {
          kvps: { a2ui_zero: { context_id: context, revision: revision + 1, surfaces: {} } },
        } }] });
        assert(store.revision === revision + 1, "Offscreen response state was ignored");
      } finally { store.revision = revision; store.surfaces = surfaces; }

      // Built-in cards: steps, answered questions and closed suggestions.
      const label = text => ({ id: "label", component: "Text", text });
      const button = (name, message) => ({ id: "root", component: "Button", child: "label", description: "Detail",
        action: { event: { name, context: { message } } } });
      const card = (id, components, data = {}) => {
        const container = response();
        container.classList.add("message-container");
        const surface = { id, title: id, revision: 0, data, components: Object.fromEntries(components.map(c => [c.id, c])) };
        const rich = document.createElement("div");
        rich.className = "a2ui-response";
        rich.append(store.render(surface, context));
        container.querySelector(".message-body").append(rich);
        return container;
      };
      const steps = card("steps_check", [{ id: "root", component: "Steps", steps: { path: "/steps" }, current: { path: "/current" } }],
        { steps: ["a", "b", "c"], current: 2 });
      assert([...steps.querySelectorAll("li")].map(li => li.dataset.state).join() === "done,current,pending", "Wrong step states");
      assert(steps.querySelectorAll("[aria-current=step]").length === 1, "Current step is not announced");
      const question = card("a0_question", [button("user_message", "Answer"), label("Answer")]);
      const suggestion = card("a0_chat_0", [button("start_chat", "Prompt"), label("Start chat")]);
      assert(question.querySelector("button").textContent === "AnswerDetail", "Option description is missing");
      assert(getComputedStyle(suggestion).display !== "none", "Open suggestion is hidden");
      store.markReplaced(fixture);
      assert(question.querySelector(".a2ui-version").textContent === "Answered", "Answered question is not marked");
      assert(question.querySelector("button").disabled, "Answered question still accepts clicks");
      assert(getComputedStyle(suggestion).display === "none", "Closed suggestion is still visible");
      const begun = card("a0_chat_1", [button("start_chat", "Prompt"), label("Start chat"), { id: "title", component: "Text", text: "Fix it" }]);
      const saved = store.surfaces;
      try {
        store.surfaces = { ...saved, a0_chat_1: { id: "a0_chat_1", revision: 1, data: { started: "missing" }, components: { title: { text: "Fix it" } } } };
        store.markReplaced(fixture);
        store.markReplaced(fixture);
        const line = begun.querySelector(".is-started");
        assert(line.querySelector(".a2ui-started-title").textContent === "Fix it", "Started suggestion lost its title");
        assert(line.dataset.state === "deleted" && line.querySelector("button").hidden, "Started suggestion still links to a deleted chat");
        const { contexts } = chats;
        try {
          for (const [chat, state, label] of [[{ running: true }, "working", "Working"], [{ running: true, paused: true }, "paused", "Paused"],
            [{ a2ui_zero_turn: "asking" }, "asking", "Needs your answer"], [{ a2ui_zero_turn: "finished" }, "finished", "Finished"], [{ a2ui_zero_turn: "stopped" }, "stopped", "Stopped"]]) {
            chats.contexts = [...contexts, { id: "missing", ...chat }];
            await new Promise(resolve => setTimeout(resolve, 20));
            store.syncStarted(fixture);
            assert(line.dataset.state === state && line.querySelector(".a2ui-started-label").textContent === label, `Started suggestion does not say ${label}`);
            assert(!line.querySelector("button").hidden, "Started suggestion does not link to its chat");
          }
          chats.contexts = [...contexts, { id: "check_parent" }, { id: "check_child", parent_context_id: "check_parent" }];
          const { leaveFamily, restoreFamilies } = await import("/plugins/a2ui_zero/webui/chat-family.js");
          chats.deletedContextIds = { ...chats.deletedContextIds, check_parent: true };
          await leaveFamily({ endpoint: "/chat_remove", data: { context: "check_parent" } });
          restoreFamilies();
          assert(!chats.contexts.some(({ id }) => id.startsWith("check_")) && chats.selected === context, "Deleting a chat leaves its nested chats behind");
          assert(chats.deletedContextIds.check_child, "A nested chat can return while its parent is being deleted");
          chats.deletedContextIds = Object.fromEntries(Object.entries(chats.deletedContextIds).filter(([id]) => id !== "check_parent"));
          restoreFamilies();
          assert(!chats.deletedContextIds.check_child, "A failed delete keeps nested chats hidden");
        } finally {
          chats.contexts = contexts;
          chats.deletedContextIds = Object.fromEntries(Object.entries(chats.deletedContextIds).filter(([id]) => !id.startsWith("check_")));
        }
        assert(getComputedStyle(begun).display !== "none" && getComputedStyle(line).borderTopWidth === "0px", "Started suggestion is hidden or framed");
        assert(getComputedStyle(begun.querySelector(".msg-content")).display === "none", "Fallback duplicates the started suggestion");
      } finally { store.surfaces = saved; }
      return "Response containment, ordering, replay, fallback, titles, transparent styling and built-in cards passed";
    } finally {
      store.stopMedia(fixture);
      fixture.remove();
    }
  });

  // The strip has a row of its own above the goal bar and the selectors, and the Options menu opens upward.
  await page.evaluate(async () => {
    const { store } = await import("/plugins/a2ui_zero/webui/store.js");
    const assert = (condition, message) => { if (!condition) throw new Error(message); };
    const box = selector => document.querySelector(selector).getBoundingClientRect();
    const goalBar = Alpine.store("goalBar"), { surfaces } = store, goal = goalBar?.goal;
    const text = (id, value) => ({ id, component: "Text", text: value });
    const suggestion = store.render({ id: "a0_chat_0", title: "check", revision: 0, data: {}, components: Object.fromEntries([
      { id: "root", component: "Row", children: ["settings", "start"] }, { id: "settings", component: "ChatSettings" }, text("label", "Start chat"),
      { id: "start", component: "Button", child: "label", variant: "primary", action: { event: { name: "start_chat", context: { message: "Prompt" } } } },
    ].map(c => [c.id, c])) }, Alpine.store("chats").selected);
    suggestion.style.cssText = "position: fixed; left: 20px; top: 50%";
    document.body.append(suggestion);
    try {
      store.surfaces = { ...surfaces, a0_progress: { id: "a0_progress", title: "Progress", revision: 1, data: { title: "Check", steps: ["a", "b"], current: 1, active: false },
        components: { root: { id: "root", component: "Steps", steps: { path: "/steps" }, current: { path: "/current" } } } } };
      if (goalBar) goalBar.goal = { objective: "Check", status: "active" };
      await new Promise(resolve => setTimeout(resolve, 200));
      const strip = box(".a2ui-progress");
      assert(strip.bottom <= box(".model-switcher-root").top && strip.bottom <= box("#input-section").top, "Progress is not above the selectors");
      if (goalBar) assert(strip.bottom <= box(".goal-strip").top && box(".goal-strip").width === strip.width, "Progress does not line up above the goal bar");
      assert(getComputedStyle(document.querySelector(".a2ui-progress")).borderTopWidth === "0px", "Progress has a border");
      const probe = document.createElement("i");
      probe.style.color = "var(--color-highlight)";
      suggestion.append(probe);
      assert(getComputedStyle(suggestion.querySelector("[data-component-id=start]")).backgroundColor === getComputedStyle(probe).color, "Start chat does not use the accent color");
      suggestion.querySelector(".a2ui-settings > button").click();
      for (let wait = 0; wait < 50 && !suggestion.querySelector(".a2ui-prompt"); wait++) await new Promise(resolve => setTimeout(resolve, 100));
      const menu = suggestion.querySelector(".a2ui-menu:popover-open");
      assert(menu?.getBoundingClientRect().bottom <= suggestion.getBoundingClientRect().top, "Options does not open above its card");
      const prompt = menu.querySelector("details"), label = prompt.querySelector(".a2ui-menu-label");
      assert(!prompt.open && label.textContent === "Show prompt", "The prompt is not folded at first");
      prompt.querySelector("summary").click();
      await new Promise(resolve => setTimeout(resolve, 100));
      assert(prompt.open && label.textContent === "Hide prompt", "Show prompt does not open the prompt");
      assert(["project", "agent"].every(id => menu.querySelector(`[data-option=${id}] select`)), "Options are missing");
    } finally {
      store.surfaces = surfaces;
      if (goalBar) goalBar.goal = goal;
      suggestion.remove();
    }
  });

  // Long plans show a few whole steps and scroll to the current one.
  const viewport = page.viewportSize();
  try {
    for (const [width, visible] of [[1280, 6], [375, 4]]) {
      await page.setViewportSize({ width, height: 812 });
      await page.waitForTimeout(600); // the transcript animates its padding
      await page.evaluate(async visible => {
        const { store } = await import("/plugins/a2ui_zero/webui/store.js");
        const { surfaces } = store, steps = Array.from({ length: 12 }, (_, index) => `Step ${index + 1}`);
        try {
          store.surfaces = { ...surfaces, a0_progress: { id: "a0_progress", title: "Progress", revision: -visible, data: { title: "Check", steps, current: 5, active: false },
            components: { root: { id: "root", component: "Steps", steps: { path: "/steps" }, current: { path: "/current" } } } } };
          await new Promise(resolve => setTimeout(resolve, 100));
          document.querySelector(".a2ui-progress").open = true;
          await new Promise(resolve => setTimeout(resolve, 100));
          const body = document.querySelector(".a2ui-progress-body"), edge = body.getBoundingClientRect();
          store.renderProgress(body);
          await new Promise(resolve => setTimeout(resolve, 200));
          const shown = [...body.querySelectorAll("li")].filter(step => { const box = step.getBoundingClientRect(); return box.bottom > edge.top + 1 && box.top < edge.bottom - 1; });
          if (shown.length !== visible || shown[0].lastChild.textContent !== "Step 4") throw new Error(`Progress shows ${shown.length} steps from "${shown[0]?.lastChild.textContent}" at ${innerWidth}px`);
        } finally { store.surfaces = surfaces; }
      }, visible);
    }
  } finally { if (viewport) await page.setViewportSize(viewport); }

  // Phone layout and focus rings depend on the real transcript width and message wrapper.
  try {
    for (const width of [375, 360]) {
      await page.setViewportSize({ width, height: 812 });
      await page.waitForTimeout(600); // the transcript animates its padding
      await page.evaluate(async () => {
        const { store } = await import("/plugins/a2ui_zero/webui/store.js");
        const text = (id, value) => ({ id, component: "Text", text: value });
        const button = (id, name, label) => [text(`${id}_label`, label), { id, component: "Button", child: `${id}_label`,
          variant: id === "start" ? "primary" : "borderless", action: { event: { name, context: { message: label } } } }];
        const draw = (id, components) => {
          const message = document.createElement("div");
          message.className = "message-group message-group-left";
          message.innerHTML = '<div class="message-container ai-container"><div class="message message-default message-ai message-collapsible"><div class="message-body message-collapse-content"><div class="a2ui-response"></div></div></div></div>';
          message.querySelector(".a2ui-response").append(store.render({ id, title: id, revision: 0, data: {},
            components: Object.fromEntries(components.map(c => [c.id, c])) }, Alpine.store("chats").selected));
          document.getElementById("chat-history").append(message);
          return message;
        };
        const question = draw("a0_question", [{ id: "root", component: "Column", children: ["a", "b"] },
          ...button("a", "user_message", "First"), ...button("b", "user_message", "Second")]);
        const suggestion = draw("a0_chat_0", [{ id: "root", component: "Card", child: "actions" }, { id: "settings", component: "ChatSettings" },
          { id: "actions", component: "Row", justify: "end", children: ["settings", "here", "start"] },
          ...button("here", "run_here", "Do it here"), ...button("start", "start_chat", "Start chat")]);
        try {
          const option = question.querySelector("button");
          option.focus({ focusVisible: true });
          const style = getComputedStyle(option), box = option.getBoundingClientRect();
          const ring = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
          let clip = option.parentElement;
          while (getComputedStyle(clip).overflowX === "visible") clip = clip.parentElement;
          const edge = clip.getBoundingClientRect();
          if (style.outlineStyle === "none" || box.left - ring < edge.left || box.right + ring > edge.right) throw new Error(`Focus ring is clipped at ${innerWidth}px`);
          const rows = new Set([...suggestion.querySelector("[data-component-id=actions]").children].map(node => Math.round(node.getBoundingClientRect().top)));
          if (rows.size !== 1) throw new Error(`Suggestion buttons wrap at ${innerWidth}px`);
          const controls = document.getElementById("chat-nav-buttons")?.getBoundingClientRect();
          const start = suggestion.querySelector("[data-component-id=start]").getBoundingClientRect();
          if (controls?.width && start.right > controls.left) throw new Error(`Scroll controls cover Start chat at ${innerWidth}px`);
        } finally { question.remove(); suggestion.remove(); }
      });
    }
  } finally { if (viewport) await page.setViewportSize(viewport); }
  return `${result}; strip placement and length, Options menu, focus rings and phone layout passed`;
}
