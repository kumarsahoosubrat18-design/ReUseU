import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowRight, Check, ChevronLeft, ChevronRight, Image as ImageIcon, MapPin, ShieldCheck,
  Star, Tag, Trash2,
} from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ButtonLink, EmptyState, Field, FilterStrip, FormSection, ListingCard, PageIntro,
  PageSearchAction, SearchBar, SectionHeading, StatusNotice,
} from "../components";
import { useSupabaseSession } from "../hooks/useSupabaseSession";
import {
  getListingById, getListingCategories, getMyListingById, getMyListings, getMySavedListingIds,
  getMySavedListings, getPublicListingsByOwner,
  publishListing, saveListing, searchListings, setListingStatus, unsaveListing,
  updateListing, createListing, type ListingCategory, type ListingInput,
} from "../services/listings.service";
import { removeListingImage, uploadListingImage, validateListingImage } from "../services/listing-images.service";
import { createProfilePhotoUrl } from "../services/profile-photos.service";
import { getPublicStudentProfile } from "../services/profiles.service";
import { getMyWantedRequestCount } from "../services/wanted-requests.service";
import { submitReport } from "../services/reports.service";
import {
  cancelTransactionRequest, confirmTransactionHandoff, createTransactionRequest,
  getMyTransactionRequests, respondToTransactionRequest, submitTransactionReview,
} from "../services/transactions.service";
import { getWantedMatches, type WantedMatch } from "../services/matching.service";
import type { ExchangeMode, Listing } from "../types/app";
import type { Database } from "../types/database.types";

type DbListingMode = Database["public"]["Tables"]["listings"]["Row"]["mode"];
type DbCondition = Database["public"]["Tables"]["listings"]["Row"]["condition"];
type DbStatus = Database["public"]["Tables"]["listings"]["Row"]["status"];
type TransactionMethod = Database["public"]["Tables"]["transaction_requests"]["Row"]["method"];

const transactionMethodLabels: Record<TransactionMethod, string> = {
  purchase: "Purchase",
  donation: "Donation",
  borrow: "Borrow",
  exchange: "Exchange",
};

const modeToDatabase: Record<ExchangeMode, DbListingMode> = {
  Sale: "sale",
  Free: "donation",
  Lend: "lending",
  Exchange: "exchange",
};

const modeFromDatabase: Record<DbListingMode, ExchangeMode> = {
  sale: "Sale",
  donation: "Free",
  lending: "Lend",
  exchange: "Exchange",
};

const conditionToDatabase: Record<string, DbCondition> = {
  New: "new",
  "Very good": "very_good",
  Good: "good",
  Fair: "fair",
};

const conditionFromDatabase: Record<DbCondition, string> = {
  new: "New",
  very_good: "Very good",
  good: "Good",
  fair: "Fair",
};

const statusNames: Record<DbStatus, string> = {
  draft: "Draft",
  active: "Available",
  reserved: "Reserved",
  paused: "Paused",
  completed: "Completed",
  archived: "Archived",
  closed: "Closed",
  removed: "Removed",
};

function PageFrame({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <main className={`page-frame container ${className}`}>{children}</main>;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request could not be completed. Please try again.";
}

function formatPrice(amount: number | undefined, currency?: string): string {
  if (amount === undefined) return "";
  if (!currency) return `$${amount.toFixed(2)}`;
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

function ListingReportForm({ listingId }: { listingId: string }) {
  const [reason, setReason] = useState("suspicious_listing");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await submitReport({ listingId, reason: reason as "suspicious_listing" | "misleading_description" | "inappropriate_content" | "fraudulent_behavior", details });
      setSubmitted(true);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <details className="trust-report">
      <summary>Report this listing</summary>
      {submitted ? <p role="status">Thanks. Your report was sent to the moderation team.</p> : (
        <form className="editorial-form" onSubmit={submit}>
          <Field label="Reason" id={`report-listing-${listingId}`}>
            <select id={`report-listing-${listingId}`} value={reason} onChange={(event) => setReason(event.target.value)}>
              <option value="suspicious_listing">Suspicious listing</option>
              <option value="misleading_description">Misleading description</option>
              <option value="inappropriate_content">Inappropriate content</option>
              <option value="fraudulent_behavior">Fraudulent behavior</option>
            </select>
          </Field>
          <Field label="Details (optional)" id={`report-details-${listingId}`}>
            <textarea id={`report-details-${listingId}`} rows={3} maxLength={2000} value={details} onChange={(event) => setDetails(event.target.value)} />
          </Field>
          {error && <p className="form-result" role="alert">{error}</p>}
          <button className="button button-secondary" type="submit" disabled={submitting}>{submitting ? "Sending…" : "Send report"}</button>
        </form>
      )}
    </details>
  );
}

function ProfileReportForm({ profileId }: { profileId: string }) {
  const [reason, setReason] = useState<"inappropriate_content" | "fraudulent_behavior" | "harassment">("fraudulent_behavior");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await submitReport({ reportedProfileId: profileId, reason, details });
      setSubmitted(true);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <details className="trust-report">
      <summary>Report this profile</summary>
      {submitted ? <p role="status">Thanks. Your report was sent to the moderation team.</p> : (
        <form className="editorial-form" onSubmit={submit}>
          <Field label="Reason" id={`report-profile-${profileId}`}>
            <select id={`report-profile-${profileId}`} value={reason} onChange={(event) => setReason(event.target.value as typeof reason)}>
              <option value="fraudulent_behavior">Fraudulent behavior</option>
              <option value="inappropriate_content">Inappropriate content</option>
              <option value="harassment">Harassment</option>
            </select>
          </Field>
          <Field label="Details (optional)" id={`report-profile-details-${profileId}`}>
            <textarea id={`report-profile-details-${profileId}`} rows={3} maxLength={2000} value={details} onChange={(event) => setDetails(event.target.value)} />
          </Field>
          {error && <p className="form-result" role="alert">{error}</p>}
          <button className="button button-secondary" type="submit" disabled={submitting}>{submitting ? "Sending…" : "Send report"}</button>
        </form>
      )}
    </details>
  );
}

