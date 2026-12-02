import { Check, CheckCheck } from "lucide-react";

export default function Ticks({ message, currentUserId, participants = [] }) {
  if (!message || message.messageType === "system") return null;

  const senderId = message.sender?._id || message.sender;
  if (senderId !== currentUserId) return null;

  const recipientIds = participants
    .map((p) => (p._id ? p._id.toString() : p.toString()))
    .filter((id) => id !== currentUserId);

  const deliveredSet = new Set((message.deliveredTo || []).map(String));
  const seenSet = new Set((message.seenBy || []).map(String));

  const isSeen =
    recipientIds.length > 0 &&
    recipientIds.some((id) => seenSet.has(id));

  const isDelivered =
    isSeen ||
    (recipientIds.length > 0 &&
      recipientIds.some((id) => deliveredSet.has(id)));

  if (isSeen) {
    return (
      <span className="cb-ticks seen" title="Seen">
        <CheckCheck size={15} strokeWidth={2.3} />
      </span>
    );
  }

  if (isDelivered) {
    return (
      <span className="cb-ticks delivered" title="Delivered">
        <CheckCheck size={15} strokeWidth={2.1} />
      </span>
    );
  }

  return (
    <span className="cb-ticks sent" title="Sent">
      <Check size={15} strokeWidth={2.1} />
    </span>
  );
}
