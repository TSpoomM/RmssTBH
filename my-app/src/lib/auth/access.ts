import type { SessionUser } from "@/src/lib/auth/token";

/**
 * Who may read the logs page: the fs_ids in LOG_ADMIN_IDS (comma
 * separated), or anyone signed in while it is not set.
 */
export const canViewLogs = (user: Pick<SessionUser, "fsId"> | null) => {
  if (!user) return false;
  const admins = (process.env.LOG_ADMIN_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  return !admins.length || admins.includes(user.fsId);
};
