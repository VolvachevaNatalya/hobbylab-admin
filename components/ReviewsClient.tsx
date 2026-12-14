"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { ReviewListItem } from "@/types/api";
import { deleteReview } from "@/lib/review-actions";
import OrgSelector from "@/components/OrgSelector";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Filters {
  search: string;
  rating: string;
  status: string;
  sort: string;
  organizationId: string;
}

interface Props {
  items: ReviewListItem[];
  total: number;
  page: number;
  totalPages: number;
  filters: Filters;
}

type Toast = { kind: "success" | "error"; message: string };

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildHref(f: Filters, page: number): string {
  const params = new URLSearchParams();
  if (page > 1) params.set("page", String(page));
  if (f.search) params.set("search", f.search);
  if (f.rating) params.set("rating", f.rating);
  if (f.status) params.set("status", f.status);
  if (f.sort && f.sort !== "newest") params.set("sort", f.sort);
  if (f.organizationId) params.set("organization_id", f.organizationId);
  const qs = params.toString();
  return qs ? `/reviews?${qs}` : "/reviews";
}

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

function statusBadgeClass(status: string): string {
  switch (status.toLowerCase()) {
    case "active":
      return "bg-green-50 text-green-700";
    case "rejected":
      return "bg-red-50 text-red-700";
    case "pending":
      return "bg-amber-50 text-amber-700";
    default:
      return "bg-gray-100 text-gray-700";
  }
}

// ─── Constants ────────────────────────────────────────────────────────────────

const MAX_PREVIEW_IMAGES = 3;

const HEADINGS = [
  "ID",
  "Author",
  "Organization",
  "Rating",
  "Review",
  "Status",
  "Created",
  "Images",
  "Actions",
] as const;

const INPUT_CLASS =
  "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

const SELECT_CLASS =
  "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

// ─── Component ────────────────────────────────────────────────────────────────

