from helpers.errors import RepairableException
from helpers.tool import Response
from usr.plugins.a2ui_zero.helpers import surface_tool, templates


class AskUser(surface_tool.SurfaceTool):
    async def execute(self, questions=None, **kwargs):
        self.require_main_agent()
        try:
            text, payload = templates.ask(self.agent.context, questions or kwargs)
        except ValueError as exc:
            raise RepairableException(str(exc)) from exc
        self.log_response(text, payload)
        return Response(message=text, break_loop=True)
