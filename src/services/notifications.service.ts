import { requireSupabaseClient } from "../lib/supabase";

export async function getMyNotifications() {
  const { data, error } = await requireSupabaseClient()
    .from("notifications")
    .select("id, event_type, listing_id, transaction_request_id, payload, created_at, read_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const { error } = await requireSupabaseClient()
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId)
    .select("id")
    .single();
  if (error) throw error;
}
