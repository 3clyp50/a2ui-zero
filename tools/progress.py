from helpers.errors import RepairableException
from helpers.tool import Response
from usr.plugins.a2ui_zero.helpers import surface_tool, templates


class Progress(surface_tool.SurfaceTool):
    async def execute(self, steps=None, current=None, title="", **kwargs):
        self.require_main_agent()
        try:
            data = templates.set_progress(self.agent.context, steps, current, title)
        except ValueError as exc:
            raise RepairableException(str(exc)) from exc
        return Response(message=templates.progress_text(data), break_loop=False)
