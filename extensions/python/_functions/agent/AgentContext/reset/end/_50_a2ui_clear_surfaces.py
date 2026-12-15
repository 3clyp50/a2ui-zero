from helpers.extension import Extension
from usr.plugins.a2ui_zero.helpers import surfaces


class ClearSurfaces(Extension):
    """Surfaces belong to the transcript, so resetting the chat removes them too."""

    def execute(self, data=None, **kwargs):
        surfaces.clear(data["args"][0])
