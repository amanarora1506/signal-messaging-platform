from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.conversation import Conversation, ConversationMember
from tests.conftest import auth_header, login, make_user


def test_direct_chat_reuse_and_contacts(client: TestClient, db: Session):
    make_user(db, "alice")
    make_user(db, "bob")
    token = login(client, "alice")
    headers = auth_header(token)
    added = client.post("/contacts", json={"username": "bob"}, headers=headers)
    assert added.status_code == 201
    first = client.post("/conversations/direct", json={"username": "bob"}, headers=headers)
    second = client.post("/conversations/direct", json={"username": "bob"}, headers=headers)
    assert first.status_code == 200
    assert first.json()["id"] == second.json()["id"]
    listed = client.get("/conversations", headers=headers)
    assert listed.status_code == 200
    assert len(listed.json()) == 1


def test_phone_discovery_and_note_to_self(client: TestClient, db: Session):
    alice = make_user(db, "alice")
    make_user(db, "bob")
    token = login(client, "alice")
    headers = auth_header(token)

    search = client.get("/users/search", params={"q": "+1555bob"}, headers=headers)
    assert search.status_code == 200
    assert [item["username"] for item in search.json()] == ["bob"]

    first = client.post("/conversations/direct", json={"user_id": alice.id}, headers=headers)
    second = client.post("/conversations/direct", json={"user_id": alice.id}, headers=headers)
    assert first.status_code == 200
    assert first.json()["id"] == second.json()["id"]
    assert first.json()["other_user"]["id"] == alice.id
    assert first.json()["other_user"]["display_name"] == alice.display_name

    with client.websocket_connect(f"/ws?token={token}") as websocket:
        websocket.send_json(
            {
                "event": "message.send",
                "conversation_id": first.json()["id"],
                "client_message_id": "note-to-self-message",
                "content": "Private note",
            }
        )
        ack = websocket.receive_json()
        while ack.get("event") != "message.ack":
            ack = websocket.receive_json()
    history = client.get(
        f"/conversations/{first.json()['id']}/messages", headers=headers
    )
    assert history.status_code == 200
    assert history.json()[0]["content"] == "Private note"


def test_group_admin_and_remove(client: TestClient, db: Session):
    make_user(db, "alice")
    bob = make_user(db, "bob")
    carol = make_user(db, "carol")
    alice_token = login(client, "alice")
    bob_token = login(client, "bob")
    group = client.post(
        "/groups",
        json={"name": "Hike", "member_ids": [bob.id, carol.id]},
        headers=auth_header(alice_token),
    )
    assert group.status_code == 201
    gid = group.json()["id"]
    forbidden = client.post(
        f"/groups/{gid}/members",
        json={"user_id": carol.id},
        headers=auth_header(bob_token),
    )
    assert forbidden.status_code == 403
    removed = client.delete(f"/groups/{gid}/members/{bob.id}", headers=auth_header(alice_token))
    assert removed.status_code == 200
    history = client.get(f"/conversations/{gid}/messages", headers=auth_header(bob_token))
    assert history.status_code == 403


def test_last_group_admin_cannot_leave(client: TestClient, db: Session):
    alice = make_user(db, "alice")
    bob = make_user(db, "bob")
    alice_token = login(client, "alice")
    group = client.post(
        "/groups", json={"name": "Only admin", "member_ids": [bob.id]}, headers=auth_header(alice_token)
    )
    assert group.status_code == 201

    leave = client.delete(
        f"/groups/{group.json()['id']}/members/{alice.id}", headers=auth_header(alice_token)
    )
    assert leave.status_code == 400
    assert "last admin" in leave.json()["detail"].lower()

    details = client.get(f"/conversations/{group.json()['id']}", headers=auth_header(alice_token))
    assert details.status_code == 200
    assert any(member["user"]["id"] == alice.id and member["is_active"] for member in details.json()["members"])


