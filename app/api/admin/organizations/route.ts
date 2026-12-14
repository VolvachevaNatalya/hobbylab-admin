import { NextResponse } from "next/server";
import { getToken, buildAuthHeaders, getApiBase } from "@/lib/server-fetch";

export type OrgSlim = { id: number; name: string };

const PAGE = 100;

type BackendPage = { items: { id: number; name: string | null }[]; total: number };

async function fetchPage(
  base: string,
  headers: Record<string, string>,
  offset: number
): Promise<BackendPage> {
  const res = await fetch(
    `${base}/admin/organizations?limit=${PAGE}&offset=${offset}`,
    { headers, cache: "no-store" }
  );
  if (!res.ok) throw new Error(String(res.status));
  return res.json() as Promise<BackendPage>;
}

function slim(items: { id: number; name: string | null }[]): OrgSlim[] {
  return items.map((o) => ({ id: o.id, name: o.name ?? "" }));
}

export async function GET(): Promise<NextResponse> {
  let base: string;
  try {
    base = getApiBase();
  } catch {
    return NextResponse.json(null, { status: 500 });
  }

  const token = await getToken();
  const headers = buildAuthHeaders(token);

  try {
    const first = await fetchPage(base, headers, 0);

    if (first.total <= PAGE) {
      return NextResponse.json(slim(first.items));
    }

    const extraPages = Math.ceil((first.total - PAGE) / PAGE);
    const rest = await Promise.all(
      Array.from({ length: extraPages }, (_, i) =>
        fetchPage(base, headers, (i + 1) * PAGE)
      )
    );
    return NextResponse.json(
      slim([...first.items, ...rest.flatMap((p) => p.items)])
    );
  } catch {
    return NextResponse.json(null, { status: 502 });
  }
}
