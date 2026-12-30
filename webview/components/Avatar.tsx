import type { ReviewComment } from "@/core/types";
import { getAvatarFromEmail } from "@/utils/shared";

export const Avatar = ({ user }: { user: ReviewComment["user"] }) => (
  <img
    className="mt-2 size-7 shrink-0 rounded-full bg-foreground/20"
    src={getAvatarFromEmail(user?.email)}
    alt={user?.name ?? ""}
    title={user?.name}
  />
);