def test_group_create_rejects_whitespace_only_name(client: TestClient, db: Session):
    make_user(db, "alice")
    token = login(client, "alice")
    res = client.post("/groups", json={"name": "   ", "member_ids": []}, headers=auth_header(token))
    assert res.status_code == 422


def test_group_create_rejects_empty_or_creator_only_members_without_creating_group(
    client: TestClient, db: Session
):
    alice = make_user(db, "alice")
    make_user(db, "bob")
    headers = auth_header(login(client, "alice"))
    existing_groups = db.query(Conversation).filter(Conversation.type == "group").count()

    empty = client.post("/groups", json={"name": "No members", "member_ids": []}, headers=headers)
    assert empty.status_code == 422
    assert db.query(Conversation).filter(Conversation.type == "group").count() == existing_groups

    creator_only = client.post(
        "/groups", json={"name": "Only creator", "member_ids": [alice.id]}, headers=headers
    )
    assert creator_only.status_code == 422
    assert db.query(Conversation).filter(Conversation.type == "group").count() == existing_groups


def test_group_create_with_members_persists_group_and_members(client: TestClient, db: Session):
    alice = make_user(db, "alice")
    bob = make_user(db, "bob")
    headers = auth_header(login(client, "alice"))

    created = client.post(
        "/groups", json={"name": " Valid group ", "member_ids": [bob.id]}, headers=headers
    )

    assert created.status_code == 201
    assert created.json()["name"] == "Valid group"
    conversation_id = created.json()["id"]
    persisted = db.query(Conversation).filter(Conversation.id == conversation_id).one()
    members = (
        db.query(ConversationMember)
        .filter(ConversationMember.conversation_id == conversation_id, ConversationMember.is_active.is_(True))
        .all()
    )
    assert persisted.type == "group"
    assert {member.user_id for member in members} == {alice.id, bob.id}


def test_group_update_rejects_whitespace_only_name(client: TestClient, db: Session):
    make_user(db, "alice")
    bob = make_user(db, "bob")
    token = login(client, "alice")
    group = client.post(
        "/groups",
        json={"name": "Valid group", "member_ids": [bob.id]},
        headers=auth_header(token),
    )
    assert group.status_code == 201

    updated = client.patch(
        f"/groups/{group.json()['id']}",
        json={"name": "   "},
        headers=auth_header(token),
    )
    assert updated.status_code == 422
    details = client.get(f"/groups/{group.json()['id']}", headers=auth_header(token))
    assert details.status_code == 200
    assert details.json()["name"] == "Valid group"

    renamed = client.patch(
        f"/groups/{group.json()['id']}",
        json={"name": "  Renamed group  "},
        headers=auth_header(token),
    )
    assert renamed.status_code == 200
    assert renamed.json()["name"] == "Renamed group"


def test_websocket_message_and_receipts(client: TestClient, db: Session):
    alice = make_user(db, "alice")
    bob = make_user(db, "bob")
    alice_token = login(client, "alice")
    bob_token = login(client, "bob")
    conv = client.post("/conversations/direct", json={"username": "bob"}, headers=auth_header(alice_token)).json()

    with client.websocket_connect(f"/ws?token={alice_token}") as alice_ws, client.websocket_connect(
        f"/ws?token={bob_token}"
    ) as bob_ws:
        alice_ws.send_json(
            {
                "event": "message.send",
                "conversation_id": conv["id"],
                "client_message_id": "client-msg-1",
                "content": "Hello Bob",
            }
        )
        ack = alice_ws.receive_json()
        while ack.get("event") != "message.ack":
            ack = alice_ws.receive_json()
        incoming = bob_ws.receive_json()
        while incoming.get("event") != "message.new":
            incoming = bob_ws.receive_json()
        assert incoming["message"]["content"] == "Hello Bob"
        bob_ws.send_json({"event": "message.delivered", "message_id": incoming["message"]["id"]})
        bob_ws.send_json(
            {
                "event": "message.read",
                "conversation_id": conv["id"],
                "message_ids": [incoming["message"]["id"]],
            }
        )

    history = client.get(f"/conversations/{conv['id']}/messages", headers=auth_header(alice_token))
    assert history.status_code == 200
    assert history.json()[0]["content"] == "Hello Bob"
    assert history.json()[0]["status"] in {"delivered", "read"}
    _ = (alice, bob)


