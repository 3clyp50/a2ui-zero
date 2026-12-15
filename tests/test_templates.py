"""Built-in cards. Needs the Agent Zero framework, so run it from an installed copy."""

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FRAMEWORK = ROOT.parents[2]
INSTALLED = (FRAMEWORK / "agent.py").is_file()
if INSTALLED:
    sys.path.insert(0, str(FRAMEWORK))
    from usr.plugins.a2ui_zero.helpers import surfaces, templates as t
    from usr.plugins.a2ui_zero.helpers.protocol import action_message


class Log(list):
    def log(self, **entry): self.append(entry)


class Context:
    id = "test"

    def __init__(self):
        self.data, self.output_data, self.log = {}, {}, Log()

    def get_data(self, key): return self.data.get(key)
    def set_data(self, key, value): self.data[key] = value
    def set_output_data(self, key, value): self.output_data[key] = value
    def get_output_data(self, key): return self.output_data.get(key)


@unittest.skipUnless(INSTALLED, "requires an installed copy inside Agent Zero")
class TemplateTests(unittest.TestCase):
    def setUp(self):
        self.context = Context()

    def data(self):
        return surfaces.get_surface(self.context, t.PROGRESS)["data"]

    def test_single_choice_answers_with_the_saved_option(self):
        text, payload = t.ask(self.context, {"question": "Which?", "options": ["A", {"label": "B", "description": "Slower"}]})
        self.assertEqual(text, "**Which?**\n1. A\n2. B: Slower")
        surface = payload["surfaces"][t.QUESTION]
        self.assertEqual(action_message(surface, "option_1", {}), "B")
        self.assertEqual(json.loads(json.dumps(payload)), payload)

    def test_form_requires_single_choices_and_rejects_unknown_ones(self):
        t.ask(self.context, [{"question": "Any?", "options": ["A", "B"], "multiple": True},
                             {"question": "One?", "options": ["x", "y"]}])
        surface = surfaces.get_surface(self.context, t.QUESTION)
        self.assertEqual(action_message(surface, "send", {"/question_0": ["A", "B"], "/question_1": ["y"]}),
                         "My answers:\nAny? A, B\nOne? y")
        for values in ({"/question_0": ["A"]}, {"/question_1": ["z"]}):
            with self.assertRaises(ValueError): action_message(surface, "send", values)

    def test_invalid_questions_change_nothing(self):
        for questions in (None, [], "text", [{}], [{"question": "Q", "options": ["only"]}],
                          [{"question": "Q", "options": ["same", "same"]}], [{"question": "", "options": ["a", "b"]}]):
            with self.assertRaises(ValueError): t.ask(self.context, questions)
        self.assertEqual(self.context.data, {})

    def test_progress_moves_clamps_and_is_idempotent(self):
        with self.assertRaises(ValueError): t.set_progress(self.context, current=1)
        t.set_progress(self.context, ["a", "b", "c"])
        self.assertEqual(t.progress_text(t.set_progress(self.context, current="2")), "Step 2 of 3: b")
        revision = self.context.output_data[surfaces.REVISION_KEY]
        t.set_progress(self.context, current=2)
        self.assertEqual(self.context.output_data[surfaces.REVISION_KEY], revision)
        for value in ("soon", [], float("inf")):
            with self.assertRaises(ValueError): t.set_progress(self.context, current=value)
        self.assertTrue(t.is_done(t.set_progress(self.context, current="done")))
        t.set_progress(self.context, ["a", "b", "c", "d"], current=3)
        self.assertEqual((self.data()["current"], len(self.data()["steps"])), (3, 4))

    def test_turns_retire_lists_and_answer_questions(self):
        t.set_progress(self.context, ["a", "b"])
        t.start_turn(self.context, running=True)
        self.assertTrue(self.data()["active"])
        t.end_turn(self.context)
        self.assertFalse(self.data()["active"])
        t.start_turn(self.context, running=False)
        t.set_progress(self.context, current=2)
        self.assertTrue(self.data()["active"])
        t.end_turn(self.context); t.start_turn(self.context, running=False)
        t.ask(self.context, {"question": "Q", "options": ["a", "b"]})
        t.end_turn(self.context)
        self.assertIsNotNone(surfaces.get_surface(self.context, t.PROGRESS))
        t.start_turn(self.context, running=False); t.end_turn(self.context)
        self.assertIsNone(surfaces.get_surface(self.context, t.PROGRESS))
        t.set_progress(self.context, ["a", "b"], "done")
        t.ask(self.context, {"question": "Q", "options": ["a", "b"]})
        t.end_turn(self.context)
        self.assertIsNotNone(surfaces.get_surface(self.context, t.PROGRESS))
        t.start_turn(self.context, running=False)
        self.assertEqual(surfaces.get_state(self.context)["surfaces"], {})

    def test_suggestions_wait_for_the_reply_and_stay_few(self):
        for number in range(4): t.suggest(self.context, f"Task {number}", "Why", "Full prompt")
        self.assertEqual(self.context.log, [])
        self.assertTrue(t.end_turn(self.context))
        self.assertEqual([entry["content"].split("\n")[0] for entry in self.context.log],
                         ["**Task 1**", "**Task 2**", "**Task 3**"])
        self.assertFalse(t.end_turn(self.context))
        sid, surface = next(iter(surfaces.get_state(self.context)["surfaces"].items()))
        self.assertEqual(action_message(surface, "start", {}), "Full prompt")
        t.close(self.context, sid); t.close(self.context, sid)
        self.assertNotIn(sid, surfaces.get_state(self.context)["surfaces"])

    def test_started_suggestions_link_to_their_chat_and_make_room_first(self):
        for number in range(3): t.suggest(self.context, f"Task {number}", "Why", "Full prompt")
        first, second, third = surfaces.get_state(self.context)["surfaces"]
        t.mark_started(self.context, second, "chat-1")
        self.assertEqual(surfaces.get_surface(self.context, second)["data"], {"started": "chat-1"})
        t.suggest(self.context, "Task 3", "Why", "Full prompt")
        self.assertEqual(list(surfaces.get_state(self.context)["surfaces"])[:2], [first, third])
        before = surfaces.get_state(self.context)["revision"]
        t.mark_started(self.context, second, "chat-1")
        self.assertEqual(surfaces.get_state(self.context)["revision"], before)

    def test_started_chats_nest_and_report_how_their_turn_ended(self):
        t.suggest(self.context, "Rotate the logs", "Why", "Full prompt")
        sid, chat = next(iter(surfaces.get_state(self.context)["surfaces"])), Context()
        self.assertFalse(t.end_turn(chat))
        self.assertNotIn(t.TURN_KEY, chat.output_data)
        t.nest(self.context, sid, chat)
        self.assertEqual((chat.name, chat.output_data), ("Rotate the logs", {t.PARENT_KEY: "test", t.TURN_KEY: ""}))
        turn = lambda: chat.output_data[t.TURN_KEY]
        t.start_turn(chat, running=False)
        self.assertEqual(turn(), "stopped")
        t.ask(chat, {"question": "Q", "options": ["a", "b"]})
        self.assertTrue(t.end_turn(chat))
        self.assertEqual(turn(), "asking")
        t.start_turn(chat, running=False); t.end_turn(chat)
        self.assertEqual(turn(), "finished")

    def test_reset_clears_surfaces_but_advances_the_revision(self):
        t.suggest(self.context, "Task", "Why", "Prompt")
        before = self.context.output_data[surfaces.REVISION_KEY]
        surfaces.clear(self.context)
        self.assertEqual(surfaces.get_state(self.context), {"revision": before + 1, "surfaces": {}})


if __name__ == "__main__":
    unittest.main()
