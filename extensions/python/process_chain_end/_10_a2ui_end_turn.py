from helpers.extension import Extension
from helpers.persist_chat import save_tmp_chat
from usr.plugins.a2ui_zero.helpers import templates


class EndTurn(Extension):
    def execute(self, **kwargs):
        if self.agent and templates.end_turn(self.agent.context):
            save_tmp_chat(self.agent.context)  # the framework's last save was before this