def test_idempotency_key_cannot_broadcast_across_conversations(client: TestClient, db: Session):
    make_user(db, "alice")
    make_user(db, "bob")
    make_user(db, "carol")
    alice_token = login(client, "alice")
    bob_token = login(client, "bob")
    carol_token = login(client, "carol")
    bob_conversation = client.post(
        "/conversations/direct", json={"username": "bob"}, headers=auth_header(alice_token)
    ).json()
    carol_conversation = client.post(
        "/conversations/direct", json={"username": "carol"}, headers=auth_header(alice_token)
    ).json()
    client_message_id = "same-client-message-id"

    with client.websocket_connect(f"/ws?token={alice_token}") as alice_ws, client.websocket_connect(
        f"/ws?token={bob_token}"
    ) as bob_ws, client.websocket_connect(f"/ws?token={carol_token}") as carol_ws:
        alice_ws.send_json(
            {
                "event": "message.send",
                "conversation_id": bob_conversation["id"],
                "client_message_id": client_message_id,
                "content": "Only Bob should see this",
            }
        )
        ack = alice_ws.receive_json()
        while ack.get("event") != "message.ack":
            ack = alice_ws.receive_json()
        incoming = bob_ws.receive_json()
        while incoming.get("event") != "message.new":
            incoming = bob_ws.receive_json()

        alice_ws.send_json(
            {
                "event": "message.send",
                "conversation_id": carol_conversation["id"],
                "client_message_id": client_message_id,
                "content": "This must be rejected",
            }
        )
        rejection = alice_ws.receive_json()
        while rejection.get("event") != "error":
            rejection = alice_ws.receive_json()
        assert rejection["client_message_id"] == client_message_id

        alice_ws.send_json({"event": "typing.start", "conversation_id": carol_conversation["id"]})
        next_for_carol = carol_ws.receive_json()
        while next_for_carol.get("event") != "typing.start":
            assert next_for_carol.get("event") != "message.new"
            next_for_carol = carol_ws.receive_json()

    carol_history = client.get(
        f"/conversations/{carol_conversation['id']}/messages", headers=auth_header(carol_token)
    )
    assert carol_history.status_code == 200
    assert carol_history.json() == []


def test_read_receipt_batch_broadcasts_each_message(client: TestClient, db: Session):
    make_user(db, "alice")
    make_user(db, "bob")
    alice_token = login(client, "alice")
    bob_token = login(client, "bob")
    conversation = client.post(
        "/conversations/direct", json={"username": "bob"}, headers=auth_header(alice_token)
    ).json()
    message_ids = []

    with client.websocket_connect(f"/ws?token={alice_token}") as alice_ws, client.websocket_connect(
        f"/ws?token={bob_token}"
    ) as bob_ws:
        for index in range(2):
            alice_ws.send_json(
                {
                    "event": "message.send",
                    "conversation_id": conversation["id"],
                    "client_message_id": f"batch-message-{index}",
                    "content": f"Message {index}",
                }
            )
            ack = alice_ws.receive_json()
            while ack.get("event") != "message.ack":
                ack = alice_ws.receive_json()
            message_ids.append(ack["message"]["id"])
            incoming = bob_ws.receive_json()
            while incoming.get("event") != "message.new":
                incoming = bob_ws.receive_json()

        bob_ws.send_json(
            {
                "event": "message.read",
                "conversation_id": conversation["id"],
                "message_ids": message_ids,
            }
        )
        updated_ids = set()
        while len(updated_ids) < len(message_ids):
            update = alice_ws.receive_json()
            if update.get("event") == "receipt.updated":
                updated_ids.add(update["message"]["id"])

    assert updated_ids == set(message_ids)