function TransactionReviewForm({
  request,
  onSubmitted,
}: {
  request: Awaited<ReturnType<typeof getMyTransactionRequests>>[number];
  onSubmitted: () => void;
}) {
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await submitTransactionReview({
        requestId: request.id,
        revieweeId: request.counterpartyId,
        rating: Number(rating),
        comment,
      });
      onSubmitted();
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="editorial-form transaction-review-form" onSubmit={submit}>
      <h3>Review this completed handoff</h3>
      <Field label="Rating" id={`review-rating-${request.id}`}>
        <select id={`review-rating-${request.id}`} value={rating} onChange={(event) => setRating(event.target.value)}>
          <option value="5">5 — Excellent</option>
          <option value="4">4 — Good</option>
          <option value="3">3 — Okay</option>
          <option value="2">2 — Poor</option>
          <option value="1">1 — Very poor</option>
        </select>
      </Field>
      <Field label="Written review (optional)" id={`review-comment-${request.id}`}>
        <textarea id={`review-comment-${request.id}`} rows={3} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} />
      </Field>
      {error && <p className="form-result" role="alert">{error}</p>}
      <button className="button button-secondary" type="submit" disabled={submitting}>{submitting ? "Submitting…" : "Submit review"}</button>
    </form>
  );
}

function Price({ listing }: { listing: Listing }) {
  if (listing.mode === "Free") return <strong className="price-label price-free">Free</strong>;
  if (listing.mode === "Lend") return <strong className="price-label">Lend</strong>;
  if (listing.mode === "Exchange") return <strong className="price-label">Exchange</strong>;
  return <strong className="price-label">{formatPrice(listing.price, listing.currency)}</strong>;
}

function updateSearchParam(
  current: URLSearchParams,
  setSearchParams: (params: URLSearchParams) => void,
  key: string,
  value: string,
) {
  const next = new URLSearchParams(current);
  if (value) next.set(key, value);
  else next.delete(key);
  next.delete("page");
  setSearchParams(next);
}

