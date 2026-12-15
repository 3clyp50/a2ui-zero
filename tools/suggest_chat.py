from helpers.errors import RepairableException
from helpers.tool import Response
from usr.plugins.a2ui_zero.helpers import surface_tool, templates


class SuggestChat(surface_tool.SurfaceTool):
    async def execute(self, title="", summary="", prompt="", **kwargs):
        self.require_main_agent()
        try:
            templates.suggest(self.agent.context, title, summary, prompt)
        except ValueError as exc:
            raise RepairableException(str(exc)) from exc
        return Response(message="The card appears below your final reply. Nothing starts until the user chooses; do not do this task now.",
                        break_loop=False)
