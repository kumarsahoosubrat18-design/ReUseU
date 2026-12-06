import type { Listing, ListingMatchCandidate, WantedRequest } from "../types/app";
import { matchingSearchQuery, matchingWords } from "./matching-text";
import { getListingsByIds, searchListingMatchCandidates } from "./listings.service";
import { getWantedRequestsForListing } from "./wanted-requests.service";

const weights = {
  category: 35,
  keywords: 35,
  budget: 12,
  condition: 8,
  transaction: 10,
} as const;

const conditionRank: Record<WantedRequest["preferredCondition"], number> = {
  any: 0,
  new: 4,
  very_good: 3,
  good: 2,
  fair: 1,
};

const listingConditionRank: Record<string, number> = {
  New: 4,
  "Very good": 3,
  Good: 2,
  Fair: 1,
};

const listingMode: Record<Listing["mode"], WantedRequest["preferredModes"][number]> = {
  Sale: "sale",
  Free: "donation",
  Lend: "lending",
  Exchange: "exchange",
};

export type ListingMatch = {
  listing: Listing;
  percentage: number;
  reasons: string[];
};

export type WantedMatch = {
  request: WantedRequest;
  percentage: number;
  reasons: string[];
};

function keywordScore(wanted: WantedRequest, listing: ListingMatchCandidate): { score: number; titleHits: number; descriptionHits: number } {
  const requestWords = matchingWords(`${wanted.title} ${wanted.details} ${wanted.notes ?? ""}`);
  if (requestWords.size === 0) return { score: 0, titleHits: 0, descriptionHits: 0 };
  const titleWords = matchingWords(listing.title);
  const descriptionWords = matchingWords(`${listing.description} ${listing.additionalDetails ?? ""}`);
  const titleHits = [...requestWords].filter((word) => titleWords.has(word)).length;
  const descriptionHits = [...requestWords].filter((word) => descriptionWords.has(word)).length;
  const coverage = new Set([...titleWords, ...descriptionWords]);
  const overlap = [...requestWords].filter((word) => coverage.has(word)).length;
  return {
    score: Math.min(weights.keywords, Math.round(
      (overlap / requestWords.size) * 25 + (titleHits / requestWords.size) * 10,
    )),
    titleHits,
    descriptionHits,
  };
}

function compatibleBudget(wanted: WantedRequest, listing: ListingMatchCandidate): boolean {
  if (wanted.maxBudget === undefined) return true;
  if (listing.mode !== "Sale") return true;
  return listing.currency === wanted.currency && (listing.price ?? Number.POSITIVE_INFINITY) <= wanted.maxBudget;
}

function scoreMatch(wanted: WantedRequest, listing: ListingMatchCandidate): Omit<ListingMatch, "listing"> | null {
  const today = new Date().toISOString().slice(0, 10);
  if (wanted.requiredDate && wanted.requiredDate < today) return null;
  if (listing.status !== "active" || listing.sellerId === wanted.requesterId || !compatibleBudget(wanted, listing)) {
    return null;
  }
  const reasons: string[] = [];
  let score = 0;
  if (listing.categoryId === wanted.categoryId) {
    score += weights.category;
    reasons.push(`Same category: ${wanted.category}.`);
  }

  const keywords = keywordScore(wanted, listing);
  score += keywords.score;
  if (keywords.titleHits > 0) reasons.push(`Title shares ${keywords.titleHits} request keyword${keywords.titleHits === 1 ? "" : "s"}.`);
  if (keywords.descriptionHits > 0) reasons.push(`Description shares ${keywords.descriptionHits} request keyword${keywords.descriptionHits === 1 ? "" : "s"}.`);

  score += weights.budget;
  if (wanted.maxBudget !== undefined) {
    reasons.push(`Within your maximum budget of ${wanted.currency} ${wanted.maxBudget.toFixed(2)}.`);
  }
  if (wanted.preferredCondition === "any" || listingConditionRank[listing.condition] >= conditionRank[wanted.preferredCondition]) {
    score += weights.condition;
    reasons.push(wanted.preferredCondition === "any"
      ? "No condition preference was set."
      : `Condition meets your ${wanted.preferredCondition.replace("_", " ")} preference.`);
  }

  const mode = listingMode[listing.mode];
  if (wanted.preferredModes.length === 0 || wanted.preferredModes.includes(mode)) {
    score += weights.transaction;
    reasons.push(wanted.preferredModes.length === 0
      ? "The listing's transaction method is available to consider."
      : `Transaction method matches: ${listing.mode}.`);
  }
  reasons.push("Currently available.");
  return { percentage: Math.min(100, score), reasons };
}

function searchTerms(wanted: WantedRequest): string {
  return matchingSearchQuery(`${wanted.title} ${wanted.details} ${wanted.notes ?? ""}`);
}

export async function getListingMatches(wanted: WantedRequest): Promise<ListingMatch[]> {
  const query = searchTerms(wanted);
  const candidates = await searchListingMatchCandidates({ categoryId: wanted.categoryId, query });
  const ranked = candidates
    .flatMap((listing) => {
      const match = scoreMatch(wanted, listing);
      return match ? [{ listingId: listing.id, createdAt: listing.createdAt, ...match }] : [];
    })
    .sort((a, b) => b.percentage - a.percentage || (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    .slice(0, 12);
  const hydrated = await getListingsByIds(ranked.map((match) => match.listingId));
  const listingsById = new Map(hydrated.map((listing) => [listing.id, listing]));
  return ranked.flatMap((match) => {
    const listing = listingsById.get(match.listingId);
    const currentMatch = listing ? scoreMatch(wanted, listing) : null;
    return listing && currentMatch ? [{ listing, ...currentMatch }] : [];
  });
}

export async function getWantedMatches(listing: Listing): Promise<WantedMatch[]> {
  if (!listing.categoryId) return [];
  const requests = await getWantedRequestsForListing(
    listing.categoryId,
    `${listing.title} ${listing.description} ${listing.additionalDetails ?? ""}`,
  );
  return requests.flatMap((request) => {
    const match = scoreMatch(request, listing);
    return match ? [{ request, percentage: match.percentage, reasons: match.reasons }] : [];
  }).sort((a, b) => b.percentage - a.percentage).slice(0, 8);
}
