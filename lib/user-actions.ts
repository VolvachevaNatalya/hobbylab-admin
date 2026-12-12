"use server";

import {
  getToken,
  buildAuthHeaders,
  getApiBase,
  extractError,
} from "@/lib/server-fetch";

export type UserActionResult = {
  ok: boolean;
  message?: string;
  sessionExpired?: boolean;
};

async function patchUser(
  userId: number,
  action: "block" | "unblock"
): Promise<UserActionResult> {
  let base: string;
  try {
    base = getApiBase();
  } catch {
    return { ok: false, message: "Server misconfiguration." };
  }

  const token = await getToken();
  let res: Response;
  try {
    res = await fetch(`${base}/admin/users/${userId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...buildAuthHeaders(token),
      },
      body: JSON.stringify({ action }),
      cache: "no-store",
    });
  } catch {
    return {
      ok: false,
      message: "Backend is temporarily unavailable. Please try again.",
    };
  }

  if (res.status === 401 || res.status === 403)
    return { ok: false, sessionExpired: true };
  if (res.status === 404)
    return { ok: false, message: "User not found." };
  if (res.status === 400 || res.status === 422) {
    const body = await res.json().catch(() => null);
    return { ok: false, message: extractError(body) };
  }
  if (!res.ok)
    return {
      ok: false,
      message: `Failed to ${action} user. Please try again.`,
    };

  return { ok: true };
}

export async function blockUser(userId: number): Promise<UserActionResult> {
  return patchUser(userId, "block");
}

export async function unblockUser(userId: number): Promise<UserActionResult> {
  return patchUser(userId, "unblock");
}