def test_opening_conversation_marks_message_read_and_notifies_sender(client: TestClient, db: Session):
    make_user(db, "alice")
    bob = make_user(db, "bob")
    alice_token = login(client, "alice")
    bob_token = login(client, "bob")
    conversation = client.post(
        "/conversations/direct", json={"username": "bob"}, headers=auth_header(alice_token)
    ).json()

    with client.websocket_connect(f"/ws?token={alice_token}") as alice_ws, client.websocket_connect(
        f"/ws?token={bob_token}"
    ) as bob_ws:
        alice_ws.send_json(
            {
                "event": "message.send",
                "conversation_id": conversation["id"],
                "client_message_id": "read-on-open-check",
                "content": "Open this conversation",
            }
        )
        ack = alice_ws.receive_json()
        while ack.get("event") != "message.ack":
            ack = alice_ws.receive_json()
        message_id = ack["message"]["id"]

        incoming = bob_ws.receive_json()
        while incoming.get("event") != "message.new":
            incoming = bob_ws.receive_json()
        assert incoming["message"]["id"] == message_id

        bob_ws.send_json({"event": "message.delivered", "message_id": message_id})
        delivered_update = alice_ws.receive_json()
        while not (
            delivered_update.get("event") == "receipt.updated"
            and delivered_update["message"]["id"] == message_id
        ):
            delivered_update = alice_ws.receive_json()
        assert delivered_update["message"]["status"] == "delivered"

        opened_history = client.get(
            f"/conversations/{conversation['id']}/messages", headers=auth_header(bob_token)
        )
        assert opened_history.status_code == 200
        assert opened_history.json()[0]["status"] == "received"

        bob_ws.send_json(
            {
                "event": "message.read",
                "conversation_id": conversation["id"],
                "message_ids": [message_id],
            }
        )
        read_update = alice_ws.receive_json()
        while not (
            read_update.get("event") == "receipt.updated"
            and read_update["message"]["id"] == message_id
        ):
            read_update = alice_ws.receive_json()

    assert read_update["message"]["status"] == "read"
    assert read_update["message"]["receipts"]
    receipt_statuses = {receipt["user_id"]: receipt["status"] for receipt in read_update["message"]["receipts"]}
    assert receipt_statuses[bob.id] == "read"

    sender_history = client.get(
        f"/conversations/{conversation['id']}/messages", headers=auth_header(alice_token)
    )
    assert sender_history.status_code == 200
    assert sender_history.json()[0]["status"] == "read"


def test_same_conversation_retry_after_reconnect_returns_existing_message(client: TestClient, db: Session):
    make_user(db, "alice")
    make_user(db, "bob")
    alice_token = login(client, "alice")
    bob_token = login(client, "bob")
    conversation = client.post(
        "/conversations/direct", json={"username": "bob"}, headers=auth_header(alice_token)
    ).json()
    client_message_id = "retry-across-reconnect"

    with client.websocket_connect(f"/ws?token={alice_token}") as alice_ws:
        alice_ws.send_json(
            {
                "event": "message.send",
                "conversation_id": conversation["id"],
                "client_message_id": client_message_id,
                "content": "Persist once",
            }
        )
        first_ack = alice_ws.receive_json()
        while first_ack.get("event") != "message.ack":
            first_ack = alice_ws.receive_json()

    with client.websocket_connect(f"/ws?token={alice_token}") as alice_ws:
        alice_ws.send_json(
            {
                "event": "message.send",
                "conversation_id": conversation["id"],
                "client_message_id": client_message_id,
                "content": "Persist once",
            }
        )
        retry_ack = alice_ws.receive_json()
        while retry_ack.get("event") != "message.ack":
            retry_ack = alice_ws.receive_json()

    history = client.get(
        f"/conversations/{conversation['id']}/messages", headers=auth_header(bob_token)
    )
    assert retry_ack["message"]["id"] == first_ack["message"]["id"]
    assert len(history.json()) == 1
