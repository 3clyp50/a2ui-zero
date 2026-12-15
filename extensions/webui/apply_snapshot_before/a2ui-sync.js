import { store } from "/plugins/a2ui_zero/webui/store.js";
import { restoreFamilies } from "/plugins/a2ui_zero/webui/chat-family.js";

export default function syncSurfaces({ snapshot } = {}) {
  restoreFamilies();
  const contextId = String(snapshot?.context || "");
  const active = [...(snapshot?.contexts || []), ...(snapshot?.tasks || [])].find(item => item?.id === contextId);
  void store.sync(contextId, active?._a2ui_revision);
}
