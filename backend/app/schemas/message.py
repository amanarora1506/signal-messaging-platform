from pydantic import BaseModel, Field


class MessageSend(BaseModel):
    conversation_id: int
    client_message_id: str = Field(min_length=8, max_length=64)
    content: str = Field(min_length=1, max_length=4000)


class ReceiptUpdate(BaseModel):
    status: str = Field(pattern=r"^(delivered|read)$")


class MessageOut(BaseModel):
    id: int
    client_message_id: str
    conversation_id: int
    sender_id: int
    sender_display_name: str
    content: str
    created_at: str
    deleted: bool
    status: str
    receipts: list[dict]
