"""Base for tools whose result is a surface, so they add no process step of their own."""

from agent import AgentContextType
from helpers.errors import RepairableException
from helpers.tool import Tool
from usr.plugins.a2ui_zero.helpers.protocol import STATE_KEY


def is_main_agent(agent):
    return agent.number == 0 and agent.context.type != AgentContextType.BACKGROUND


class SurfaceTool(Tool):
    def require_main_agent(self):
        if not is_main_agent(self.agent):
            raise RepairableException(
                f"{self.name} belongs to the chat's main agent. Return this in your response to your superior instead.")

    def log_response(self, text, payload, heading=""):
        """Log a reply that other channels read as text and the WebUI draws as a surface."""
        params = self.loop_data.params_temporary if self.loop_data else {}
        generating = params.get("log_item_generating")
        self.agent.context.log.log(
            type="response", heading=heading or f"icon://chat {self.agent.agent_name}: Responding", content=text,
            kvps={STATE_KEY: payload, "finished": True}, id=generating.id if generating else "")

    async def before_execution(self, **kwargs):
        pass

    async def after_execution(self, response, **kwargs):
        self.agent.hist_add_tool_result(self.name, response.message, **(response.additional or {}))
