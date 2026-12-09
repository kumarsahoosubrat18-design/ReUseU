export type ExchangeMode = "Sale" | "Free" | "Lend" | "Exchange";

export type Listing = {
  id: string;
  title: string;
  categoryId?: string;
  category: string;
  condition: string;
  mode: ExchangeMode;
  price?: number;
  currency?: string;
  originalPrice?: number;
  estimatedWeightKg?: number;
  campaignId?: string;
  image?: string;
  images?: Array<{ id: string; url: string; altText: string; storagePath?: string }>;
  imageWidth?: number;
  imageHeight?: number;
  imageAlt?: string;
  description: string;
  owner: string;
  sellerId?: string;
  sellerRating?: number | null;
  sellerReviewCount?: number;
  lendingDuration?: string;
  exchangeTerms?: string;
  meetingLocation?: string;
  additionalDetails?: string;
  status?: "draft" | "active" | "reserved" | "paused" | "completed" | "archived" | "closed" | "removed";
  createdAt?: string;
  availability: string;
};

export type ListingMatchCandidate = Pick<
  Listing,
  | "id"
  | "title"
  | "categoryId"
  | "condition"
  | "mode"
  | "price"
  | "currency"
  | "description"
  | "sellerId"
  | "additionalDetails"
  | "status"
  | "createdAt"
>;

export type WantedPost = {
  id: string;
  title: string;
  category: string;
  details: string;
  mode: string;
};

export type WantedRequest = {
  id: string;
  requesterId: string;
  requesterName: string;
  categoryId: string;
  title: string;
  category: string;
  details: string;
  mode: "any" | "sale" | "donation" | "lending" | "exchange";
  preferredCondition: "any" | "new" | "very_good" | "good" | "fair";
  preferredModes: Array<"sale" | "donation" | "lending" | "exchange">;
  maxBudget?: number;
  currency?: string;
  requiredDate?: string;
  notes?: string;
  status: "open" | "fulfilled" | "closed";
  createdAt: string;
};

export type DemoRequest = {
  id: string;
  listingId: string;
  status: "Waiting for a reply" | "Accepted" | "Declined" | "Cancelled";
  direction: "Sent" | "Received";
  message?: string;
};

export type Notice = {
  id: string;
  title: string;
  description: string;
  read: boolean;
};
