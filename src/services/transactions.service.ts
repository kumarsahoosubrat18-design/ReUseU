import { requireSupabaseClient } from "../lib/supabase";
import { getListingsByIds } from "./listings.service";
import type { Database } from "../types/database.types";
import type { Listing } from "../types/app";

type TransactionRow = Database["public"]["Tables"]["transaction_requests"]["Row"];

export type StudentTransactionRequest = {
  id: string;
  listingId: string;
  listing: Listing | null;
  method: TransactionRow["method"];
  status: TransactionRow["status"];
  direction: "Sent" | "Received";
  counterpartyId: string;
  counterpartyName: string;
  message: string | null;
  exchangeOffer: string | null;
  createdAt: string;
  expiresAt: string;
  currentParticipantCompleted: boolean;
  otherParticipantCompleted: boolean;
  reviewSubmitted: boolean;
};

export async function getMyTransactionRequests(): Promise<StudentTransactionRequest[]> {
  const client = requireSupabaseClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Sign in to load transaction requests.");
  const { error: expiryError } = await client.rpc("expire_my_transaction_requests");
  if (expiryError) throw expiryError;

  const [outgoingResult, ownedListingsResult] = await Promise.all([
    client.from("transaction_requests").select("*").eq("requester_id", user.id),
    client.from("listings").select("id").eq("owner_id", user.id),
  ]);
  if (outgoingResult.error) throw outgoingResult.error;
  if (ownedListingsResult.error) throw ownedListingsResult.error;

  const ownedListingIds = ownedListingsResult.data.map((listing) => listing.id);
  let incoming: TransactionRow[] = [];
  if (ownedListingIds.length > 0) {
    const { data, error } = await client.from("transaction_requests")
      .select("*")
      .in("listing_id", ownedListingIds)
      .neq("requester_id", user.id);
    if (error) throw error;
    incoming = data;
  }

  const rows = [
    ...outgoingResult.data.map((row) => ({ ...row, direction: "Sent" as const })),
    ...incoming.map((row) => ({ ...row, direction: "Received" as const })),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const listingIds = [...new Set(rows.map((row) => row.listing_id))];
  const listingRows = await getListingsByIds(listingIds);
  const listingById = new Map(listingRows.map((listing) => [listing.id, listing]));
  const reviewsResult = rows.length
    ? await client.from("reviews")
      .select("transaction_request_id")
      .eq("reviewer_id", user.id)
      .in("transaction_request_id", rows.map((row) => row.id))
    : { data: [], error: null };
  if (reviewsResult.error) throw reviewsResult.error;
  const reviewedRequestIds = new Set(reviewsResult.data.map((review) => review.transaction_request_id));
  const profileIds = [...new Set([
    ...rows.map((row) => row.requester_id),
    ...listingRows.flatMap((listing) => listing.sellerId ? [listing.sellerId] : []),
  ])];
  const profilesResult = profileIds.length
    ? await client.from("student_public_profiles").select("id, full_name").in("id", profileIds)
    : { data: [], error: null };
  if (profilesResult.error) throw profilesResult.error;
  const profiles = profilesResult.data;
  const profileNames = new Map(profiles.map((profile) => [profile.id, profile.full_name]));

  return rows.map((row) => {
    const listing = listingById.get(row.listing_id) ?? null;
    const counterpartyId = row.direction === "Sent" ? listing?.sellerId ?? "" : row.requester_id;
    return {
      id: row.id,
      listingId: row.listing_id,
      listing,
      method: row.method,
      status: row.status,
      direction: row.direction,
      counterpartyId,
      counterpartyName: profileNames.get(counterpartyId) ?? "Verified student",
      message: row.message,
      exchangeOffer: row.exchange_offer,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      currentParticipantCompleted: row.direction === "Sent"
        ? row.requester_completed_at !== null
        : row.owner_completed_at !== null,
      otherParticipantCompleted: row.direction === "Sent"
        ? row.owner_completed_at !== null
        : row.requester_completed_at !== null,
      reviewSubmitted: reviewedRequestIds.has(row.id),
    };
  });
}

export async function createTransactionRequest(input: {
  listingId: string;
  message?: string;
  exchangeOffer?: string;
}): Promise<string> {
  const client = requireSupabaseClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Sign in with a verified student account before requesting an item.");

  const { data, error } = await client
    .from("transaction_requests")
    .insert({
      listing_id: input.listingId,
      requester_id: user.id,
      message: input.message?.trim() || null,
      exchange_offer: input.exchangeOffer?.trim() || null,
    })
    .select("id")
    .single();
  if (error?.code === "23505") {
    throw new Error("You already have an open request for this listing.");
  }
  if (error) throw error;
  return data.id;
}

export async function respondToTransactionRequest(
  requestId: string,
  decision: "accepted" | "rejected",
): Promise<void> {
  const { error } = await requireSupabaseClient().rpc("respond_to_transaction_request", {
    p_request_id: requestId,
    p_decision: decision,
  });
  if (error) throw error;
}

export async function submitTransactionReview(input: {
  requestId: string;
  revieweeId: string;
  rating: number;
  comment?: string;
}): Promise<void> {
  const client = requireSupabaseClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Sign in to leave a review.");
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    throw new Error("Choose a rating from 1 to 5.");
  }

  const { error } = await client.from("reviews").insert({
    transaction_request_id: input.requestId,
    reviewer_id: user.id,
    reviewee_id: input.revieweeId,
    rating: input.rating,
    comment: input.comment?.trim() || null,
  });
  if (error?.code === "23505") throw new Error("You have already reviewed this completed transaction.");
  if (error) throw error;
}

export async function cancelTransactionRequest(requestId: string): Promise<void> {
  const { error } = await requireSupabaseClient().rpc("cancel_transaction_request", {
    p_request_id: requestId,
  });
  if (error) throw error;
}

export async function confirmTransactionHandoff(requestId: string): Promise<void> {
  const { error } = await requireSupabaseClient().rpc("complete_transaction_request", {
    p_request_id: requestId,
  });
  if (error) throw error;
}
