"""Fixed A2UI layouts behind ask_user, progress and suggest_chat, and their turn lifecycle."""

from helpers.state_monitor_integration import mark_dirty_all
from usr.plugins.a2ui_zero.helpers.protocol import CATALOG, HOST_PREFIX, STATE_KEY
from usr.plugins.a2ui_zero.helpers.surfaces import get_state, get_surface, lock, payload, update

QUESTION = HOST_PREFIX + "question"
PROGRESS = HOST_PREFIX + "progress"
CHAT = HOST_PREFIX + "chat_"
CARD_LOG_TYPE = "a2ui_card"
PENDING_KEY = "a2ui_zero_pending"
PARENT_KEY = "parent_context_id"  # Agent Zero nests, moves and deletes a chat with the one named here
TURN_KEY = "a2ui_zero_turn"  # how a chat started from a card ended its last turn
MAX_SUGGESTIONS = 3


def envelope(kind, **args):
    return {"version": "v0.9.1", kind: args}


def build(context, sid, components, data=None):
    """Envelopes that put a fresh surface in place of any previous one with this ID."""
    messages = [envelope("deleteSurface", surfaceId=sid)] if get_surface(context, sid) else []
    messages += [envelope("createSurface", surfaceId=sid, catalogId=CATALOG),
                 envelope("updateComponents", surfaceId=sid, components=components)]
    return messages + ([envelope("updateDataModel", surfaceId=sid, path="/", value=data)] if data else [])


def text(cid, value, variant="body"):
    return {"id": cid, "component": "Text", "text": value, "variant": variant}


def button(cid, label, message, event="user_message", variant="secondary", description=""):
    action = {"event": {"name": event, "context": {"message": message}}}
    node = {"id": cid, "component": "Button", "child": cid + "_label", "variant": variant, "action": action}
    return [{**node, "description": description} if description else node, text(cid + "_label", label)]


def required_text(value, name, limit):
    value = value.strip() if isinstance(value, str) else ""
    if not value or len(value) > limit:
        raise ValueError(f"{name} must be 1–{limit} characters of text")
    return value


# --- questions ---------------------------------------------------------------

def clean_questions(questions):
    if isinstance(questions, dict):
        questions = [questions]
    if not isinstance(questions, list) or not 1 <= len(questions) <= 4:
        raise ValueError("questions must be a list of 1–4 questions")
    cleaned = []
    for item in questions:
        if not isinstance(item, dict):
            raise ValueError("Each question needs question text and options")
        options = item.get("options")
        if not isinstance(options, list) or not 2 <= len(options) <= 6:
            raise ValueError("Each question needs 2–6 options; ask open questions with response instead")
        options = [option if isinstance(option, dict) else {"label": option} for option in options]
        options = [{"label": required_text(option.get("label"), "Option label", 120),
                    "description": str(option.get("description") or "").strip()[:300]} for option in options]
        if len({option["label"] for option in options}) != len(options):
            raise ValueError("Option labels must be unique within a question")
        cleaned.append({"question": required_text(item.get("question"), "question", 600),
                        "options": options, "multiple": item.get("multiple") is True})
    return cleaned


def question_text(questions):
    """Plain form of the questions, for other channels, speech and the model's history."""
    blocks = []
    for item in questions:
        lines = [f"**{item['question']}**" + (" (choose any)" if item["multiple"] else "")]
        lines += [f"{number}. {option['label']}" + (f": {option['description']}" if option["description"] else "")
                  for number, option in enumerate(item["options"], 1)]
        blocks.append("\n".join(lines))
    return "\n\n".join(blocks)


def ask(context, questions):
    questions = clean_questions(questions)
    components, children, data = [], [], {}
    if len(questions) == 1 and not questions[0]["multiple"]:  # one tap answers
        components.append(text("question", questions[0]["question"], "h3"))
        children.append("question")
        for number, option in enumerate(questions[0]["options"]):
            components += button(f"option_{number}", option["label"], option["label"],
                                 variant="borderless", description=option["description"])
            children.append(f"option_{number}")
    else:
        for number, item in enumerate(questions):
            field = f"question_{number}"
            options = [{"label": option["label"], "value": option["label"],
                        **({"description": option["description"]} if option["description"] else {})}
                       for option in item["options"]]
            components.append({"id": field, "component": "ChoicePicker", "label": item["question"],
                               "variant": "multipleSelection" if item["multiple"] else "mutuallyExclusive",
                               "value": {"path": f"/{field}"}, "options": options, "required": not item["multiple"]})
            data[field] = []
            children.append(field)
        components += button("send", "Send answers", "My answers:", variant="primary")
        children.append("send")
    components += [text("hint", "Or type your own answer below.", "caption"),
                   {"id": "root", "component": "Column", "children": children + ["hint"]}]
    with lock:
        return question_text(questions), update(context, build(context, QUESTION, components, data), "Question", hosted=True)


# --- progress ----------------------------------------------------------------

