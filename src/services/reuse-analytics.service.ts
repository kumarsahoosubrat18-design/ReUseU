import { requireSupabaseClient } from "../lib/supabase";
import type { Database } from "../types/database.types";

type ScoreRow = Database["public"]["Views"]["reuse_student_scores"]["Row"];
type ActivityRow = Database["public"]["Views"]["reuse_activity_history"]["Row"];
type SavingsRow = Database["public"]["Views"]["reuse_savings_history"]["Row"];

export type SavingsTotal = {
  currency: string;
  amountMinor: number;
  transactionCount: number;
};

export type MyReuseDashboard = {
  score: ScoreRow | null;
  history: ActivityRow[];
  savings: SavingsRow[];
  savingsTotals: SavingsTotal[];
  leaderboard: ScoreRow[];
};

export async function getMyReuseDashboard(): Promise<MyReuseDashboard> {
  const client = requireSupabaseClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Sign in to view your ReUse Score.");

  const [scoreResult, historyResult, savingsResult, leaderboardResult] = await Promise.all([
    client.from("reuse_student_scores").select("*").eq("profile_id", user.id).maybeSingle(),
    client.from("reuse_activity_history").select("*").order("created_at", { ascending: false }).limit(50),
    client.from("reuse_savings_history").select("*").order("created_at", { ascending: false }),
    client.from("reuse_student_scores").select("*").order("campus_rank", { ascending: true }).limit(10),
  ]);
  if (scoreResult.error) throw scoreResult.error;
  if (historyResult.error) throw historyResult.error;
  if (savingsResult.error) throw savingsResult.error;
  if (leaderboardResult.error) throw leaderboardResult.error;

  const totalsByCurrency = new Map<string, SavingsTotal>();
  for (const saving of savingsResult.data) {
    if (saving.currency === null || saving.estimated_savings_minor === null) continue;
    const total = totalsByCurrency.get(saving.currency) ?? {
      currency: saving.currency,
      amountMinor: 0,
      transactionCount: 0,
    };
    total.amountMinor += saving.estimated_savings_minor;
    total.transactionCount += 1;
    totalsByCurrency.set(saving.currency, total);
  }

  return {
    score: scoreResult.data,
    history: historyResult.data,
    savings: savingsResult.data,
    savingsTotals: [...totalsByCurrency.values()].sort((a, b) => a.currency.localeCompare(b.currency)),
    leaderboard: leaderboardResult.data,
  };
}