export function MarketplacePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const paramsKey = searchParams.toString();
  const query = searchParams.get("q") ?? "";
  const categoryParam = searchParams.get("category") ?? "";
  const modeParam = searchParams.get("mode") ?? "";
  const conditionParam = searchParams.get("condition") ?? "";
  const sort = searchParams.get("sort") === "price" ? "price" : "recent";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const [categories, setCategories] = useState<ListingCategory[]>([]);
  const [items, setItems] = useState<Listing[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState("");

  const category = categories.find((item) => item.slug === categoryParam || item.name === categoryParam);
  const databaseMode = modeParam in modeFromDatabase
    ? modeParam as DbListingMode
    : Object.entries(modeToDatabase).find(([label]) => label === modeParam)?.[1];
  const databaseCondition = conditionParam in conditionFromDatabase
    ? conditionParam as DbCondition
    : conditionToDatabase[conditionParam];

  useEffect(() => {
    let active = true;
    Promise.all([getListingCategories(), getMySavedListingIds()])
      .then(([nextCategories, nextSaved]) => {
        if (!active) return;
        setCategories(nextCategories);
        setSavedIds(nextSaved);
      })
      .catch((cause: unknown) => {
        if (active) setError(getErrorMessage(cause));
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    searchListings({
      query,
      categoryId: category?.id,
      mode: databaseMode,
      condition: databaseCondition,
      sort,
      page,
    })
      .then((result) => {
        if (!active) return;
        setItems(result.items);
        setTotal(result.total);
      })
      .catch((cause: unknown) => {
        if (active) setError(getErrorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [paramsKey, categories.length]);

  async function toggleSaved(listingId: string) {
    setSavingId(listingId);
    setError("");
    try {
      if (savedIds.includes(listingId)) {
        await unsaveListing(listingId);
        setSavedIds((current) => current.filter((id) => id !== listingId));
      } else {
        await saveListing(listingId);
        setSavedIds((current) => [...current, listingId]);
      }
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setSavingId("");
    }
  }

  function setPage(nextPage: number) {
    const next = new URLSearchParams(searchParams);
    if (nextPage <= 1) next.delete("page");
    else next.set("page", String(nextPage));
    setSearchParams(next);
  }

  const pageCount = Math.ceil(total / 12);
  const emptyDescription = query || categoryParam || modeParam || conditionParam
    ? "Try a broader search or clear a filter."
    : "Be the first to list a useful item for your campus.";

  return (
    <PageFrame>
      <PageIntro
        title="Find something useful."
        description="Browse live student listings by item, category, condition, and the way you want to exchange."
        action={<ButtonLink to="/listings/new"><Tag size={16} /> List an item</ButtonLink>}
      />
      <div className="market-search">
        <SearchBar
          key={query}
          initialValue={query}
          onSearch={(value) => updateSearchParam(searchParams, setSearchParams, "q", value)}
        />
      </div>
      <div className="market-tools market-tools-wrap">
        <FilterStrip>
          <label className="visually-hidden" htmlFor="category-filter">Category</label>
          <select id="category-filter" value={category?.slug ?? ""} onChange={(event) => updateSearchParam(searchParams, setSearchParams, "category", event.target.value)}>
            <option value="">All categories</option>
            {categories.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}
          </select>
          <label className="visually-hidden" htmlFor="mode-filter">Transaction method</label>
          <select id="mode-filter" value={databaseMode ?? ""} onChange={(event) => updateSearchParam(searchParams, setSearchParams, "mode", event.target.value)}>
            <option value="">All methods</option>
            <option value="sale">Sell</option><option value="donation">Donate</option>
            <option value="lending">Lend</option><option value="exchange">Exchange</option>
          </select>
          <label className="visually-hidden" htmlFor="condition-filter">Condition</label>
          <select id="condition-filter" value={databaseCondition ?? ""} onChange={(event) => updateSearchParam(searchParams, setSearchParams, "condition", event.target.value)}>
            <option value="">All conditions</option>
            <option value="new">New</option><option value="very_good">Very good</option>
            <option value="good">Good</option><option value="fair">Fair</option>
          </select>
        </FilterStrip>
        <label className="sort-control" htmlFor="sort-listings">Sort by
          <select id="sort-listings" value={sort} onChange={(event) => updateSearchParam(searchParams, setSearchParams, "sort", event.target.value === "price" ? "price" : "")}>
            <option value="recent">Recently added</option>
            <option value="price">Price: low to high</option>
          </select>
        </label>
        <p className="results-count" aria-live="polite">{total} {total === 1 ? "item" : "items"}</p>
      </div>
      {error && <StatusNotice tone="warning">{error}</StatusNotice>}
      {loading ? <p className="async-state" role="status">Loading marketplace listings…</p> : items.length ? (
        <div className="listing-grid">
          {items.map((listing, index) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              priority={index === 0}
              isSaved={savedIds.includes(listing.id)}
              isSaving={savingId === listing.id}
              onToggleSaved={toggleSaved}
            />
          ))}
        </div>
      ) : !error ? (
        <EmptyState title="No listings found." description={emptyDescription} action={<button className="button button-secondary" type="button" onClick={() => setSearchParams({})}>Clear filters</button>} />
      ) : null}
      {!loading && pageCount > 1 && <nav className="listing-pagination" aria-label="Marketplace pages">
        <button className="button button-secondary" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16} /> Previous</button>
        <span>Page {page} of {pageCount}</span>
        <button className="button button-secondary" type="button" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>Next <ChevronRight size={16} /></button>
      </nav>}
      <p className="sample-note">Listings, photos, and saved items are stored in the connected Supabase project.</p>
    </PageFrame>
  );
}

export function ListingDetailPage() {
  const { id = "" } = useParams();
  const { session } = useSupabaseSession();
  const [listing, setListing] = useState<Listing | null>(null);
  const [similar, setSimilar] = useState<Listing[]>([]);
  const [wantedMatches, setWantedMatches] = useState<WantedMatch[]>([]);
  const [wantedMatchError, setWantedMatchError] = useState("");
  const [saved, setSaved] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [selectedImage, setSelectedImage] = useState(0);
  const [message, setMessage] = useState("");
  const [exchangeOffer, setExchangeOffer] = useState("");
  const [resultMessage, setResultMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [requestCreated, setRequestCreated] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([getListingById(id), getMySavedListingIds()])
      .then(async ([item, savedListingIds]) => {
        if (!active) return;
        setListing(item);
        setSavedIds(savedListingIds);
        setSaved(savedListingIds.includes(id));
        if (item?.categoryId) {
          getWantedMatches(item)
            .then((matches) => { if (active) setWantedMatches(matches); })
            .catch((cause: unknown) => { if (active) setWantedMatchError(getErrorMessage(cause)); });
          const result = await searchListings({ categoryId: item.categoryId, pageSize: 5 });
          if (active) setSimilar(result.items.filter((similarItem) => similarItem.id !== id).slice(0, 4));
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(getErrorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id]);

  async function toggleSaved(listingId: string) {
    setSaving(true);
    setError("");
    try {
      if (savedIds.includes(listingId)) {
        await unsaveListing(listingId);
        setSavedIds((current) => current.filter((savedId) => savedId !== listingId));
        if (listingId === id) setSaved(false);
      } else {
        await saveListing(listingId);
        setSavedIds((current) => [...current, listingId]);
        if (listingId === id) setSaved(true);
      }
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  async function requestItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!listing) return;
    setRequesting(true);
    setError("");
    setResultMessage("");
    try {
      await createTransactionRequest({
        listingId: listing.id,
        message,
        exchangeOffer: listing.mode === "Exchange" ? exchangeOffer : undefined,
      });
      setRequestCreated(true);
      setResultMessage("Your request has been sent to the student. You can track updates in Requests.");
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setRequesting(false);
    }
  }

  if (loading) return <PageFrame><p className="async-state" role="status">Loading listing…</p></PageFrame>;
  if (!listing) return <PageFrame>{error && <StatusNotice tone="warning">{error}</StatusNotice>}<EmptyState title="This item is not available." description="The listing may have been removed or the address may be wrong." action={<PageSearchAction />} /></PageFrame>;

  const currentImage = listing.images?.[selectedImage] ?? listing.images?.[0];
  const isOwner = session?.user.id === listing.sellerId;
  const canRequest = listing.status === "active" && !isOwner;
  const requestAction = listing.mode === "Sale" ? "Purchase request"
    : listing.mode === "Free" ? "Donation request"
      : listing.mode === "Lend" ? "Borrow request" : "Exchange request";

  return (
    <PageFrame className="detail-page">
      <Link to="/marketplace" className="back-link"><ArrowRight size={15} /> Back to marketplace</Link>
      {error && <StatusNotice tone="warning">{error}</StatusNotice>}
      <div className="detail-layout">
        <div className="detail-gallery">
          <figure className="detail-photo">
            {currentImage ? <img src={currentImage.url} alt={currentImage.altText} /> : <div className="listing-placeholder"><ImageIcon size={34} aria-hidden="true" /><span>No photo added</span></div>}
          </figure>
          {(listing.images?.length ?? 0) > 1 && <div className="detail-thumbnails" aria-label="Listing photos">
            {listing.images?.map((image, index) => <button key={image.id} type="button" className={index === selectedImage ? "selected" : ""} aria-label={`View photo ${index + 1}`} onClick={() => setSelectedImage(index)}><img src={image.url} alt="" /></button>)}
          </div>}
        </div>
        <div className="detail-copy">
          <div className="detail-tags"><span>{listing.category}</span><span>{listing.condition}</span><span className="mode-label">{listing.mode}</span></div>
          <h1>{listing.title}</h1>
          <Price listing={listing} />
          {listing.originalPrice !== undefined && <p className="original-price">Estimated replacement value: {formatPrice(listing.originalPrice, listing.currency)}</p>}
          <p className="detail-description">{listing.description}</p>
          {listing.additionalDetails && <p className="detail-description">{listing.additionalDetails}</p>}
          <dl className="detail-facts">
            <div><dt>Offered by</dt><dd><ShieldCheck size={15} /> <Link to={`/students/${listing.sellerId}`}>{listing.owner}</Link></dd></div>
            <div><dt>Seller rating</dt><dd><Star size={15} /> {listing.sellerRating === null || listing.sellerRating === undefined ? "No reviews yet" : `${listing.sellerRating}/5 (${listing.sellerReviewCount ?? 0})`}</dd></div>
            <div><dt>Availability</dt><dd>{listing.availability}</dd></div>
            {listing.meetingLocation && <div><dt>Handover</dt><dd><MapPin size={15} /> {listing.meetingLocation}</dd></div>}
            {listing.lendingDuration && <div><dt>Loan duration</dt><dd>{listing.lendingDuration}</dd></div>}
            {listing.exchangeTerms && <div><dt>Looking to exchange for</dt><dd>{listing.exchangeTerms}</dd></div>}
            {listing.estimatedWeightKg !== undefined && <div><dt>Estimated item weight</dt><dd>{listing.estimatedWeightKg} kg · user provided</dd></div>}
          </dl>
          {isOwner ? <div className="request-box"><p>This is your listing.</p><ButtonLink to={`/listings/${listing.id}/edit`} variant="secondary">Edit listing</ButtonLink></div> : listing.status === "reserved" ? (
            <StatusNotice>This listing is reserved while its request is being completed.</StatusNotice>
          ) : canRequest ? (
            <form className="request-box" onSubmit={requestItem}>
              <h2>{requestAction}</h2>
              <label htmlFor="request-message">Add a note to your request</label>
              <textarea id="request-message" name="message" rows={3} maxLength={1000} placeholder="Ask a question or suggest a handoff." value={message} onChange={(event) => setMessage(event.target.value)} />
              {listing.mode === "Exchange" && <Field label="What are you offering in exchange?" id="exchange-offer" required>
                <textarea id="exchange-offer" rows={2} maxLength={1000} value={exchangeOffer} onChange={(event) => setExchangeOffer(event.target.value)} required />
              </Field>}
              <div className="request-actions">
                <button className="button button-primary" type="submit" disabled={requesting || requestCreated}>{requestCreated ? "Request sent" : requesting ? "Sending…" : requestAction}</button>
                <button className={`button button-secondary${saved ? " is-saved" : ""}`} type="button" aria-pressed={saved} disabled={saving} onClick={() => toggleSaved(listing.id)}>{saved ? <Check size={16} /> : <Tag size={16} />} {saved ? "Saved" : "Save item"}</button>
              </div>
              {resultMessage && <p className="form-result" role="status">{resultMessage}</p>}
              {listing.mode === "Sale" && <p className="fine-print">This is a purchase request only. ReUseU does not process payments or show payment confirmations; arrange payment directly with the other student.</p>}
              <p className="fine-print"><ShieldCheck size={14} /> Your contact details stay private until you choose to share them.</p>
            </form>
          ) : <StatusNotice tone="warning">This listing is not accepting new requests.</StatusNotice>}
          {!isOwner && <ListingReportForm listingId={listing.id} />}
        </div>
      </div>
      <section className="detail-after">
        <SectionHeading title="A clear handoff starts here." />
        <p>Confirm the item’s condition, agree on a public campus handoff, and keep personal contact details private until both students are comfortable.</p>
      </section>
      {(wantedMatches.length > 0 || wantedMatchError) && <section className="detail-similar detail-wanted">
        <SectionHeading title="Students looking for something like this" />
        {wantedMatchError && <StatusNotice tone="warning">{wantedMatchError}</StatusNotice>}
        <div className="wanted-match-list">{wantedMatches.map((match) => (
          <article className="wanted-match-card" key={match.request.id}>
            <div className="match-relevance"><strong>{match.percentage}%</strong><span>match</span></div>
            <div>
              <span className="wanted-category">{match.request.category}</span>
              <h3><Link to={`/want-board/${match.request.id}`}>{match.request.title}</Link></h3>
              <p>{match.request.details}</p>
              <ul className="match-reasons">{match.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
              <Link className="text-arrow" to={`/want-board/${match.request.id}`}>Open request <ArrowRight size={15} /></Link>
            </div>
          </article>
        ))}</div>
      </section>}
      {similar.length > 0 && <section className="detail-similar">
        <SectionHeading title="Similar items" action={<Link className="text-arrow" to={`/marketplace?category=${encodeURIComponent(listing.category)}`}>Browse category <ArrowRight size={15} /></Link>} />
        <div className="listing-grid">{similar.map((item) => <ListingCard
          key={item.id}
          listing={item}
          isSaved={savedIds.includes(item.id)}
          isSaving={saving}
          onToggleSaved={toggleSaved}
        />)}</div>
      </section>}
    </PageFrame>
  );
}

export function ListingFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const campaignId = searchParams.get("campaign");
  const isEdit = Boolean(id);
  const creationKey = useRef(crypto.randomUUID());
  const [categories, setCategories] = useState<ListingCategory[]>([]);
  const [original, setOriginal] = useState<Listing | null>(null);
  const [mode, setMode] = useState<ExchangeMode>("Sale");
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<Array<{ file: File; url: string }>>([]);
  const previewUrls = useRef(new Set<string>());
  const [removedImages, setRemovedImages] = useState<Array<{ id: string; storagePath: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current.clear();
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      getListingCategories(),
      id ? getMyListingById(id) : Promise.resolve(null),
    ])
      .then(([availableCategories, listing]) => {
        if (!active) return;
        setCategories(availableCategories);
        setOriginal(listing);
        if (listing) setMode(listing.mode);
      })
      .catch((cause: unknown) => {
        if (active) setError(getErrorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id]);

  async function choosePhotos(event: React.ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!chosen.length) return;
    setError("");
    try {
      await Promise.all(chosen.map(validateListingImage));
      const currentImages = (original?.images ?? []).filter((image) => !removedImages.some((removed) => removed.id === image.id)).length;
      if (currentImages + photoFiles.length + chosen.length > 5) {
        throw new Error("A listing can have up to 5 photos.");
      }
      const next = chosen.map((file) => ({ file, url: URL.createObjectURL(file) }));
      next.forEach(({ url }) => previewUrls.current.add(url));
      setPhotoFiles((current) => [...current, ...chosen]);
      setPhotoPreviews((current) => [...current, ...next]);
    } catch (cause) {
      setError(getErrorMessage(cause));
    }
  }

  function removeNewPhoto(index: number) {
    const removed = photoPreviews[index];
    if (removed) {
      URL.revokeObjectURL(removed.url);
      previewUrls.current.delete(removed.url);
    }
    setPhotoPreviews((current) => current.filter((_, position) => position !== index));
    setPhotoFiles((current) => current.filter((_, position) => position !== index));
  }

  function removeExistingPhoto(image: NonNullable<Listing["images"]>[number]) {
    const storagePath = original?.images?.find((current) => current.id === image.id)?.storagePath;
    if (!storagePath) return;
    setRemovedImages((current) => [...current, { id: image.id, storagePath }]);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setSubmitting(true);
    setError("");
    const uploadedPaths: string[] = [];
    let listingId = original?.id ?? "";
    let listingSaved = false;
    let uploadStageComplete = false;
    try {
      const title = String(formData.get("title") ?? "").trim();
      const amountToMinor = (fieldName: string): number | null => {
        const value = String(formData.get(fieldName) ?? "").trim();
        if (!value) return null;
        const amount = Number(value);
        const minor = Math.round(amount * 100);
        if (!Number.isFinite(amount) || amount < 0 || !Number.isSafeInteger(minor) || Math.abs(amount * 100 - minor) > 0.00001) {
          throw new Error("Enter a valid non-negative price with at most two decimal places.");
        }
        return minor;
      };
      const askingPrice = mode === "Sale" ? amountToMinor("asking-price") : null;
      const originalPrice = amountToMinor("original-price");
      const enteredWeight = String(formData.get("estimated-weight") ?? "").trim();
      const estimatedWeight = enteredWeight ? Number(enteredWeight) : null;
      if (estimatedWeight !== null && (!Number.isFinite(estimatedWeight) || estimatedWeight < 0.001 || estimatedWeight > 1000)) {
        throw new Error("Estimated weight must be between 0.001 and 1000 kg.");
      }
      if (mode === "Sale" && askingPrice === null) throw new Error("Enter an asking price for an item offered for sale.");
      const enteredCurrency = String(formData.get("currency") ?? "").trim().toUpperCase();
      const currency = askingPrice !== null || originalPrice !== null ? enteredCurrency : null;
      if ((askingPrice !== null || originalPrice !== null) && !currency) {
        throw new Error("Enter a currency code when adding a price.");
      }
      if (currency && !/^[A-Z]{3}$/.test(currency)) throw new Error("Use a three-letter currency code, such as USD or INR.");

      const input: ListingInput = {
        category_id: String(formData.get("category_id")),
        title,
        description: String(formData.get("description") ?? "").trim(),
        mode: modeToDatabase[mode],
        condition: conditionToDatabase[String(formData.get("condition"))] ?? "good",
        asking_price_minor: askingPrice,
        currency,
        original_price_minor: originalPrice,
        estimated_weight_kg: estimatedWeight,
        lending_terms: null,
        lending_duration: mode === "Lend" ? String(formData.get("lending-duration") ?? "").trim() || null : null,
        exchange_terms: mode === "Exchange" ? String(formData.get("exchange-terms") ?? "").trim() || null : null,
        meeting_location: String(formData.get("meeting-location") ?? "").trim(),
        availability_notes: String(formData.get("availability") ?? "").trim() || null,
        additional_details: String(formData.get("additional-details") ?? "").trim() || null,
        campaign_id: isEdit ? undefined : campaignId,
      };

      if (isEdit && original) {
        await updateListing(original.id, input);
        listingId = original.id;
      } else {
        listingId = await createListing(input, creationKey.current);
      }
      listingSaved = true;

      const previousImages = (original?.images ?? []).filter((image) => !removedImages.some((removed) => removed.id === image.id));
      for (const [index, file] of photoFiles.entries()) {
        uploadedPaths.push(await uploadListingImage(listingId, file, `${title} photo ${index + 1}`, previousImages.length + index));
      }

      if (!isEdit || original?.status === "draft") await publishListing(listingId);
      uploadStageComplete = true;
      for (const image of removedImages) await removeListingImage(image.storagePath);
      navigate("/dashboard");
    } catch (cause) {
      if (!uploadStageComplete) {
        const cleanupResults = await Promise.allSettled(uploadedPaths.map((path) => removeListingImage(path)));
        const cleanupFailure = cleanupResults.find((result) => result.status === "rejected");
        if (cleanupFailure?.status === "rejected") {
          setError(`${getErrorMessage(cause)} An uploaded photo could not be cleaned up: ${getErrorMessage(cleanupFailure.reason)}`);
        } else if (listingSaved) {
          setError(`${getErrorMessage(cause)} Listing ${listingId} was saved; review it in your dashboard before retrying.`);
        } else {
          setError(getErrorMessage(cause));
        }
      } else {
        setError(`${getErrorMessage(cause)} Listing ${listingId} was saved; review it in your dashboard before retrying.`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <PageFrame><p className="async-state" role="status">Loading listing form…</p></PageFrame>;
  if (error && categories.length === 0) return <PageFrame><StatusNotice tone="warning">{error}</StatusNotice></PageFrame>;
  if (isEdit && !original) return <PageFrame><EmptyState title="Listing not found." description="This listing is unavailable or does not belong to your account." action={<PageSearchAction to="/dashboard" />} /></PageFrame>;
  if (original && !["draft", "active", "paused"].includes(original.status ?? "")) {
    return <PageFrame><EmptyState title="This listing can no longer be edited." description="Reserved and completed items are locked to protect their transaction history." action={<PageSearchAction to="/dashboard" />} /></PageFrame>;
  }

  const visibleImages = (original?.images ?? []).filter((image) => !removedImages.some((removed) => removed.id === image.id));

  return (
    <PageFrame className="form-page">
      <PageIntro title={isEdit ? "Edit your listing." : "Pass an item on."} description="Give another student the details they need to decide." />
      <div className="form-layout">
        <form className="editorial-form listing-form" onSubmit={submit}>
          <FormSection title="The item">
            <Field label="Item name" id="listing-title" required hint="Name the item, not the exchange.">
              <input id="listing-title" name="title" defaultValue={original?.title} maxLength={90} required />
            </Field>
            <div className="field-pair">
              <Field label="Category" id="listing-category" required>
                <select id="listing-category" name="category_id" defaultValue={original?.categoryId ?? ""} required>
                  <option value="" disabled>Select a category</option>
                  {original?.categoryId && !categories.some((category) => category.id === original.categoryId) && <option value={original.categoryId}>{original.category}</option>}
                  {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
              </Field>
              <Field label="Condition" id="listing-condition" required>
                <select id="listing-condition" name="condition" defaultValue={original?.condition ?? "Good"} required>{Object.keys(conditionToDatabase).map((condition) => <option key={condition}>{condition}</option>)}</select>
              </Field>
            </div>
            <Field label="Description" id="listing-description" required hint="Mention wear, included parts, and anything a student should know.">
              <textarea id="listing-description" name="description" rows={5} defaultValue={original?.description} maxLength={1200} required />
            </Field>
            <Field label="Additional details" id="listing-additional-details" hint="Optional specifications or included accessories.">
              <textarea id="listing-additional-details" name="additional-details" rows={3} defaultValue={original?.additionalDetails} maxLength={1200} />
            </Field>
          </FormSection>
          <FormSection title="How should it move on?">
            <Field label="Transaction method" id="listing-mode" required>
              <select id="listing-mode" name="mode" value={mode} onChange={(event) => setMode(event.target.value as ExchangeMode)} required>
                <option>Sale</option><option>Free</option><option>Lend</option><option>Exchange</option>
              </select>
            </Field>
            {mode === "Sale" && <Field label="Asking price" id="listing-price" required hint="Payment is arranged directly between students; ReUseU does not process payments.">
              <input id="listing-price" name="asking-price" type="number" min="0" step="0.01" defaultValue={original?.price ?? ""} required />
            </Field>}
            {mode === "Lend" && <Field label="Loan duration" id="listing-lending-duration" hint="For example, one week or until the end of term.">
              <input id="listing-lending-duration" name="lending-duration" maxLength={120} defaultValue={original?.lendingDuration} />
            </Field>}
            {mode === "Exchange" && <Field label="What would you like in return?" id="listing-exchange-terms" required>
              <textarea id="listing-exchange-terms" name="exchange-terms" rows={3} maxLength={1200} defaultValue={original?.exchangeTerms} required />
            </Field>}
            <Field label="Estimated replacement value" id="listing-original-price" hint="Optional user-provided estimate. Savings are only shown when this value is available; it is not a payment amount.">
              <input id="listing-original-price" name="original-price" type="number" min="0" step="0.01" defaultValue={original?.originalPrice ?? ""} />
            </Field>
            <Field label="Estimated item weight (kg)" id="listing-estimated-weight" hint="Optional user-provided weight for reuse reporting. No carbon savings are inferred.">
              <input id="listing-estimated-weight" name="estimated-weight" type="number" min="0.001" max="1000" step="0.001" defaultValue={original?.estimatedWeightKg ?? ""} />
            </Field>
            <Field label="Currency" id="listing-currency" hint="Three-letter currency code; required when any price is entered.">
              <input id="listing-currency" name="currency" defaultValue={original?.currency ?? ""} maxLength={3} pattern="[A-Za-z]{3}" autoCapitalize="characters" />
            </Field>
            <Field label="Preferred campus handover location" id="listing-meeting-location" required hint="Use a public campus location, never a room or home address.">
              <input id="listing-meeting-location" name="meeting-location" defaultValue={original?.meetingLocation} maxLength={240} required />
            </Field>
            <Field label="Availability notes" id="listing-availability" hint="Optional timing or availability details.">
              <input id="listing-availability" name="availability" defaultValue={original?.availability} maxLength={500} />
            </Field>
          </FormSection>
          <FormSection title="Photos">
            <label className="upload-field" htmlFor="listing-photo">
              <span className="upload-mark">+</span>
              <span><strong>Add item photos</strong><small>JPEG, PNG, or WebP; up to 5 MB each and 5 photos total.</small></span>
              <input id="listing-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={choosePhotos} />
            </label>
            <div className="listing-photo-previews">
              {visibleImages.map((image) => <figure key={image.id}>
                <img src={image.url} alt={image.altText} />
                <button type="button" aria-label="Remove current photo" onClick={() => removeExistingPhoto(image)}><Trash2 size={15} /></button>
              </figure>)}
              {photoPreviews.map((photo, index) => <figure key={`${photo.file.name}-${index}`}>
                <img src={photo.url} alt={`Preview of ${photo.file.name}`} />
                <button type="button" aria-label={`Remove ${photo.file.name}`} onClick={() => removeNewPhoto(index)}><Trash2 size={15} /></button>
              </figure>)}
            </div>
          </FormSection>
          {error && <StatusNotice tone="warning">{error}</StatusNotice>}
          <button className="button button-primary" type="submit" disabled={submitting || categories.length === 0}>{submitting ? "Saving listing…" : isEdit ? "Save changes" : "Publish listing"}</button>
          <Link className="cancel-link" to="/dashboard">Cancel</Link>
        </form>
        <aside className="form-aside">
          <h2>One listing, one item.</h2>
          <p>For a sale, the price is an asking price. ReUseU does not collect payment.</p>
          <p>For lending or exchange, agree on the terms with the other student before handoff.</p>
          <div className="form-aside-rule"><ShieldCheck size={19} /><p>Do not include personal addresses, student IDs, or private documents in photos.</p></div>
        </aside>
      </div>
    </PageFrame>
  );
}

export function StudentProfilePage() {
  const { id = "" } = useParams();
  const { session } = useSupabaseSession();
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof getPublicStudentProfile>>>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([getPublicStudentProfile(id), getPublicListingsByOwner(id)])
      .then(async ([student, items]) => {
        if (!active) return;
        setProfile(student);
        setListings(items);
        if (student?.avatar_path) {
          const url = await createProfilePhotoUrl(student.avatar_path);
          if (active) setAvatarUrl(url);
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(getErrorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id]);

  if (loading) return <PageFrame><p className="async-state" role="status">Loading student profile…</p></PageFrame>;
  if (!profile) return <PageFrame>{error && <StatusNotice tone="warning">{error}</StatusNotice>}<EmptyState title="Profile unavailable." description="This student profile is private or no longer available." action={<PageSearchAction />} /></PageFrame>;

  return (
    <PageFrame>
      {error && <StatusNotice tone="warning">{error}</StatusNotice>}
      <section className="public-student-profile">
        {avatarUrl ? <img className="student-avatar" src={avatarUrl} alt="" /> : <div className="student-avatar student-avatar-placeholder" aria-hidden="true">{profile.full_name.slice(0, 1)}</div>}
        <div>
          <p className="profile-kicker"><ShieldCheck size={15} /> Verified student</p>
          <h1>{profile.full_name}</h1>
          <p>{[profile.department, profile.program, profile.academic_year].filter(Boolean).join(" · ")}</p>
          {profile.biography && <p className="public-student-bio">{profile.biography}</p>}
          <div className="public-student-stats">
            <span>{profile.completed_transactions} completed transactions</span>
            <span>{profile.average_rating === null ? "No reviews yet" : `${profile.average_rating}/5 from ${profile.review_count} reviews`}</span>
          </div>
        </div>
      </section>
      {session?.user.id !== profile.id && <ProfileReportForm profileId={profile.id} />}
      <SectionHeading title="Items from this student" />
      {listings.length ? <div className="listing-grid">{listings.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div> : <EmptyState title="No active listings." description="This student does not have any available items right now." />}
    </PageFrame>
  );
}

export function DashboardPage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [requestCount, setRequestCount] = useState(0);
  const [wantedCount, setWantedCount] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState("");

  async function loadDashboard() {
    const [myListings, saved, requests, wantedRequests] = await Promise.all([
      getMyListings(), getMySavedListingIds(), getMyTransactionRequests(), getMyWantedRequestCount(),
    ]);
    setListings(myListings);
    setSavedIds(saved);
    setRequestCount(requests.length);
    setWantedCount(wantedRequests);
  }

  useEffect(() => {
    let active = true;
    loadDashboard()
      .catch((cause: unknown) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function changeStatus(listingId: string, status: "active" | "paused" | "archived") {
    setActingId(listingId);
    setError("");
    try {
      await setListingStatus(listingId, status);
      await loadDashboard();
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setActingId("");
    }
  }

  return (
    <PageFrame>
      <PageIntro title="Your ReUseU desk." description="Manage your live listings, saved items, and transaction requests." action={<ButtonLink to="/listings/new"><Tag size={16} /> List an item</ButtonLink>} />
      {error && <StatusNotice tone="warning">{error}</StatusNotice>}
      <div className="dashboard-ledger">
        <div className="ledger-main">
          <SectionHeading title="Pick up where you left off." />
          <div className="dashboard-links">
            <DashboardLink to="/requests" label="Transaction requests" value={loading ? "…" : String(requestCount)} detail="Live request and handoff updates" />
            <DashboardLink to="/saved" label="Saved items" value={loading ? "…" : String(savedIds.length)} detail="Saved to your student account" />
            <DashboardLink to="/want-board" label="Wanted posts" value={loading ? "…" : String(wantedCount)} detail="Your posted requests" />
          </div>
          <SectionHeading title="Your listings" action={<Link className="text-arrow" to="/listings/new">Add a listing <ArrowRight size={15} /></Link>} />
          {loading ? <p className="async-state" role="status">Loading your listings…</p> : listings.length ? (
            <div className="owned-list">
              {listings.map((listing) => {
                const status = listing.status ?? "draft";
                const editable = ["draft", "active", "paused"].includes(status);
                return <div className="owned-row owned-row-managed" key={listing.id}>
                  {listing.image ? <img src={listing.image} width="88" height="88" alt="" /> : <div className="owned-placeholder" aria-hidden="true"><ImageIcon size={20} /></div>}
                  <div><h3>{listing.title}</h3><p>{listing.category} · {statusNames[status]}</p></div>
                  <div className="owned-actions">
                    {status === "draft" && <button className="text-button" type="button" disabled={actingId === listing.id} onClick={() => changeStatus(listing.id, "active")}>Publish</button>}
                    {status === "active" && <button className="text-button" type="button" disabled={actingId === listing.id} onClick={() => changeStatus(listing.id, "paused")}>Pause</button>}
                    {status === "paused" && <button className="text-button" type="button" disabled={actingId === listing.id} onClick={() => changeStatus(listing.id, "active")}>Reactivate</button>}
                    {editable && <Link to={`/listings/${listing.id}/edit`} aria-label={`Edit ${listing.title}`}><ChevronRight size={19} /></Link>}
                    {editable && <button className="text-button danger-text" type="button" disabled={actingId === listing.id} onClick={() => changeStatus(listing.id, "archived")}>Archive</button>}
                  </div>
                </div>;
              })}
            </div>
          ) : <div className="dashboard-empty"><p>You have not published a listing yet.</p><ButtonLink to="/listings/new" variant="secondary">Create a listing</ButtonLink></div>}
        </div>
        <aside className="dashboard-aside">
          <h2>Good to know</h2>
          <p>Marketplace listings, saves, and requests are stored in your Supabase account. Archived items remain in your history.</p>
          <Link to="/profile">Review your profile <ArrowRight size={15} /></Link>
          <Link to="/impact">See how impact will be measured <ArrowRight size={15} /></Link>
        </aside>
      </div>
    </PageFrame>
  );
}

function DashboardLink({ to, label, value, detail }: { to: string; label: string; value: string; detail: string }) {
  return <Link className="dashboard-link-row" to={to}><div><h3>{label}</h3><p>{detail}</p></div><strong>{value}</strong><ArrowRight size={17} aria-hidden="true" /></Link>;
}

export function SavedPage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState("");

  async function loadSaved() {
    const [items, ids] = await Promise.all([getMySavedListings(), getMySavedListingIds()]);
    setListings(items);
    setSavedIds(ids);
  }

  useEffect(() => {
    let active = true;
    loadSaved()
      .catch((cause: unknown) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function removeSaved(listingId: string) {
    setSavingId(listingId);
    try {
      await unsaveListing(listingId);
      setListings((current) => current.filter((listing) => listing.id !== listingId));
      setSavedIds((current) => current.filter((id) => id !== listingId));
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setSavingId("");
    }
  }

  return (
    <PageFrame>
      <PageIntro title="Keep a short list." description="Saved items stay connected to your student account across devices." />
      {error && <StatusNotice tone="warning">{error}</StatusNotice>}
      {loading ? <p className="async-state" role="status">Loading saved items…</p> : listings.length ? (
        <div className="listing-grid">{listings.map((listing) => <ListingCard
          key={listing.id}
          listing={listing}
          isSaved={savedIds.includes(listing.id)}
          isSaving={savingId === listing.id}
          onToggleSaved={removeSaved}
        />)}</div>
      ) : !error ? <EmptyState title="Nothing saved yet." description="Use the bookmark on an item to keep it close while you compare." action={<PageSearchAction />} /> : null}
    </PageFrame>
  );
}

export function RequestsPage() {
  const [requests, setRequests] = useState<Awaited<ReturnType<typeof getMyTransactionRequests>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actingId, setActingId] = useState("");
  const [notice, setNotice] = useState("");

  async function loadRequests() {
    setRequests(await getMyTransactionRequests());
  }

  useEffect(() => {
    let active = true;
    loadRequests()
      .catch((cause: unknown) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function act(requestId: string, action: "accept" | "decline" | "cancel" | "complete") {
    setActingId(requestId);
    setError("");
    setNotice("");
    try {
      if (action === "accept" || action === "decline") {
        await respondToTransactionRequest(requestId, action === "accept" ? "accepted" : "rejected");
      } else if (action === "cancel") {
        await cancelTransactionRequest(requestId);
      } else {
        await confirmTransactionHandoff(requestId);
      }
      await loadRequests();
      setNotice(action === "complete" ? "Your handoff confirmation was saved." : "Request status updated.");
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setActingId("");
    }
  }

  return (
    <PageFrame>
      <PageIntro title="Requests, in one place." description="Track requests and confirm handoffs with other students." />
      {error && <StatusNotice tone="warning">{error}</StatusNotice>}
      {notice && <StatusNotice tone="success">{notice}</StatusNotice>}
      {loading ? <p className="async-state" role="status">Loading transaction requests…</p> : requests.length ? (
        <div className="request-list">
          {requests.map((request) => <article className="request-list-card" key={request.id}>
            <div className="request-list-title">
              {request.listing?.image && <img src={request.listing.image} width="72" height="72" alt="" />}
              <div>
                {request.listing ? <h2><Link to={`/listing/${request.listingId}`}>{request.listing.title}</Link></h2> : <h2>Unavailable listing</h2>}
                <p>{transactionMethodLabels[request.method]} · {request.listing?.category ?? "Listing"} · {request.direction} · {new Date(request.createdAt).toLocaleDateString()}</p>
              </div>
            </div>
            <p className="request-list-meta">{request.direction === "Sent" ? "Seller" : "Requested by"}: <Link to={`/students/${request.counterpartyId}`}>{request.counterpartyName}</Link></p>
            {request.message && <p>{request.message}</p>}
            {request.exchangeOffer && <p><strong>Exchange offer:</strong> {request.exchangeOffer}</p>}
            {request.status === "pending" && <p>Request expires {new Date(request.expiresAt).toLocaleDateString()} if no decision is made.</p>}
            <div className="request-list-footer">
              <span className={`request-status request-status-${request.status}`}>{request.status === "rejected" ? "Rejected" : request.status}</span>
              <div className="request-row-actions">
                {request.status === "pending" && request.direction === "Received" && <>
                  <button className="text-button" type="button" disabled={actingId === request.id} onClick={() => act(request.id, "accept")}>Accept</button>
                  <button className="text-button" type="button" disabled={actingId === request.id} onClick={() => act(request.id, "decline")}>Reject</button>
                </>}
                {request.status === "pending" && request.direction === "Sent" && <button className="text-button" type="button" disabled={actingId === request.id} onClick={() => act(request.id, "cancel")}>Cancel request</button>}
                {request.status === "accepted" && (request.currentParticipantCompleted
                  ? <span>{request.otherParticipantCompleted ? "Both students confirmed" : "Confirmed; waiting for the other student"}</span>
                  : <button className="text-button" type="button" disabled={actingId === request.id} onClick={() => act(request.id, "complete")}>Confirm handoff</button>)}
                {request.status === "accepted" && <button className="text-button danger-text" type="button" disabled={actingId === request.id} onClick={() => act(request.id, "cancel")}>Cancel transaction</button>}
              </div>
            </div>
            {request.status === "completed" && !request.reviewSubmitted && (
              <TransactionReviewForm request={request} onSubmitted={() => { void loadRequests(); }} />
            )}
            {request.status === "completed" && request.reviewSubmitted && <p className="fine-print">You have reviewed this handoff. Thank you for helping students exchange safely.</p>}
          </article>)}
        </div>
      ) : !error ? <EmptyState title="No requests yet." description="When you ask about an item or receive a request, it will appear here." action={<PageSearchAction />} /> : null}
    </PageFrame>
  );
}
