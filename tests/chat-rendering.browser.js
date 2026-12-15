// Run with playwright-cli run-code --filename tests/chat-rendering.browser.js
// Open the installed WebUI and select a test chat first.
async (page) => {
  await page.waitForFunction(() => window.Alpine?.store("chats")?.selected);
  return page.evaluate(async () => {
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
}
