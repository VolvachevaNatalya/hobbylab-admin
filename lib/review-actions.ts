"use server";

import {
  getToken,
  buildAuthHeaders,
  getApiBase,
  extractError,
} from "@/lib/server-fetch";

export type ReviewActionResult = {
  ok: boolean;
  message?: string;
  sessionExpired?: boolean;
};

export async function deleteReview(reviewId: number): Promise<ReviewActionResult> {
  let base: string;
  try {
    base = getApiBase();
  } catch {
    return { ok: false, message: "Server misconfiguration." };
  }

  const token = await getToken();
  let res: Response;
  try {
    res = await fetch(`${base}/admin/reviews/${reviewId}`, {
      method: "DELETE",
      headers: buildAuthHeaders(token),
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
    return {
      ok: false,
      message: "Review not found. It may have already been deleted.",
    };
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    return { ok: false, message: extractError(body) };
  }

  return { ok: true };
}
