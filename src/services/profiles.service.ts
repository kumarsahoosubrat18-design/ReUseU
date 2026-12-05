import { requireSupabaseClient } from "../lib/supabase";

export type EditableStudentProfile = {
  full_name: string;
  display_name: string;
  department: string | null;
  program: string | null;
  academic_year: string | null;
  campus_info: string | null;
  biography: string | null;
};

export type StudentProfileActivity = {
  listingCount: number;
  listings: Array<{ id: string; title: string; status: string }>;
  completedTransactions: number;
  reuseScore: number;
  averageRating: number | null;
  reviewCount: number;
  reviews: Array<{ id: string; rating: number; comment: string | null; created_at: string }>;
};

export async function getPublicStudentProfile(profileId: string) {
  const { data, error } = await requireSupabaseClient()
    .from("student_public_profiles")
    .select("*")
    .eq("id", profileId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getMyProfile() {
  const client = requireSupabaseClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Sign in to load your profile.");

  const { data, error } = await client
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  if (error) throw error;
  return data;
}

export async function updateMyProfile(profile: EditableStudentProfile): Promise<void> {
  const client = requireSupabaseClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Sign in to update your profile.");

  const fullName = profile.full_name.trim();
  if (fullName.length < 1 || fullName.length > 80) {
    throw new Error("Full name must be between 1 and 80 characters.");
  }

  const { error } = await client
    .from("profiles")
    .update({
      ...profile,
      full_name: fullName,
      display_name: fullName.slice(0, 60),
      department: profile.department?.trim() || null,
      program: profile.program?.trim() || null,
      academic_year: profile.academic_year?.trim() || null,
      campus_info: profile.campus_info?.trim() || null,
      biography: profile.biography?.trim() || null,
    })
    .eq("id", user.id);
  if (error) throw error;
}

export async function getMyProfileActivity(): Promise<StudentProfileActivity> {
  const client = requireSupabaseClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Sign in to load profile activity.");

  const [listingCount, listings, profile, reviews] = await Promise.all([
    client.from("listings").select("id", { count: "exact", head: true }).eq("owner_id", user.id),
    client.from("listings")
      .select("id, title, status, created_at")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10),
    client.from("student_public_profiles")
      .select("completed_transactions, reuse_score, average_rating, review_count")
      .eq("id", user.id)
      .single(),
    client.from("reviews")
      .select("id, rating, comment, created_at")
      .eq("reviewee_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);
  if (listingCount.error) throw listingCount.error;
  if (listings.error) throw listings.error;
  if (profile.error) throw profile.error;
  if (reviews.error) throw reviews.error;

  return {
    listingCount: listingCount.count ?? 0,
    listings: listings.data.map(({ id, title, status }) => ({ id, title, status })),
    completedTransactions: profile.data.completed_transactions,
    reuseScore: profile.data.reuse_score,
    averageRating: profile.data.average_rating,
    reviewCount: profile.data.review_count,
    reviews: reviews.data,
  };
}
