import { requireSupabaseClient } from "../lib/supabase";

export async function reviewReport(
  reportId: string,
  status: "in_review" | "actioned" | "dismissed",
  reason: string,
): Promise<void> {
  const { error } = await requireSupabaseClient().rpc("review_report", {
    p_report_id: reportId,
    p_status: status,
    p_reason: reason.trim(),
  });
  if (error) throw error;
}

export async function moderateListing(
  listingId: string,
  action: "listing_removed" | "listing_restored",
  reason: string,
): Promise<void> {
  const { error } = await requireSupabaseClient().rpc("moderate_listing", {
    p_listing_id: listingId,
    p_action: action,
    p_reason: reason.trim(),
  });
  if (error) throw error;
}

export async function announceCampaign(title: string, message: string): Promise<number> {
  const { data, error } = await requireSupabaseClient().rpc("announce_campaign", {
    p_title: title.trim(),
    p_message: message.trim(),
  });
  if (error) throw error;
  return data;
}
