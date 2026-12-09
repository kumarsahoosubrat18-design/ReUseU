import { requireSupabaseClient } from "../lib/supabase";
import type { Database } from "../types/database.types";

type Campaign = Database["public"]["Tables"]["semester_campaigns"]["Row"];

export type SemesterCampaignInput = Pick<
  Campaign,
  "title" | "description" | "location" | "starts_at" | "ends_at" | "status"
>;

export type SemesterCampaignDashboard = {
  campaign: Campaign;
  summary: Database["public"]["Views"]["semester_campaign_summary"]["Row"] | null;
  items: Database["public"]["Views"]["semester_campaign_items"]["Row"][];
  leaderboard: Database["public"]["Views"]["semester_campaign_leaderboard"]["Row"][];
};

export async function getVisibleSemesterCampaigns(): Promise<Campaign[]> {
  const { data, error } = await requireSupabaseClient()
    .from("semester_campaigns")
    .select("*")
    .in("status", ["active", "completed"])
    .order("starts_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function getAdminSemesterCampaigns(): Promise<Campaign[]> {
  const { data, error } = await requireSupabaseClient()
    .from("semester_campaigns")
    .select("*")
    .order("starts_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function createSemesterCampaign(input: SemesterCampaignInput): Promise<void> {
  const client = requireSupabaseClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Sign in as an administrator to create a campaign.");

  const { error } = await client.from("semester_campaigns").insert({
    ...input,
    created_by: user.id,
  });
  if (error) throw error;
}

export async function updateSemesterCampaign(
  campaignId: string,
  input: SemesterCampaignInput,
): Promise<void> {
  const { error } = await requireSupabaseClient()
    .from("semester_campaigns")
    .update(input)
    .eq("id", campaignId)
    .select("id")
    .single();
  if (error) throw error;
}

export async function getSemesterCampaignDashboard(campaignId: string): Promise<SemesterCampaignDashboard> {
  const client = requireSupabaseClient();
  const [campaignResult, summaryResult, itemsResult, leaderboardResult] = await Promise.all([
    client.from("semester_campaigns").select("*").eq("id", campaignId).maybeSingle(),
    client.from("semester_campaign_summary").select("*").eq("campaign_id", campaignId).maybeSingle(),
    client.from("semester_campaign_items").select("*").eq("campaign_id", campaignId)
      .order("completed_at", { ascending: false }).limit(24),
    client.from("semester_campaign_leaderboard").select("*").eq("campaign_id", campaignId)
      .order("campaign_rank", { ascending: true }).limit(10),
  ]);
  if (campaignResult.error) throw campaignResult.error;
  if (summaryResult.error) throw summaryResult.error;
  if (itemsResult.error) throw itemsResult.error;
  if (leaderboardResult.error) throw leaderboardResult.error;
  if (!campaignResult.data) throw new Error("This campaign is unavailable.");

  return {
    campaign: campaignResult.data,
    summary: summaryResult.data,
    items: itemsResult.data,
    leaderboard: leaderboardResult.data,
  };
}
