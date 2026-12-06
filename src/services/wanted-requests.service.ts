import { requireSupabaseClient } from "../lib/supabase";
import type { Database } from "../types/database.types";
import type { WantedRequest } from "../types/app";
import { matchingSearchQuery } from "./matching-text";

type WantedRow = Database["public"]["Tables"]["wanted_requests"]["Row"];
type WantedQueryRow = Omit<WantedRow, "search_document">;
type WantedInput = Pick<
  WantedRow,
  | "category_id"
  | "title"
  | "details"
  | "mode"
  | "preferred_condition"
  | "preferred_modes"
  | "max_budget_minor"
  | "currency"
  | "required_date"
  | "notes"
>;

const WANTED_COLUMNS = "id, requester_id, category_id, title, details, mode, status, expires_at, preferred_condition, preferred_modes, max_budget_minor, currency, required_date, notes, created_at, updated_at";

async function hydrateWantedRows(rows: WantedQueryRow[]): Promise<WantedRequest[]> {
  if (rows.length === 0) return [];
  const client = requireSupabaseClient();
  const categoryIds = [...new Set(rows.map((row) => row.category_id))];
  const requesterIds = [...new Set(rows.map((row) => row.requester_id))];
  const [categoriesResult, requestersResult] = await Promise.all([
    client.from("categories").select("id, name").in("id", categoryIds),
    client.from("student_public_profiles").select("id, full_name").in("id", requesterIds),
  ]);
  if (categoriesResult.error) throw categoriesResult.error;
  if (requestersResult.error) throw requestersResult.error;

  const categories = new Map(categoriesResult.data.map((category) => [category.id, category.name]));
  const requesters = new Map(requestersResult.data.map((profile) => [profile.id, profile.full_name]));
  return rows.map((row) => ({
    id: row.id,
    requesterId: row.requester_id,
    requesterName: requesters.get(row.requester_id) ?? "Verified student",
    categoryId: row.category_id,
    title: row.title,
    category: categories.get(row.category_id) ?? "Other",
    details: row.details,
    mode: row.mode,
    preferredCondition: row.preferred_condition,
    preferredModes: row.preferred_modes.length
      ? row.preferred_modes
      : row.mode === "any" ? [] : [row.mode],
    maxBudget: row.max_budget_minor === null ? undefined : row.max_budget_minor / 100,
    currency: row.currency ?? undefined,
    requiredDate: row.required_date ?? undefined,
    notes: row.notes ?? undefined,
    status: row.status,
    createdAt: row.created_at,
  }));
}

async function getCurrentUserId(): Promise<string> {
  const { data: { user }, error } = await requireSupabaseClient().auth.getUser();
  if (error) throw error;
  if (!user) throw new Error("Sign in with a verified student account to manage wanted requests.");
  return user.id;
}

export async function getWantedRequests(): Promise<WantedRequest[]> {
  const client = requireSupabaseClient();
  const userId = await getCurrentUserId();
  const { data, error } = await client.from("wanted_requests")
    .select(WANTED_COLUMNS)
    .or(`status.eq.open,requester_id.eq.${userId}`)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  const rows = data.filter((row) =>
    (row.status !== "open" && row.requester_id !== userId)
      ? false
      : row.expires_at === null || row.expires_at >= new Date().toISOString().slice(0, 10),
  );
  return hydrateWantedRows(rows);
}

export async function getMyWantedRequestCount(): Promise<number> {
  const requesterId = await getCurrentUserId();
  const { count, error } = await requireSupabaseClient()
    .from("wanted_requests")
    .select("id", { count: "exact", head: true })
    .eq("requester_id", requesterId);
  if (error) throw error;
  return count ?? 0;
}

export async function getWantedRequest(wantedRequestId: string): Promise<WantedRequest | null> {
  const { data, error } = await requireSupabaseClient()
    .from("wanted_requests")
    .select(WANTED_COLUMNS)
    .eq("id", wantedRequestId)
    .maybeSingle();
  if (error) throw error;
  if (!data || (data.expires_at !== null && data.expires_at < new Date().toISOString().slice(0, 10))) return null;
  const [wanted] = await hydrateWantedRows([data]);
  return wanted ?? null;
}

export async function getWantedRequestsForListing(
  categoryId: string,
  searchText: string,
): Promise<WantedRequest[]> {
  const client = requireSupabaseClient();
  const categoryQuery = client.from("wanted_requests")
    .select(WANTED_COLUMNS)
    .eq("status", "open")
    .eq("category_id", categoryId)
    .order("created_at", { ascending: false })
    .limit(50);
  const normalizedSearch = matchingSearchQuery(searchText);
  const queries = [categoryQuery];
  if (normalizedSearch) {
    queries.push(client.from("wanted_requests")
      .select(WANTED_COLUMNS)
      .eq("status", "open")
      .textSearch("search_document", normalizedSearch, { type: "websearch", config: "simple" })
      .order("created_at", { ascending: false })
      .limit(50));
  }
  const results = await Promise.all(queries);
  const rows = new Map<string, WantedQueryRow>();
  for (const result of results) {
    if (result.error) throw result.error;
    for (const row of result.data) {
      if (row.expires_at === null || row.expires_at >= new Date().toISOString().slice(0, 10)) {
        rows.set(row.id, row);
      }
    }
  }
  return hydrateWantedRows([...rows.values()]);
}

export async function createWantedRequest(input: WantedInput): Promise<string> {
  const requesterId = await getCurrentUserId();
  const { data, error } = await requireSupabaseClient()
    .from("wanted_requests")
    .insert({ ...input, requester_id: requesterId, mode: input.preferred_modes.length === 1 ? input.preferred_modes[0] : "any" })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

export async function updateWantedRequest(wantedRequestId: string, input: WantedInput): Promise<void> {
  const { error } = await requireSupabaseClient()
    .from("wanted_requests")
    .update({
      ...input,
      mode: input.preferred_modes.length === 1 ? input.preferred_modes[0] : "any",
    })
    .eq("id", wantedRequestId)
    .select("id")
    .single();
  if (error) throw error;
}

export async function closeWantedRequest(wantedRequestId: string): Promise<void> {
  const { error } = await requireSupabaseClient()
    .from("wanted_requests")
    .update({ status: "closed" })
    .eq("id", wantedRequestId)
    .select("id")
    .single();
  if (error) throw error;
}

export async function deleteWantedRequest(wantedRequestId: string): Promise<void> {
  const { error } = await requireSupabaseClient()
    .from("wanted_requests")
    .delete()
    .eq("id", wantedRequestId)
    .select("id")
    .single();
  if (error) throw error;
}
