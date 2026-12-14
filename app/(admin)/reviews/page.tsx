import { redirect } from "next/navigation";
import { apiFetch } from "@/lib/api";
import type { ReviewListResponse } from "@/types/api";
import ReviewsClient from "@/components/ReviewsClient";

const PAGE_SIZE = 50;

const VALID_STATUSES = new Set(["active", "pending", "rejected"]);
const VALID_SORTS = new Set(["newest", "oldest", "rating_asc", "rating_desc"]);

interface PageProps {
  searchParams: Promise<{
    page?: string;
    search?: string;
    rating?: string;
    status?: string;
    sort?: string;
    organization_id?: string;
  }>;
}

export default async function ReviewsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const search = (params.search ?? "").trim().slice(0, 200);
  const rating = /^[1-5]$/.test(params.rating ?? "") ? params.rating! : "";
  const filterStatus = VALID_STATUSES.has(params.status ?? "") ? params.status! : "";
  const sort = VALID_SORTS.has(params.sort ?? "") ? params.sort! : "newest";
  const organizationId = /^\d+$/.test(params.organization_id ?? "")
    ? params.organization_id!
    : "";

  const query = new URLSearchParams();
  query.set("limit", String(PAGE_SIZE));
  query.set("offset", String(offset));
  if (search) query.set("search", search);
  if (rating) query.set("rating", rating);
  if (filterStatus) query.set("status", filterStatus);
  // "newest" is the backend default — omit it to keep the query string minimal
  if (sort !== "newest") query.set("sort", sort);
  if (organizationId) query.set("organization_id", organizationId);

  const { data, status: httpStatus } = await apiFetch<ReviewListResponse>(
    `/admin/reviews?${query.toString()}`
  );

  if (httpStatus === 401 || httpStatus === 403) {
    redirect("/api/auth/logout");
  }

  if (!data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <p className="font-medium text-red-700">Failed to load reviews</p>
        <p className="mt-1 text-sm text-red-600">
          The server returned an error. Please try again later.
        </p>
      </div>
    );
  }

  const { items, total } = data;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <ReviewsClient
      items={items}
      total={total}
      page={page}
      totalPages={totalPages}
      filters={{
        search,
        rating,
        status: filterStatus,
        sort,
        organizationId,
      }}
    />
  );
}
