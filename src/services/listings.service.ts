import { createListingImageUrl } from "./listing-images.service";
import { requireSupabaseClient } from "../lib/supabase";
import type { Database } from "../types/database.types";
import type { ExchangeMode, Listing, ListingMatchCandidate } from "../types/app";

type ListingRow = Database["public"]["Tables"]["listings"]["Row"];
type ListingMatchCandidateRow = Pick<
  ListingRow,
  | "id"
  | "owner_id"
  | "category_id"
  | "title"
  | "description"
  | "mode"
  | "condition"
  | "status"
  | "asking_price_minor"
  | "currency"
  | "additional_details"
  | "created_at"
>;
type ListingQueryRow = Pick<
  ListingRow,
  | "id"
  | "owner_id"
  | "category_id"
  | "title"
  | "description"
  | "mode"
  | "condition"
  | "status"
  | "asking_price_minor"
  | "currency"
  | "original_price_minor"
  | "estimated_weight_kg"
  | "campaign_id"
  | "lending_terms"
  | "lending_duration"
  | "exchange_terms"
  | "meeting_location"
  | "availability_notes"
  | "additional_details"
  | "created_at"
>;

const LISTING_COLUMNS = "id, owner_id, category_id, title, description, mode, condition, status, asking_price_minor, currency, original_price_minor, estimated_weight_kg, campaign_id, lending_terms, lending_duration, exchange_terms, meeting_location, availability_notes, additional_details, created_at";
const MATCH_CANDIDATE_COLUMNS = "id, owner_id, category_id, title, description, mode, condition, status, asking_price_minor, currency, additional_details, created_at";

export type ListingCategory = Pick<
  Database["public"]["Tables"]["categories"]["Row"],
  "id" | "name" | "slug" | "sort_order"
>;

export type ListingSearchFilters = {
  query?: string;
  categoryId?: string;
  mode?: ListingRow["mode"];
  condition?: ListingRow["condition"];
  sort?: "recent" | "price";
  page?: number;
  pageSize?: number;
};

export type ListingInput = {
  category_id: string;
  title: string;
  description: string;
  mode: ListingRow["mode"];
  condition: ListingRow["condition"];
  asking_price_minor: number | null;
  currency: string | null;
  original_price_minor: number | null;
  estimated_weight_kg: number | null;
  campaign_id?: string | null;
  lending_terms: string | null;
  lending_duration: string | null;
  exchange_terms: string | null;
  meeting_location: string;
  availability_notes: string | null;
  additional_details: string | null;
};

type PublicSeller = {
  full_name: string;
  average_rating: number | null;
  review_count: number;
};

const modeLabels: Record<ListingRow["mode"], ExchangeMode> = {
  sale: "Sale",
  donation: "Free",
  lending: "Lend",
  exchange: "Exchange",
};

const conditionLabels: Record<ListingRow["condition"], string> = {
  new: "New",
  very_good: "Very good",
  good: "Good",
  fair: "Fair",
};

const statusLabels: Record<ListingRow["status"], string> = {
  draft: "Draft",
  active: "Available",
  reserved: "Reserved",
  paused: "Paused",
  completed: "Completed",
  archived: "Archived",
  closed: "Closed",
  removed: "Removed",
};

async function getCurrentUserId(): Promise<string> {
  const { data: { user }, error } = await requireSupabaseClient().auth.getUser();
  if (error) throw error;
  if (!user) throw new Error("Sign in with a verified student account to continue.");
  return user.id;
}

export async function getListingCategories(): Promise<ListingCategory[]> {
  const { data, error } = await requireSupabaseClient()
    .from("categories")
    .select("id, name, slug, sort_order")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw error;
  return data;
}

