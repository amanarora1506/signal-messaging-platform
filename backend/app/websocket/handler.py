from fastapi import HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.models.message import Message
from app.models.user import User
from app.services.conversation_service import load_conversation, mark_read, require_membership
from app.services.message_service import persist_message, upsert_receipt
from app.services.serializers import other_member_ids, serialize_conversation, serialize_message
from app.utils.time import utcnow
from app.websocket.manager import manager


async def authenticate_socket(websocket: WebSocket, db: Session) -> User | None:
    token = websocket.query_params.get("token")
    if not token:
        auth = websocket.headers.get("authorization") or websocket.headers.get("Authorization")
        if auth and auth.lower().startswith("bearer "):
            token = auth.split(" ", 1)[1]
    if not token:
        await websocket.close(code=4401)
        return None
    username = decode_access_token(token)
    if not username:
        await websocket.close(code=4401)
        return None
    user = db.query(User).filter(User.username == username).first()
    if user is None or not user.is_verified:
        await websocket.close(code=4401)
        return None
    return user


async def set_presence(db: Session, user: User, online: bool) -> None:
    user.is_online = online
    if not online:
        user.last_seen_at = utcnow()
    db.commit()
    await manager.broadcast_to_users(
        list(manager.online_user_ids()),
        {
            "event": "presence.update",
            "user_id": user.id,
            "is_online": online,
            "last_seen_at": user.last_seen_at.isoformat().replace("+00:00", "Z") if user.last_seen_at else None,
        },
        exclude=None,
    )


async def handle_websocket(websocket: WebSocket, db: Session) -> None:
    user = await authenticate_socket(websocket, db)
    if user is None:
        return
    await websocket.accept()
    await manager.connect(user.id, websocket)
    await set_presence(db, user, True)
    try:
        while True:
            data = await websocket.receive_json()
            event = data.get("event")
            try:
                await dispatch_event(db, user, data, event)
            except Exception as exc:
                detail = exc.detail if isinstance(exc, HTTPException) else "Unable to process event"
                error = {"event": "error", "detail": detail}
                if event == "message.send" and data.get("client_message_id") is not None:
                    error["client_message_id"] = str(data["client_message_id"])
                await websocket.send_json(error)
    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(user.id, websocket)
        still_online = manager.is_online(user.id)
        await set_presence(db, user, still_online)


async def dispatch_event(db: Session, user: User, data: dict, event: str | None) -> None:
    if event == "message.send":
        conversation_id = int(data["conversation_id"])
        client_message_id = str(data["client_message_id"])
        content = str(data.get("content") or "")
        message = persist_message(db, user.id, conversation_id, client_message_id, content)
        conversation = load_conversation(db, conversation_id)
        member_ids = [m.user_id for m in conversation.members if m.is_active]
        payload = serialize_message(message, user.id, member_ids)
        await manager.send_to_user(user.id, {"event": "message.ack", "message": payload})
        for uid in member_ids:
            if uid == user.id:
                continue
            member_payload = serialize_message(message, uid, member_ids)
            await manager.send_to_user(uid, {"event": "message.new", "message": member_payload})
        return

    if event == "message.delivered":
        message_id = int(data["message_id"])
        message = upsert_receipt(db, user.id, message_id, "delivered")
        conversation = load_conversation(db, message.conversation_id)
        member_ids = [m.user_id for m in conversation.members if m.is_active]
        await manager.broadcast_to_users(
            member_ids,
            {"event": "receipt.updated", "message": serialize_message(message, message.sender_id, member_ids)},
        )
        return

    if event == "message.read":
        conversation_id = int(data["conversation_id"])
        message_ids = data.get("message_ids") or []
        normalized_ids = list(dict.fromkeys(int(mid) for mid in message_ids))
        if normalized_ids:
            matching_count = (
                db.query(Message.id)
                .filter(
                    Message.id.in_(normalized_ids),
                    Message.conversation_id == conversation_id,
                )
                .count()
            )
            if matching_count != len(normalized_ids):
                raise HTTPException(
                    status_code=400,
                    detail="All read receipts must belong to the specified conversation",
                )
            conversation = load_conversation(db, conversation_id)
            member_ids = [m.user_id for m in conversation.members if m.is_active]
            for message_id in normalized_ids:
                message = upsert_receipt(db, user.id, message_id, "read")
                await manager.broadcast_to_users(
                    member_ids,
                    {
                        "event": "receipt.updated",
                        "message": serialize_message(message, message.sender_id, member_ids),
                    },
                )
        mark_read(db, user.id, conversation_id)
        return

    if event in {"typing.start", "typing.stop"}:
        conversation_id = int(data["conversation_id"])
        require_membership(db, conversation_id, user.id)
        conversation = load_conversation(db, conversation_id)
        targets = other_member_ids(conversation, user.id)
        await manager.broadcast_to_users(
            targets,
            {
                "event": event,
                "conversation_id": conversation_id,
                "user_id": user.id,
                "display_name": user.display_name,
            },
        )
        return

    if event == "conversation.read":
        conversation_id = int(data["conversation_id"])
        conversation = mark_read(db, user.id, conversation_id)
        await manager.send_to_user(
            user.id,
            {"event": "conversation.updated", "conversation": serialize_conversation(db, load_conversation(db, conversation_id), user.id)},
        )
        return

    raise ValueError("Unknown event")
