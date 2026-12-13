import { Check, CheckCheck, Clock } from "lucide-react";

export function ReceiptTicks({ status }: { status: string }) {
  if (status === "sending") {
    return (
      <span className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border border-current opacity-90" aria-label="Sending">
        <Clock className="h-3 w-3" strokeWidth={2.25} />
      </span>
    );
  }
  if (status === "read") {
    return (
      <span className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-white text-[#1769d2]" aria-label="Read">
        <CheckCheck className="h-3 w-3" strokeWidth={2.5} />
      </span>
    );
  }
  if (status === "delivered") {
    return (
      <span className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border border-white bg-white/15 text-white" aria-label="Delivered">
        <CheckCheck className="h-3 w-3" strokeWidth={2.5} />
      </span>
    );
  }
  if (status === "sent") {
    return (
      <span className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border border-current opacity-90" aria-label="Sent">
        <Check className="h-3 w-3" strokeWidth={2.5} />
      </span>
    );
  }
  return null;
}
