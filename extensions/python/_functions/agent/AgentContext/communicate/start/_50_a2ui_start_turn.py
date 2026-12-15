from helpers.extension import Extension
from usr.plugins.a2ui_zero.helpers import templates


class StartTurn(Extension):
    """Runs for every channel, so a typed or forwarded reply also answers an open question."""

    def execute(self, data=None, **kwargs):
        context, *rest = data["args"]
        message = rest[0] if rest else data["kwargs"].get("msg")
        if message and (message.message or message.attachments):  # a nudge has neither
            templates.start_turn(context, context.is_running())