async function hydrateListings(rows: ListingQueryRow[]): Promise<Listing[]> {
  if (rows.length === 0) return [];
  const client = requireSupabaseClient();
  const categoryIds = [...new Set(rows.map((row) => row.category_id))];
  const sellerIds = [...new Set(rows.map((row) => row.owner_id))];
  const listingIds = rows.map((row) => row.id);
  const [categoriesResult, sellersResult, imagesResult] = await Promise.all([
    client.from("categories").select("id, name").in("id", categoryIds),
    client.from("student_public_profiles")
      .select("id, full_name, average_rating, review_count")
      .in("id", sellerIds),
    client.from("listing_images")
      .select("id, listing_id, storage_path, alt_text")
      .in("listing_id", listingIds)
      .order("sort_order", { ascending: true }),
  ]);
  if (categoriesResult.error) throw categoriesResult.error;
  if (sellersResult.error) throw sellersResult.error;
  if (imagesResult.error) throw imagesResult.error;

  const categoryNames = new Map(categoriesResult.data.map((category) => [category.id, category.name]));
  const sellers = new Map<string, PublicSeller>(
    sellersResult.data.map(({ id, full_name, average_rating, review_count }) => [
      id,
      { full_name, average_rating, review_count },
    ]),
  );
  const imagesByListing = new Map<string, Array<{ id: string; url: string; altText: string; storagePath: string }>>();
  const signedImages = await Promise.all(imagesResult.data.map(async (image) => ({
    ...image,
    url: await createListingImageUrl(image.storage_path),
  })));
  for (const image of signedImages) {
    const listingImages = imagesByListing.get(image.listing_id) ?? [];
    listingImages.push({ id: image.id, url: image.url, altText: image.alt_text, storagePath: image.storage_path });
    imagesByListing.set(image.listing_id, listingImages);
  }

  return rows.map((row) => {
    const images = imagesByListing.get(row.id) ?? [];
    const seller = sellers.get(row.owner_id);
    const status = row.status;
    return {
      id: row.id,
      title: row.title,
      categoryId: row.category_id,
      category: categoryNames.get(row.category_id) ?? "Other",
      condition: conditionLabels[row.condition],
      mode: modeLabels[row.mode],
      price: row.asking_price_minor === null ? undefined : row.asking_price_minor / 100,
      currency: row.currency ?? undefined,
      originalPrice: row.original_price_minor === null ? undefined : row.original_price_minor / 100,
      estimatedWeightKg: row.estimated_weight_kg ?? undefined,
      campaignId: row.campaign_id ?? undefined,
      image: images[0]?.url,
      images,
      imageAlt: images[0]?.altText,
      description: row.description,
      owner: seller?.full_name ?? "Verified student",
      sellerId: row.owner_id,
      sellerRating: seller?.average_rating ?? null,
      sellerReviewCount: seller?.review_count ?? 0,
      lendingDuration: row.lending_duration ?? undefined,
      exchangeTerms: row.exchange_terms ?? undefined,
      meetingLocation: row.meeting_location ?? undefined,
      additionalDetails: row.additional_details ?? undefined,
      status,
      createdAt: row.created_at,
      availability: row.availability_notes?.trim() || statusLabels[status],
    };
  });
}

export async function searchListings(filters: ListingSearchFilters = {}) {
  const pageSize = Math.min(48, Math.max(1, Math.floor(filters.pageSize ?? 12)));
  const page = Math.max(1, Math.floor(filters.page ?? 1));
  const start = (page - 1) * pageSize;
  const end = start + pageSize - 1;
  const client = requireSupabaseClient();
  let query = client.from("listings")
    .select(LISTING_COLUMNS, { count: "exact" })
    .in("status", ["active", "reserved"]);

  const search = filters.query?.trim();
  if (search) query = query.textSearch("search_document", search, { type: "websearch", config: "simple" });
  if (filters.categoryId) query = query.eq("category_id", filters.categoryId);
  if (filters.mode) query = query.eq("mode", filters.mode);
  if (filters.condition) query = query.eq("condition", filters.condition);
  if (filters.sort === "price") {
    query = query.order("asking_price_minor", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: true });
  } else {
    query = query.order("created_at", { ascending: false })
      .order("id", { ascending: true });
  }

  const { data, error, count } = await query.range(start, end);
  if (error) throw error;
  return {
    items: await hydrateListings(data),
    total: count ?? 0,
    page,
    pageSize,
  };
}

export async function searchListingMatchCandidates(filters: Pick<ListingSearchFilters, "categoryId" | "query">): Promise<ListingMatchCandidate[]> {
  const client = requireSupabaseClient();
  const search = filters.query?.trim();
  const categoryQuery = filters.categoryId
    ? client.from("listings")
      .select(MATCH_CANDIDATE_COLUMNS)
      .eq("status", "active")
      .eq("category_id", filters.categoryId)
      .order("created_at", { ascending: false })
      .limit(48)
    : null;
  const keywordQuery = search
    ? client.from("listings")
      .select(MATCH_CANDIDATE_COLUMNS)
      .eq("status", "active")
      .textSearch("search_document", search, { type: "websearch", config: "simple" })
      .order("created_at", { ascending: false })
      .limit(48)
    : null;
  const emptyResult = { data: [] as ListingMatchCandidateRow[], error: null };
  const [categoryResult, keywordResult] = await Promise.all([
    categoryQuery ?? Promise.resolve(emptyResult),
    keywordQuery ?? Promise.resolve(emptyResult),
  ]);
  if (categoryResult.error) throw categoryResult.error;
  if (keywordResult.error) throw keywordResult.error;
  const rows = new Map<string, ListingMatchCandidateRow>();
  for (const row of [...categoryResult.data, ...keywordResult.data]) rows.set(row.id, row);
  return [...rows.values()].map((row) => ({
    id: row.id,
    title: row.title,
    categoryId: row.category_id,
    condition: conditionLabels[row.condition],
    mode: modeLabels[row.mode],
    price: row.asking_price_minor === null ? undefined : row.asking_price_minor / 100,
    currency: row.currency ?? undefined,
    description: row.description,
    sellerId: row.owner_id,
    additionalDetails: row.additional_details ?? undefined,
    status: row.status,
    createdAt: row.created_at,
  }));
}

