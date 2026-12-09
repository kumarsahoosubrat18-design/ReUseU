import { requireSupabaseClient } from "../lib/supabase";
import type { Database } from "../types/database.types";

type ScoreRow = Database["public"]["Views"]["reuse_student_scores"]["Row"];
type ActivityRow = Database["public"]["Views"]["reuse_activity_history"]["Row"];
type SavingsRow = Database["public"]["Views"]["reuse_savings_history"]["Row"];
type CampusSummary = Database["public"]["Views"]["reuse_campus_summary"]["Row"];
type CategorySummary = Database["public"]["Views"]["reuse_category_summary"]["Row"];
type SemesterSummary = Database["public"]["Views"]["reuse_semester_summary"]["Row"];
type CampusSavingsSummary = Database["public"]["Views"]["reuse_campus_savings_summary"]["Row"];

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

export type CampusSustainabilityDashboard = {
  summary: CampusSummary | null;
  categories: CategorySummary[];
  semesters: SemesterSummary[];
  savings: CampusSavingsSummary[];
  leaderboard: ScoreRow[];
};

export async function getCampusSustainabilityDashboard(): Promise<CampusSustainabilityDashboard> {
  const client = requireSupabaseClient();
  const [summaryResult, categoryResult, semesterResult, savingsResult, leaderboardResult] = await Promise.all([
    client.from("reuse_campus_summary").select("*").maybeSingle(),
    client.from("reuse_category_summary").select("*").order("items_reused", { ascending: false }),
    client.from("reuse_semester_summary").select("*").order("calendar_year", { ascending: false }),
    client.from("reuse_campus_savings_summary").select("*").order("currency", { ascending: true }),
    client.from("reuse_student_scores").select("*").order("campus_rank", { ascending: true }).limit(10),
  ]);
  if (summaryResult.error) throw summaryResult.error;
  if (categoryResult.error) throw categoryResult.error;
  if (semesterResult.error) throw semesterResult.error;
  if (savingsResult.error) throw savingsResult.error;
  if (leaderboardResult.error) throw leaderboardResult.error;

  return {
    summary: summaryResult.data,
    categories: categoryResult.data,
    semesters: semesterResult.data,
    savings: savingsResult.data,
    leaderboard: leaderboardResult.data,
  };
}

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
