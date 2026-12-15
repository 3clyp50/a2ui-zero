"""Per-chat surface state, with one locked writer for tools, the WebUI and turn hooks."""

import copy
from threading import RLock

from helpers.state_monitor_integration import mark_dirty_for_context
from usr.plugins.a2ui_zero.helpers.protocol import STATE_KEY, apply_messages

REVISION_KEY = "_a2ui_revision"  # pushed with the chat snapshot; tells open tabs to refresh
lock = RLock()


def get_state(context):
    return context.get_data(STATE_KEY) or {"revision": 0, "surfaces": {}}


def get_surface(context, surface_id):
    return get_state(context)["surfaces"].get(surface_id)


def update(context, messages, title="", hosted=False):
    """Apply envelopes, publish the new revision and return the render payload."""
    with lock:
        state, changed, deleted = apply_messages(context.get_data(STATE_KEY), messages, title, hosted)
        context.set_data(STATE_KEY, state)
        context.set_output_data(REVISION_KEY, state["revision"])
    mark_dirty_for_context(context.id, reason="plugins.a2ui_zero")
    return payload(context, changed, deleted)


def clear(context):
    """Drop every surface; the revision still advances so open tabs notice."""
    with lock:
        if revision := get_state(context)["revision"]:
            context.set_data(STATE_KEY, {"revision": revision + 1, "surfaces": {}})
            context.set_output_data(REVISION_KEY, revision + 1)


def payload(context, surface_ids, deleted=()):
    state = get_state(context)
    return {"context_id": context.id, "revision": state["revision"], "deleted": list(deleted),
            "surfaces": {sid: copy.deepcopy(state["surfaces"][sid]) for sid in surface_ids}}