def set_progress(context, steps=None, current=None, title=""):
    """Create or revise the list, or move it. Repeating a call changes nothing."""
    with lock:
        surface = get_surface(context, PROGRESS)
        if steps is not None:
            if not isinstance(steps, list) or not 2 <= len(steps) <= 12:
                raise ValueError("steps must be a list of 2–12 short texts")
            data = {"title": str(title or (surface or {"data": {}})["data"].get("title") or "").strip()[:120],
                    "steps": [required_text(step, "Each step", 160) for step in steps],
                    "current": 1, "active": True}
            messages = build(context, PROGRESS, [{"id": "root", "component": "Steps", "steps": {"path": "/steps"},
                                                  "current": {"path": "/current"}}])
        elif surface:
            data, messages = {**surface["data"], "active": True}, []
        else:
            raise ValueError("No progress list yet; send steps first")
        if current is not None or steps is None:
            data["current"] = step_number(current, len(data["steps"]))
        if not surface or data != surface["data"]:
            messages.append(envelope("updateDataModel", surfaceId=PROGRESS, path="/", value=data))
            update(context, messages, "Progress", hosted=True)
    return data


def step_number(value, total):
    if isinstance(value, str) and value.strip().lower() == "done":
        return total + 1
    try:
        return max(1, min(int(value), total + 1))
    except (TypeError, ValueError, OverflowError):
        raise ValueError('current must be a step number or "done"') from None


def is_done(data):
    return data["current"] > len(data["steps"])


def progress_text(data):
    if is_done(data):
        return f"All {len(data['steps'])} steps are done."
    return f"Step {data['current']} of {len(data['steps'])}: {data['steps'][data['current'] - 1]}"


# --- suggested chats ---------------------------------------------------------

def suggest(context, title, summary, prompt):
    title, summary = required_text(title, "title", 80), required_text(summary, "summary", 400)
    prompt = required_text(prompt, "prompt", 4000)
    components = [
        {"id": "root", "component": "Card", "child": "body"},
        {"id": "body", "component": "Column", "children": ["head", "summary", "actions"]},
        {"id": "head", "component": "Row", "children": ["title", "dismiss"]}, text("title", title, "h3"),
        *button("dismiss", "Dismiss", "Dismiss", "dismiss", "borderless"), text("summary", summary, "caption"),
        {"id": "settings", "component": "ChatSettings"},
        {"id": "actions", "component": "Row", "justify": "end", "children": ["settings", "here", "start"]},
        *button("here", "Do it here", prompt, "run_here", "borderless"),
        *button("start", "Start chat", prompt, "start_chat", "primary")]
    with lock:
        state = get_state(context)
        sid = f"{CHAT}{state['revision'] + 1}"
        cards = [s for s in state["surfaces"] if s.startswith(CHAT)] # started ones make room first, then the oldest
        cards.sort(key=lambda s: ("started" not in state["surfaces"][s]["data"], int(s[len(CHAT):])))
        expired = cards[:max(0, len(cards) + 1 - MAX_SUGGESTIONS)]
        messages = [envelope("deleteSurface", surfaceId=old) for old in expired]
        update(context, messages + build(context, sid, components), title, hosted=True)
        context.set_data(PENDING_KEY, (context.get_data(PENDING_KEY) or []) + [sid])


def nest(context, sid, chat):
    """Put the new chat under this one, named after its card. Without an agent number it is never taken for a subordinate."""
    chat.name = get_surface(context, sid)["components"]["title"]["text"]
    chat.set_output_data(PARENT_KEY, context.id)
    chat.set_output_data(TURN_KEY, "")


def mark_started(context, sid, chat_id):
    """Keep the card as a link to the chat it started."""
    with lock:
        if get_surface(context, sid):
            update(context, [envelope("updateDataModel", surfaceId=sid, path="/", value={"started": chat_id})], hosted=True)


# --- turn lifecycle ----------------------------------------------------------

def close(context, sid):
    with lock:
        if get_surface(context, sid):
            update(context, [envelope("deleteSurface", surfaceId=sid)], hosted=True)


def start_turn(context, running):
    """Any user message answers the open question; a new turn retires a finished list."""
    set_turn(context, "stopped")  # until it reaches its end
    with lock:
        close(context, QUESTION)
        surface = get_surface(context, PROGRESS)
        if not surface or running:
            return
        if is_done(surface["data"]):
            close(context, PROGRESS)
        elif surface["data"]["active"]:
            pause(context)


def set_turn(context, state):
    if context.get_output_data(TURN_KEY) is not None:
        context.set_output_data(TURN_KEY, state)
        mark_dirty_all(reason="plugins.a2ui_zero")  # the parent chat may be open in another tab


def pause(context):
    update(context, [envelope("updateDataModel", surfaceId=PROGRESS, path="/active", value=False)], hosted=True)


def end_turn(context):
    """Rest the list, or drop one that a whole turn left untouched, unless that turn only asked a question.
    Show suggestions after the reply."""
    set_turn(context, "asking" if get_surface(context, QUESTION) else "finished")
    with lock:
        surface = get_surface(context, PROGRESS)
        if surface and surface["data"]["active"]:
            pause(context)
        elif surface and not get_surface(context, QUESTION):
            close(context, PROGRESS)
        pending = [sid for sid in context.get_data(PENDING_KEY) or [] if get_surface(context, sid)]
        context.set_data(PENDING_KEY, [])
    for sid in pending:
        components = get_surface(context, sid)["components"]
        context.log.log(type=CARD_LOG_TYPE, kvps={STATE_KEY: payload(context, [sid])}, update_progress="none",
                        content=f"**{components['title']['text']}**\n\n{components['summary']['text']}")
    return bool(surface or pending or context.get_output_data(TURN_KEY))
