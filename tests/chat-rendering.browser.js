// Run with playwright-cli run-code --filename tests/chat-rendering.browser.js
// Open the installed WebUI and select a test chat first.
async (page) => {
  await page.waitForFunction(() => window.Alpine?.store("chats")?.selected);
  const result = await page.evaluate(async () => {
    const { store } = await import("/plugins/a2ui_zero/webui/store.js");
    const context = Alpine.store("chats").selected;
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
        container.querySelector(".message-body").append(store.render(surface, context));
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
      return "Response containment, ordering, replay, fallback, titles, transparent styling and built-in cards passed";
    } finally {
      store.stopMedia(fixture);
      fixture.remove();
    }
  });

  // Phone layout and focus rings depend on the real transcript width and message wrapper.
  const viewport = page.viewportSize();
  try {
    for (const width of [375, 360]) {
      await page.setViewportSize({ width, height: 812 });
      await page.evaluate(async () => {
        const { store } = await import("/plugins/a2ui_zero/webui/store.js");
        const text = (id, value) => ({ id, component: "Text", text: value });
        const button = (id, name, label) => [text(`${id}_label`, label), { id, component: "Button", child: `${id}_label`,
          variant: id === "start" ? "primary" : "borderless", action: { event: { name, context: { message: label } } } }];
        const draw = (id, components) => {
          const message = document.createElement("div");
          message.className = "message message-agent-response message-collapsible";
          message.innerHTML = '<div class="message-body message-collapse-content"><div class="a2ui-response"></div></div>';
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
  return `${result}; focus rings and phone layout passed`;
}