export default function ReviewsClient({
  items,
  total,
  page,
  totalPages,
  filters,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmReview, setConfirmReview] = useState<ReviewListItem | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Uncontrolled ref for the search text input — avoids setState-in-effect.
  // The key prop resets the DOM value when filters.search changes (e.g. after Clear).
  const searchRef = useRef<HTMLInputElement>(null);

  const hasPrev = page > 1;
  const hasNext = page < totalPages;
  const hasActiveFilters = !!(
    filters.search ||
    filters.rating ||
    filters.status ||
    filters.organizationId ||
    filters.sort !== "newest"
  );

  // ─── Filter navigation ───────────────────────────────────────────────────

  // Navigate to page 1 with the given filter overrides merged with current state.
  // The search text input value is read from its DOM ref so select/org changes
  // include any in-progress search text the user has typed but not yet submitted.
  function navigate(overrides: Partial<Filters>) {
    const next: Filters = {
      ...filters,
      search: searchRef.current?.value.trim() ?? filters.search,
      ...overrides,
    };
    router.push(buildHref(next, 1));
  }

  function handleFilterSubmit(e: React.FormEvent) {
    e.preventDefault();
    navigate({});
  }

  function handleClearFilters() {
    router.push("/reviews");
    // Text inputs reset automatically via their key prop when filters.search
    // and filters.organizationId change back to "" after navigation.
  }

  // ─── Toast ───────────────────────────────────────────────────────────────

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

  // ─── Delete dialog ───────────────────────────────────────────────────────

  useEffect(() => {
    if (!confirmReview) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isPending) {
        setConfirmReview(null);
        setDialogError(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmReview, isPending]);

  function handleDeleteClick(review: ReviewListItem) {
    setConfirmReview(review);
    setDialogError(null);
  }

  function closeDialog() {
    if (isPending) return;
    setConfirmReview(null);
    setDialogError(null);
  }

  function handleConfirmDelete() {
    if (!confirmReview) return;
    setDialogError(null);
    startTransition(async () => {
      const result = await deleteReview(confirmReview.id);
      if (result.sessionExpired) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = "/api/auth/logout";
        return;
      }
      if (!result.ok) {
        setDialogError(result.message ?? "Failed to delete review.");
        return;
      }
      setConfirmReview(null);
      showToast("success", `Review #${confirmReview.id} has been deleted.`);
      router.refresh();
    });
  }

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-semibold text-gray-900">Reviews</h1>
        <span className="text-sm text-gray-400">{total} total</span>
      </div>

      {/* Filter bar */}
      <form onSubmit={handleFilterSubmit}>
        <div className="flex flex-wrap items-end gap-3">
          {/* Search */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Search</label>
            <input
              key={filters.search}
              ref={searchRef}
              type="text"
              defaultValue={filters.search}
              placeholder="Name, email, org, or review text…"
              maxLength={200}
              className={`w-72 ${INPUT_CLASS}`}
            />
          </div>

          {/* Rating */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Rating</label>
            <select
              value={filters.rating}
              onChange={(e) => navigate({ rating: e.target.value })}
              className={SELECT_CLASS}
            >
              <option value="">All</option>
              {([1, 2, 3, 4, 5] as const).map((n) => (
                <option key={n} value={String(n)}>
                  {"★".repeat(n)} {n}
                </option>
              ))}
            </select>
          </div>

          {/* Status */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Status</label>
            <select
              value={filters.status}
              onChange={(e) => navigate({ status: e.target.value })}
              className={SELECT_CLASS}
            >
              <option value="">All</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          {/* Sort */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">Sort</label>
            <select
              value={filters.sort}
              onChange={(e) => navigate({ sort: e.target.value })}
              className={SELECT_CLASS}
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="rating_asc">Rating ↑</option>
              <option value="rating_desc">Rating ↓</option>
            </select>
          </div>

          {/* Organization */}
          <div className="flex w-56 flex-col gap-1">
            <label className="text-xs font-medium text-gray-500">
              Organization
            </label>
            <OrgSelector
              value={filters.organizationId}
              onSelect={(orgId) => navigate({ organizationId: orgId })}
            />
          </div>

          {/* Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
            >
              Search
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm text-gray-500 transition-colors hover:bg-gray-50"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </form>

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
                    No reviews found.
                  </td>
                </tr>
              ) : (
                items.map((review) => (
                  <tr key={review.id} className="transition-colors hover:bg-gray-50">
                    {/* ID */}
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                      #{review.id}
                    </td>

                    {/* Author */}
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-0.5">
                        {review.user_name && (
                          <span className="whitespace-nowrap text-sm text-gray-900">
                            {review.user_name}
                          </span>
                        )}
                        {review.user_email ? (
                          <span
                            className={
                              review.user_name
                                ? "whitespace-nowrap text-xs text-gray-500"
                                : "whitespace-nowrap text-sm text-gray-700"
                            }
                          >
                            {review.user_email}
                          </span>
                        ) : !review.user_name ? (
                          <span className="text-sm text-gray-400">—</span>
                        ) : null}
                      </div>
                    </td>

                    {/* Organization */}
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700">
                      {review.organization_name ?? (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>

                    {/* Rating */}
                    <td className="whitespace-nowrap px-4 py-3 text-sm">
                      {review.rating != null ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                          ★ {review.rating}
                        </span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>

                    {/* Review text */}
                    <td className="px-4 py-3">
                      {review.comment ? (
                        <p
                          className="line-clamp-2 max-w-xs text-sm text-gray-700"
                          title={review.comment}
                        >
                          {review.comment}
                        </p>
                      ) : (
                        <span className="text-sm text-gray-400">—</span>
                      )}
                    </td>

                    {/* Status */}
                    <td className="whitespace-nowrap px-4 py-3 text-sm">
                      {review.status ? (
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${statusBadgeClass(review.status)}`}
                        >
                          {review.status}
                        </span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>

                    {/* Created */}
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">
                      {formatDate(review.created_at)}
                    </td>

                    {/* Images */}
                    <td className="px-4 py-3">
                      {review.images.length === 0 ? (
                        <span className="text-sm text-gray-400">—</span>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          {review.images
                            .slice(0, MAX_PREVIEW_IMAGES)
                            .map((url, i) => (
                              <a
                                key={i}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="shrink-0 overflow-hidden rounded border border-gray-200 transition-opacity hover:opacity-75"
                                aria-label={`View image ${i + 1}`}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={url}
                                  alt=""
                                  className="h-10 w-10 object-cover"
                                />
                              </a>
                            ))}
                          {review.images.length > MAX_PREVIEW_IMAGES && (
                            <span className="text-xs text-gray-500">
                              +{review.images.length - MAX_PREVIEW_IMAGES}
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="whitespace-nowrap px-4 py-3">
                      <button
                        onClick={() => handleDeleteClick(review)}
                        disabled={isPending}
                        className="text-xs font-medium text-red-600 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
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
              href={buildHref(filters, page - 1)}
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
              href={buildHref(filters, page + 1)}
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

      {/* Delete confirmation dialog */}
      {confirmReview && (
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
              Delete review
            </h2>

            <div className="mt-4 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
              <p className="font-medium">This action cannot be undone.</p>
              <p className="mt-1">
                Review #{confirmReview.id} will be permanently deleted.
              </p>
            </div>

            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
              <dt className="text-gray-500">Author</dt>
              <dd className="text-gray-900">
                {confirmReview.user_name ?? confirmReview.user_email ?? "—"}
                {confirmReview.user_name && confirmReview.user_email && (
                  <span className="ml-1 text-gray-500">
                    ({confirmReview.user_email})
                  </span>
                )}
              </dd>
              {confirmReview.organization_name && (
                <>
                  <dt className="text-gray-500">Organization</dt>
                  <dd className="text-gray-900">
                    {confirmReview.organization_name}
                  </dd>
                </>
              )}
              {confirmReview.comment && (
                <>
                  <dt className="text-gray-500">Text</dt>
                  <dd className="line-clamp-2 text-gray-700">
                    {confirmReview.comment}
                  </dd>
                </>
              )}
            </dl>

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
                onClick={handleConfirmDelete}
                disabled={isPending}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPending ? "Deleting…" : "Delete permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
