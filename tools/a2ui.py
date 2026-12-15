import json

from helpers.errors import RepairableException
from helpers.tool import Response
from usr.plugins.a2ui_zero.helpers import surface_tool, surfaces


class A2UI(surface_tool.SurfaceTool):
    async def execute(self, action="show", messages=None, text="", title="", **kwargs):
        if kwargs:
            raise RepairableException("Unsupported a2ui arguments: " + ", ".join(sorted(kwargs)))
        if action == "inspect":
            return Response(message=json.dumps(surfaces.get_state(self.agent.context), ensure_ascii=False), break_loop=False)
        if action != "show":
            raise RepairableException("a2ui supports show or inspect")
        if not isinstance(text, str) or not text.strip() or len(text) > 12000:
            raise RepairableException("a2ui show requires a short, non-empty text fallback")
        try:
            payload = surfaces.update(self.agent.context, messages, title)
        except (ValueError, TypeError) as exc:
            raise RepairableException(str(exc)) from exc
        self.log_response(text, payload, title)
        return Response(message=text, break_loop=True)
