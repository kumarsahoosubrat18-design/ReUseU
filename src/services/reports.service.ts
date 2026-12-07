import { requireSupabaseClient } from "../lib/supabase";

export async function submitReport(input: {
  listingId?: string;
  reportedProfileId?: string;
  reviewId?: string;
  reason:
    | "unsafe_item"
    | "misleading_listing"
    | "harassment"
    | "spam"
    | "other"
    | "suspicious_listing"
    | "misleading_description"
    | "inappropriate_content"
    | "fraudulent_behavior"
    | "abusive_review";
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
      review_id: input.reviewId ?? null,
      reason: input.reason,
      details: input.details?.trim() || null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

export async function getOpenReports() {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from("reports")
    .select("id, reporter_id, listing_id, reported_profile_id, review_id, reason, details, status, created_at")
    .in("status", ["open", "in_review"])
    .order("created_at", { ascending: true });
  if (error) throw error;
  const listingIds = [...new Set(data.flatMap((report) => report.listing_id ? [report.listing_id] : []))];
  const reviewIds = [...new Set(data.flatMap((report) => report.review_id ? [report.review_id] : []))];
  const [listingsResult, reviewsResult] = await Promise.all([
    listingIds.length
      ? client.from("listings").select("id, title").in("id", listingIds)
      : Promise.resolve({ data: [], error: null }),
    reviewIds.length
      ? client.from("reviews").select("id, reviewer_id, rating, comment").in("id", reviewIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (listingsResult.error) throw listingsResult.error;
  if (reviewsResult.error) throw reviewsResult.error;
  const profileIds = [...new Set([
    ...data.flatMap((report) => report.reported_profile_id ? [report.reported_profile_id] : []),
    ...reviewsResult.data.map((review) => review.reviewer_id),
  ])];
  const profilesResult = profileIds.length
    ? await client.from("student_public_profiles").select("id, full_name").in("id", profileIds)
    : { data: [], error: null };
  if (profilesResult.error) throw profilesResult.error;
  const listingTitles = new Map(listingsResult.data.map((listing) => [listing.id, listing.title]));
  const profileNames = new Map(profilesResult.data.map((profile) => [profile.id, profile.full_name]));
  const reviewDetails = new Map(reviewsResult.data.map((review) => [review.id, {
    author: profileNames.get(review.reviewer_id) ?? "Verified student",
    rating: review.rating,
    comment: review.comment,
  }]));
  return data.map((report) => ({
    ...report,
    targetTitle: report.listing_id
      ? listingTitles.get(report.listing_id) ?? "Unavailable listing"
      : report.review_id
        ? `Review by ${reviewDetails.get(report.review_id)?.author ?? "Verified student"}`
        : null,
    targetName: report.reported_profile_id ? profileNames.get(report.reported_profile_id) ?? "Unavailable profile" : null,
    targetReview: report.review_id ? reviewDetails.get(report.review_id) ?? null : null,
  }));
}
