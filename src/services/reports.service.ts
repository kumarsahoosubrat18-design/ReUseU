import { requireSupabaseClient } from "../lib/supabase";

export async function submitReport(input: {
  listingId?: string;
  reportedProfileId?: string;
  reason: "unsafe_item" | "misleading_listing" | "harassment" | "spam" | "other";
  details?: string;
}): Promise<string> {
  const client = requireSupabaseClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Sign in with a verified student account to submit a report.");

  const { data, error } = await client
    .from("reports")
    .insert({
      reporter_id: user.id,
      listing_id: input.listingId ?? null,
      reported_profile_id: input.reportedProfileId ?? null,
      reason: input.reason,
      details: input.details?.trim() || null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

export async function getOpenReports() {
  const { data, error } = await requireSupabaseClient()
    .from("reports")
    .select("id, reporter_id, listing_id, reported_profile_id, reason, details, status, created_at")
    .in("status", ["open", "in_review"])
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data;
}
