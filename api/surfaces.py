from agent import AgentContext
from helpers.api import ApiHandler, Request, Response
from helpers.persist_chat import save_tmp_chat
from helpers.plugins import get_enabled_plugins
from usr.plugins.a2ui_zero.helpers import surfaces, templates
from usr.plugins.a2ui_zero.helpers.protocol import action_message


class Surfaces(ApiHandler):
    async def process(self, input: dict, request: Request) -> dict | Response:
        identifiers = ("action", "context_id", "surface_id", "component_id", "chat_id")
        if not isinstance(input, dict) or not all(isinstance(input.get(key, ""), str) for key in identifiers):
            return Response(status=400, response="Expected string action and identifiers")
        context = AgentContext.get(input.get("context_id", ""))
        if context is None:
            return Response(status=404, response="Chat not found")
        if "a2ui_zero" not in get_enabled_plugins(context.get_agent()):
            return Response(status=403, response="Interactions is disabled")
        action, surface_id = input.get("action", "list"), input.get("surface_id", "")
        if action == "list":
            return {"context_id": context.id, **surfaces.get_state(context)}
        if action in ("close", "nest", "started"):
            if not surface_id.startswith(templates.CHAT):
                return Response(status=400, response="Only suggested chats can be closed or started")
            if action == "close":
                templates.close(context, surface_id)
            else:
                chat = AgentContext.get(input.get("chat_id", ""))
                if chat is None or chat is context or not surfaces.get_surface(context, surface_id):
                    return Response(status=404, response="Chat not found")
                if action == "nest":
                    templates.nest(context, surface_id, chat)
                    return {"context_id": context.id}
                templates.mark_started(context, surface_id, chat.id)
            save_tmp_chat(context)
            return {"context_id": context.id}
        if action != "prepare_action":
            return Response(status=400, response="Unknown action")
        if type(input.get("revision")) is not int:
            return Response(status=400, response="Expected a numeric revision")
        surface = surfaces.get_surface(context, surface_id)
        if not surface or surface["revision"] != input.get("revision"):
            return Response(status=409, response="This view has changed. Use the latest response in chat.")
        component_id = input.get("component_id", "")
        try:
            message = action_message(surface, component_id, input.get("values", {}))
        except (ValueError, TypeError) as exc:
            return Response(status=400, response=str(exc))
        return {"message": message, "context_id": context.id,
                "event": surface["components"][component_id]["action"]["event"]["name"]}
