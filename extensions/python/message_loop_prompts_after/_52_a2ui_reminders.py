from agent import LoopData
from helpers import tool_policy
from helpers.extension import Extension
from usr.plugins.a2ui_zero.helpers import surfaces, templates
from usr.plugins.a2ui_zero.helpers.surface_tool import is_main_agent


class InteractionReminders(Extension):
    """Keeps the list honest, and asks for follow-ups while the agent still has the findings in view."""

    def execute(self, loop_data: LoopData = LoopData(), **kwargs):
        if not self.agent or not is_main_agent(self.agent):
            return
        extras, context = loop_data.extras_temporary, self.agent.context
        extras.pop("progress", None)
        extras.pop("follow_ups", None)
        surface = surfaces.get_surface(context, templates.PROGRESS)
        if surface and not templates.is_done(surface["data"]):
            extras["progress"] = self.agent.read_prompt(
                "agent.extras.progress.md", current=templates.progress_text(surface["data"]))
        suggested = context.get_data(templates.PENDING_KEY)
        if loop_data.iteration > 0 and not suggested and tool_policy.resolve_tool(self.agent, "suggest_chat").allowed:
            extras["follow_ups"] = self.agent.read_prompt("agent.extras.follow_ups.md")