export async function getListingById(listingId: string): Promise<Listing | null> {
  const { data, error } = await requireSupabaseClient()
    .from("listings")
    .select(LISTING_COLUMNS)
    .eq("id", listingId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [listing] = await hydrateListings([data]);
  return listing ?? null;
}

export async function getListingsByIds(listingIds: string[]): Promise<Listing[]> {
  const uniqueIds = [...new Set(listingIds)];
  if (uniqueIds.length === 0) return [];
  const { data, error } = await requireSupabaseClient()
    .from("listings")
    .select(LISTING_COLUMNS)
    .in("id", uniqueIds);
  if (error) throw error;
  return hydrateListings(data);
}

export async function getMyListingById(listingId: string): Promise<Listing | null> {
  const userId = await getCurrentUserId();
  const { data, error } = await requireSupabaseClient()
    .from("listings")
    .select(LISTING_COLUMNS)
    .eq("id", listingId)
    .eq("owner_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [listing] = await hydrateListings([data]);
  return listing ?? null;
}

export async function getMyListings(): Promise<Listing[]> {
  const userId = await getCurrentUserId();
  const { data, error } = await requireSupabaseClient()
    .from("listings")
    .select(LISTING_COLUMNS)
    .eq("owner_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return hydrateListings(data);
}

export async function getPublicListingsByOwner(ownerId: string): Promise<Listing[]> {
  const { data, error } = await requireSupabaseClient()
    .from("listings")
    .select(LISTING_COLUMNS)
    .eq("owner_id", ownerId)
    .in("status", ["active", "reserved"])
    .order("created_at", { ascending: false })
    .limit(24);
  if (error) throw error;
  return hydrateListings(data);
}

export async function getMySavedListingIds(): Promise<string[]> {
  const userId = await getCurrentUserId();
  const { data, error } = await requireSupabaseClient()
    .from("saved_listings")
    .select("listing_id")
    .eq("profile_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data.map((row) => row.listing_id);
}

export async function getMySavedListings(): Promise<Listing[]> {
  const savedIds = await getMySavedListingIds();
  if (savedIds.length === 0) return [];

  const { data, error } = await requireSupabaseClient()
    .from("listings")
    .select(LISTING_COLUMNS)
    .in("id", savedIds)
    .in("status", ["active", "reserved"]);
  if (error) throw error;

  const listings = await hydrateListings(data);
  const byId = new Map(listings.map((listing) => [listing.id, listing]));
  return savedIds.flatMap((id) => {
    const listing = byId.get(id);
    return listing ? [listing] : [];
  });
}

async function findListingByCreationKey(creationKey: string, ownerId: string): Promise<string | null> {
  const { data, error } = await requireSupabaseClient()
    .from("listings")
    .select("id, creation_key")
    .eq("creation_key", creationKey)
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

export async function createListing(input: ListingInput, creationKey: string): Promise<string> {
  const client = requireSupabaseClient();
  const ownerId = await getCurrentUserId();
  const existingId = await findListingByCreationKey(creationKey, ownerId);
  if (existingId) return existingId;
  const { data, error } = await client.from("listings")
    .insert({ ...input, owner_id: ownerId, status: "draft", creation_key: creationKey })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") {
      const existingId = await findListingByCreationKey(creationKey, ownerId);
      if (existingId) return existingId;
    }
    throw error;
  }
  return data.id;
}

export async function updateListing(listingId: string, input: ListingInput): Promise<void> {
  const { error } = await requireSupabaseClient()
    .from("listings")
    .update(input)
    .eq("id", listingId)
    .select("id")
    .single();
  if (error) throw error;
}

export async function publishListing(listingId: string): Promise<void> {
  const { error } = await requireSupabaseClient()
    .from("listings")
    .update({ status: "active" })
    .eq("id", listingId)
    .select("id")
    .single();
  if (error) throw error;
}

export async function setListingStatus(
  listingId: string,
  status: "active" | "paused" | "archived",
): Promise<void> {
  const { error } = await requireSupabaseClient()
    .from("listings")
    .update({ status })
    .eq("id", listingId)
    .select("id")
    .single();
  if (error) throw error;
}

export async function saveListing(listingId: string): Promise<void> {
  const userId = await getCurrentUserId();
  const { error } = await requireSupabaseClient().from("saved_listings").insert({
    profile_id: userId,
    listing_id: listingId,
  });
  if (error && error.code !== "23505") throw error;
}

export async function unsaveListing(listingId: string): Promise<void> {
  const userId = await getCurrentUserId();
  const { error } = await requireSupabaseClient()
    .from("saved_listings")
    .delete()
    .eq("profile_id", userId)
    .eq("listing_id", listingId);
  if (error) throw error;
}
