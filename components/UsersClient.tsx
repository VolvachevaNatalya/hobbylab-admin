"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { UserListItem } from "@/types/api";
import { blockUser, unblockUser } from "@/lib/user-actions";

interface Props {
  items: UserListItem[];
  total: number;
  page: number;
  totalPages: number;
  currentAdminId: number | null;
}

type Toast = { kind: "success" | "error"; message: string };

function formatDate(value: string | null): string {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

const HEADINGS = [
  "Name",
  "Email",
  "Provider",
  "Status",
  "System admin",
  "Created",
  "Actions",
] as const;

export default function UsersClient({
  items,
  total,
  page,
  totalPages,
  currentAdminId,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmUser, setConfirmUser] = useState<UserListItem | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  function showToast(kind: Toast["kind"], message: string) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ kind, message });
    toastTimerRef.current = setTimeout(() => setToast(null), 5000);
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!confirmUser) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isPending) {
        setConfirmUser(null);
        setDialogError(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmUser, isPending]);

  function canBlock(user: UserListItem): boolean {
    if (user.is_system_admin) return false;
    if (currentAdminId !== null && user.id === currentAdminId) return false;
    return true;
  }

  function handleBlockClick(user: UserListItem) {
    setConfirmUser(user);
    setDialogError(null);
  }

  function handleUnblockClick(user: UserListItem) {
    startTransition(async () => {
      const result = await unblockUser(user.id);
      if (result.sessionExpired) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = "/api/auth/logout";
        return;
      }
      if (!result.ok) {
        showToast("error", result.message ?? "Failed to unblock user.");
        return;
      }
      showToast("success", `${user.name ?? user.email} has been unblocked.`);
      router.refresh();
    });
  }

  function handleConfirmBlock() {
    if (!confirmUser) return;
    setDialogError(null);
    startTransition(async () => {
      const result = await blockUser(confirmUser.id);
      if (result.sessionExpired) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = "/api/auth/logout";
        return;
      }
      if (!result.ok) {
        setDialogError(result.message ?? "Failed to block user.");
        return;
      }
      const name = confirmUser.name ?? confirmUser.email;
      setConfirmUser(null);
      showToast("success", `${name} has been blocked.`);
      router.refresh();
    });
  }

  function closeDialog() {
    if (isPending) return;
    setConfirmUser(null);
    setDialogError(null);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-semibold text-gray-900">Users</h1>
        <span className="text-sm text-gray-400">{total} total</span>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            toast.kind === "success"
              ? "border-green-200 bg-green-50 text-green-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span>{toast.message}</span>
          <button
            onClick={() => setToast(null)}
            className="ml-4 opacity-50 hover:opacity-80"
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                {HEADINGS.map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className="whitespace-nowrap px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan={HEADINGS.length}
                    className="px-4 py-10 text-center text-sm text-gray-400"
                  >
                    No users found.
                  </td>
                </tr>
              ) : (
                items.map((user) => {
                  const isActive = user.status === "active";
                  const isBlocked = user.status === "blocked";
                  const blockDisabled = !canBlock(user);
                  const blockTitle = user.is_system_admin
                    ? "System administrators cannot be blocked"
                    : user.id === currentAdminId
                    ? "You cannot block your own account"
                    : undefined;

                  return (
                    <tr
                      key={user.id}
                      className="transition-colors hover:bg-gray-50"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-900">
                        {user.name ?? (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700">
                        {user.email}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">
                        {user.provider ?? (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm">
                        {user.status ? (
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                              isBlocked
                                ? "bg-red-50 text-red-700"
                                : isActive
                                ? "bg-green-50 text-green-700"
                                : "bg-gray-100 text-gray-700"
                            }`}
                          >
                            {user.status}
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm">
                        {user.is_system_admin ? (
                          <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                            Admin
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-500">
                            Not admin
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">
                        {formatDate(user.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {isActive && (
                          <button
                            onClick={() => handleBlockClick(user)}
                            disabled={blockDisabled || isPending}
                            title={blockTitle}
                            className={`text-xs font-medium ${
                              blockDisabled
                                ? "cursor-not-allowed text-gray-300"
                                : "text-red-600 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                            }`}
                          >
                            Block
                          </button>
                        )}
                        {isBlocked && (
                          <button
                            onClick={() => handleUnblockClick(user)}
                            disabled={isPending}
                            className="text-xs font-medium text-blue-600 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Unblock
                          </button>
                        )}
                        {!isActive && !isBlocked && (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          {hasPrev ? (
            <Link
              href={`/users?page=${page - 1}`}
              className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-gray-700 transition-colors hover:bg-gray-50"
            >
              ← Previous
            </Link>
          ) : (
            <span className="cursor-not-allowed rounded-lg border border-gray-100 px-4 py-2 text-gray-300">
              ← Previous
            </span>
          )}
          <span className="text-gray-500">
            Page {page} of {totalPages}
          </span>
          {hasNext ? (
            <Link
              href={`/users?page=${page + 1}`}
              className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-gray-700 transition-colors hover:bg-gray-50"
            >
              Next →
            </Link>
          ) : (
            <span className="cursor-not-allowed rounded-lg border border-gray-100 px-4 py-2 text-gray-300">
              Next →
            </span>
          )}
        </div>
      )}

      {/* Block confirmation dialog */}
      {confirmUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={closeDialog}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-semibold text-gray-900">
              Block user
            </h2>
            <p className="mt-3 text-sm text-gray-600">
              Block{" "}
              <span className="font-medium text-gray-900">
                {confirmUser.name ?? confirmUser.email}
              </span>
              {confirmUser.name && <> ({confirmUser.email})</>}? Their account
              will be suspended and they will not be able to log in.
            </p>

            {dialogError && (
              <p className="mt-3 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
                {dialogError}
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                onClick={closeDialog}
                disabled={isPending}
                className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmBlock}
                disabled={isPending}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPending ? "Blocking…" : "Block user"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
