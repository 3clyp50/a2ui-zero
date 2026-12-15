import { createStore } from "/js/AlpineStore.js";
import { callJsonApi } from "/js/api.js";
import { store as chats } from "/components/sidebar/chats/chats-store.js";
import { toastFrontendError } from "/components/notifications/notification-store.js";
import { renderSurface, forgetDrafts } from "./renderer.js";
import { createMediaCard, previewAttachments, stopMedia } from "./media.js";
import { fillSettings, startChat } from "./chat-settings.js";
import { store as imageViewer } from "/components/modals/image-viewer/image-viewer-store.js";
import { openModal, closeModal } from "/js/modals.js";

const endpoint = "/plugins/a2ui_zero/surfaces";
const sending = new Set();
let loading = null;
const mediaModal = "/plugins/a2ui_zero/webui/media-viewer.html";
if (!document.querySelector('link[data-a2ui-zero]')) {
  const css = document.createElement("link");
  css.rel = "stylesheet"; css.href = "/plugins/a2ui_zero/webui/a2ui.css"; css.dataset.a2uiZero = "";
  document.head.append(css);
}

export const store = createStore("a2uiZero", {
  contextId: "", surfaces: {}, revision: 0, activeMedia: null,

  get progress() {
    return this.contextId && this.contextId === chats.selected ? this.surfaces.a0_progress?.data : null;
  },
  get live() { return Boolean(this.progress?.active && chats.selectedContext?.running); },
  get progressTitle() { return this.progress?.title || "Progress"; },
  get progressStep() { return this.progress?.steps[this.progress.current - 1] || this.progressTitle; },
  get progressCount() {
    const { steps = [], current = 1 } = this.progress || {};
    return current > steps.length ? `${steps.length} of ${steps.length} done` : `Step ${current} of ${steps.length}`;
  },

  renderProgress(element) {
    const surface = this.progress && this.surfaces.a0_progress;
    if (!surface) return;
    element.replaceChildren(this.render(Alpine.raw(surface), this.contextId));
    const current = element.querySelector("[aria-current]");
    if (current) element.scrollTop = current.offsetTop - element.clientHeight / 2;
  },

  async sync(contextId, revision = 0) {
    await this.setContext(contextId);
    if (contextId === this.contextId && revision > this.revision) await this.refresh();
  },

  async setContext(contextId) {
    if (contextId === this.contextId) return loading;
    if (this.activeMedia) void closeModal(mediaModal);
    for (const card of document.querySelectorAll(".a2ui-media")) stopMedia(card);
    this.contextId = contextId || "";
    this.surfaces = {}; this.revision = 0;
    forgetDrafts(this.contextId);
    loading = contextId ? this.refresh() : null;
    return loading;
  },

  async refresh() {
    const contextId = this.contextId;
    if (!contextId) return;
    try {
      const result = await callJsonApi(endpoint, { context_id: contextId });
      if (contextId !== this.contextId || result.revision < this.revision) return;
      this.surfaces = result.surfaces; this.revision = result.revision;
      this.markReplaced(document.getElementById("chat-history"));
    } catch (error) { toastFrontendError(error.message, "Interactions"); }
  },

  ingest(payload) {
    if (payload.context_id !== this.contextId || payload.revision <= this.revision) return;
    const surfaces = { ...this.surfaces, ...payload.surfaces };
    for (const id of payload.deleted || []) delete surfaces[id];
    this.surfaces = surfaces; this.revision = payload.revision;
  },

  async act(contextId, surface, componentId, values) {
    const key = `${contextId}:${surface.id}`;
    if (sending.has(key)) return;
    sending.add(key);
    try {
      if (contextId !== chats.selected) throw new Error("Switch back to the chat that owns this view.");
      const result = await callJsonApi(endpoint, {
        action: "prepare_action", context_id: contextId, surface_id: surface.id,
        revision: surface.revision, component_id: componentId, values,
      });
      if (contextId !== chats.selected) throw new Error("The chat changed before this choice could be sent.");
      const { event, message } = result;
      if (event === "start_chat") {
        if (!await startChat(key, message)) return;
      } else if (event !== "dismiss") {
        await globalThis.sendMessage({ message, context: contextId, attachments: [], preserveInput: true });
      }
      if (event !== "user_message") await callJsonApi(endpoint, { action: "close", context_id: contextId, surface_id: surface.id });
    } catch (error) { toastFrontendError(error.message, "Interactions"); }
    finally { sending.delete(key); }
  },

  render(surface, contextId) {
    return renderSurface(surface, contextId, {
      onAction: (current, componentId, values) => this.act(contextId, current, componentId, values),
      onMedia: source => this.openMedia(source),
      onSettings: panel => fillSettings(panel, `${contextId}:${surface.id}`, contextId,
        surface.components.start.action.event.context.message)
        .catch(error => {
          panel.replaceChildren();
          panel.parentElement.open = false; // opening it again retries
          toastFrontendError(error.message, "Interactions");
        }),
    });
  },

  openMedia(source) {
    if (source.type === "image") return imageViewer.open(source.url, { name: source.title });
    this.activeMedia = source;
    void openModal(mediaModal).finally(() => { this.activeMedia = null; });
  },

  stopMedia,

  renderMediaViewer(element) {
    stopMedia(element);
    element.replaceChildren();
    if (this.activeMedia) element.append(createMediaCard(this.activeMedia, { expanded: true }));
  },

  async afterMessages(batch) {
    await this.setContext(chats.selected);
    for (const entry of batch.results || []) {
      const payload = entry.args?.kvps?.a2ui_zero;
      if (payload) this.ingest(payload);
      const response = entry.result?.element?.querySelector(payload ? ".message" : ".message-agent-response");
      const body = response?.querySelector(":scope > .message-body");
      if (!body) continue;
      if (!payload) {
        previewAttachments(body, source => this.openMedia(source), entry.args?.kvps?.attachments);
      } else {
        if (payload.context_id !== chats.selected) continue;
        let rich = body.querySelector(":scope > .a2ui-response");
        if (!rich) { rich = document.createElement("div"); rich.className = "a2ui-response"; body.append(rich); }
        if (rich.dataset.revision !== String(payload.revision)) {
          rich.dataset.revision = payload.revision;
          stopMedia(rich);
          rich.replaceChildren();
          for (const surface of Object.values(payload.surfaces || {})) {
            rich.append(this.render(surface, payload.context_id));
          }
        }
      }
      response.__refreshCollapseOverflow?.();
    }
    this.markReplaced(batch.history);
  },

  markReplaced(history) {
    for (const view of history?.querySelectorAll(".a2ui-surface") || []) {
      if (view.dataset.contextId !== this.contextId) continue;
      const latest = this.surfaces[view.dataset.surfaceId];
      if (latest?.revision === Number(view.dataset.revision)) continue;
      const version = view.querySelector(".a2ui-version");
      version.hidden = false;
      version.textContent = view.dataset.surfaceId === "a0_question" ? "Answered" : latest ? "Earlier version" : "Removed";
      view.classList.add("is-replaced");
      view.querySelectorAll(".a2ui-tree .a2ui-button, input, textarea").forEach(control => { control.disabled = true; });
    }
  },
});
