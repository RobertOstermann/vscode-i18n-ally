import {
  Check,
  Diff,
  MessageCircleQuestionMark,
  MessageSquare,
} from "lucide-react";

import type { getCommentState } from "@/utils/shared";

type CommentState = ReturnType<typeof getCommentState>;

export const CommentStateIcon = ({ state }: { state: CommentState }) => {
  switch (state) {
    case "approve":
      return <Check className="size-4 shrink-0 text-approve" />;
    case "request_change":
      return <Diff className="size-4 shrink-0 text-request-change" />;
    case "conflict":
      return (
        <MessageCircleQuestionMark className="size-4 shrink-0 text-comment" />
      );
    case "comment":
      return <MessageSquare className="size-4 shrink-0 opacity-40" />;
    default:
      return null;
  }
};
