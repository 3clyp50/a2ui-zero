// Deleting a chat also deletes the chats nested under it. Agent Zero may move to one of those first, and
// merely viewing a deleted chat creates it again, empty. So leave the whole family before it goes.
import { store as chats } from "/components/sidebar/chats/chats-store.js";

const removing = new Map(); // chat being deleted -> the chats nested under it

export async function leaveFamily({ endpoint, data }) {
  if (endpoint !== "/chat_remove") return;
  const family = new Set([data.context]);
  for (const id of family) for (const chat of chats.contexts) if (chat.parent_context_id === id) family.add(chat.id);
  if (family.size === 1) return;
  const nested = [...family].slice(1), rest = chats.contexts.filter(({ id }) => !family.has(id));
  removing.set(data.context, nested);
  chats.deletedContextIds = { ...chats.deletedContextIds, ...Object.fromEntries(nested.map(id => [id, true])) };
  if (family.has(chats.selected)) await (rest.length ? chats.selectChat(rest[0].id) : chats.deselectChat());
  chats.contexts = chats.contexts.filter(({ id }) => !family.has(id));
}

/** Before each snapshot: a failed delete takes its mark off the chat, so show the nested ones again too. */
export function restoreFamilies() {
  for (const [id, nested] of removing) {
    if (chats.deletedContextIds[id]) continue;
    chats.deletedContextIds = Object.fromEntries(Object.entries(chats.deletedContextIds).filter(([key]) => !nested.includes(key)));
    chats.contextsJson = ""; // reread the list even if nothing else changed
    removing.delete(id);
  }
}
