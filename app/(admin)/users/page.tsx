import { redirect } from "next/navigation";
import { apiFetch } from "@/lib/api";
import type { AdminUser, UserListResponse } from "@/types/api";
import UsersClient from "@/components/UsersClient";

const PAGE_SIZE = 50;

interface PageProps {
  searchParams: Promise<{ page?: string }>;
}

export default async function UsersPage({ searchParams }: PageProps) {
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const [usersResult, meResult] = await Promise.all([
    apiFetch<UserListResponse>(`/admin/users?limit=${PAGE_SIZE}&offset=${offset}`),
    apiFetch<AdminUser>("/admin/me"),
  ]);

  if (
    usersResult.status === 401 ||
    usersResult.status === 403 ||
    meResult.status === 401 ||
    meResult.status === 403
  ) {
    redirect("/api/auth/logout");
  }

  if (!usersResult.data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <p className="font-medium text-red-700">Failed to load users</p>
        <p className="mt-1 text-sm text-red-600">
          The server returned an error. Please try again later.
        </p>
      </div>
    );
  }

  const { items, total } = usersResult.data;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <UsersClient
      items={items}
      total={total}
      page={page}
      totalPages={totalPages}
      currentAdminId={meResult.data?.id ?? null}
    />
  );
}
