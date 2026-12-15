from helpers.extension import Extension
from usr.plugins.a2ui_zero.helpers import templates
from usr.plugins.a2ui_zero.helpers.surface_tool import is_main_agent


class MoveProgress(Extension):
    """Lets `progress` ride beside any JSON tool call, so moving the list costs no model turn."""

    def execute(self, data=None, **kwargs):
        request = data["args"][1] if len(data["args"]) > 1 else data["kwargs"].get("tool_request")
        if not isinstance(request, dict) or request.get("progress") is None or not is_main_agent(self.agent):
            return
        try:
            templates.set_progress(self.agent.context, current=request["progress"])
        except ValueError:
            pass  # a stray value must not cost the tool call it came with
