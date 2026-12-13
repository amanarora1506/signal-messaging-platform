import { formatTime } from "@/lib/format";
import type { ChatMessage } from "@/types";
import { ReceiptTicks } from "./ReceiptTicks";

export function MessageBubble({
  message,
  mine,
  showName,
  groupedWithPrevious = false,
  groupedWithNext = false,
}: {
  message: ChatMessage;
  mine: boolean;
  showName?: boolean;
  groupedWithPrevious?: boolean;
  groupedWithNext?: boolean;
}) {
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"} px-4 ${groupedWithPrevious ? "pt-0" : "pt-2"}`}>
      <div className={`max-w-[75%] ${mine ? "items-end" : "items-start"} flex flex-col`}>
        {showName && !mine ? (
          <span className="mb-0.5 px-1 text-[11px] font-medium text-[#6191f3]">{message.sender_display_name}</span>
        ) : null}
        <div
          className={`bubble ${mine ? "bubble-out" : "bubble-in"} ${
            groupedWithPrevious ? (mine ? "bubble-group-top-out" : "bubble-group-top-in") : ""
          } ${groupedWithNext ? (mine ? "bubble-group-bottom-out" : "bubble-group-bottom-in") : ""}`}
        >
          <p className="whitespace-pre-wrap break-words text-[14.5px] leading-5">
            {message.deleted ? "This message was deleted" : message.content}
          </p>
          <div className={`mt-1 flex items-center justify-end gap-1 text-[11px] ${mine ? "text-white/80" : "text-[var(--text-muted)]"}`}>
            <span>{formatTime(message.created_at)}</span>
            {mine ? <ReceiptTicks status={message.status} /> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
