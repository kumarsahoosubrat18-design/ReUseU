import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowRight, BadgeCheck, Check, ChevronRight, CircleHelp, HandHeart, Image, Leaf, MapPin,
  Search, ShieldCheck, Sparkles, Sprout, Tag,
} from "lucide-react";
import {
  Link, useLocation, useNavigate, useParams, useSearchParams,
} from "react-router-dom";
import {
  ButtonLink, CategoriesRow, EmptyState, Field, FilterStrip, FormSection,
  InlineAction, ListingCard, NumberedList, PageIntro, PageSearchAction, SearchBar,
  SectionHeading, StatusNotice,
} from "../components";
import { categories } from "../data/seed";
import { useReUse } from "../hooks/useReUse";
import { useSupabaseSession } from "../hooks/useSupabaseSession";
import {
  isBackendConfigured, registerStudent, requestPasswordReset, resendStudentVerification,
  signInStudent, signOutStudent, updateStudentPassword,
} from "../services/auth.service";
import {
  createProfilePhotoUrl, uploadMyProfilePhoto, uploadPendingProfilePhotoForCurrentUser,
  validateProfilePhoto,
} from "../services/profile-photos.service";
import {
  getMyProfile, getMyProfileActivity, updateMyProfile, type EditableStudentProfile,
} from "../services/profiles.service";
import {
  deletePendingProfilePhoto, getPendingProfilePhoto, savePendingProfilePhoto,
} from "../services/pending-profile-photo.service";
import type { DemoRequest, ExchangeMode, Listing, WantedRequest } from "../types/app";
import { getListingCategories } from "../services/listings.service";
import { closeWantedRequest, createWantedRequest, deleteWantedRequest, getWantedRequest, getWantedRequests, updateWantedRequest } from "../services/wanted-requests.service";
import { getListingMatches, type ListingMatch } from "../services/matching.service";
import { getMyNotifications, markNotificationRead } from "../services/notifications.service";
import { getOpenReports, submitReport } from "../services/reports.service";
import { announceCampaign, reviewReport } from "../services/moderation.service";
import {
  getCampusSustainabilityDashboard, getMyReuseDashboard,
} from "../services/reuse-analytics.service";
import {
  createSemesterCampaign, getAdminSemesterCampaigns, getSemesterCampaignDashboard,
  getVisibleSemesterCampaigns, updateSemesterCampaign, type SemesterCampaignInput,
} from "../services/semester-campaigns.service";

function PageFrame({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <main className={`page-frame container ${className}`}>{children}</main>;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request could not be completed. Please try again.";
}

function Price({ listing }: { listing: Listing }) {
  if (listing.mode === "Free") return <strong className="price-label price-free">Free</strong>;
  if (listing.mode === "Lend") return <strong className="price-label">Lend</strong>;
  if (listing.mode === "Exchange") return <strong className="price-label">Exchange</strong>;
  return <strong className="price-label">${listing.price ?? 0}</strong>;
}

export function LandingPage() {
  const { listings } = useReUse();
  const navigate = useNavigate();
  const feature = listings.find((listing) => listing.id === "scientific-calculator") ?? listings[0];
  return (
    <main>
      <section className="home-hero container">
        <div className="home-hero-copy">
          <h1>Things find their next student.</h1>
          <p className="lead">Buy, borrow, donate, or exchange useful things with fellow students.</p>
          <SearchBar large onSearch={(value) => navigate(`/marketplace?q=${encodeURIComponent(value)}`)} />
          <div className="hero-actions">
            <ButtonLink to="/marketplace" variant="text">Browse the marketplace <ArrowRight size={16} aria-hidden="true" /></ButtonLink>
            <Link to="/listings/new" className="quiet-link">Have something to pass on?</Link>
          </div>
          <p className="hero-note"><ShieldCheck size={15} aria-hidden="true" /> Made for a university community</p>
        </div>
        <figure className="hero-item" data-slot="hero" data-kind="product" data-alt="A real item photo from a student marketplace listing">
          <img src={feature.image} width={feature.imageWidth} height={feature.imageHeight} alt={feature.imageAlt ?? ""} fetchPriority="high" />
          <figcaption className="hero-item-caption" data-keep>
            <span>From the marketplace</span>
            <Link to={`/listing/${feature.id}`}>{feature.title}</Link>
            <div><span>{feature.category}</span><Price listing={feature} /></div>
          </figcaption>
        </figure>
      </section>

      <section className="category-section">
        <div className="container">
          <SectionHeading title="Start with what you need." action={<InlineAction to="/marketplace">See every item</InlineAction>} />
          <div className="category-index">
            {categories.slice(1).map((category) => (
              <Link to={`/marketplace?category=${encodeURIComponent(category)}`} key={category}>
                <span>{category}</span><ArrowRight size={17} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="home-listings container">
        <SectionHeading title="Useful things, in circulation." action={<InlineAction to="/marketplace">Browse all listings</InlineAction>}>
          Sample listings shown in this preview. Real listings come from students.
        </SectionHeading>
        <div className="listing-grid">
          {listings.slice(0, 3).map((listing) => <ListingCard key={listing.id} listing={listing} />)}
        </div>
      </section>

      <section className="want-feature">
        <div className="container want-feature-inner">
          <div><h2>Ask the campus before you buy new.</h2></div>
          <div className="want-feature-copy">
            <p>Post what you need. Students can respond with an item to sell, lend, donate, or exchange.</p>
            <ButtonLink to="/want-board" variant="secondary">Visit the Want Board <ArrowRight size={16} aria-hidden="true" /></ButtonLink>
          </div>
        </div>
      </section>

      <section className="how-section container">
        <div className="how-head">
          <h2>Pass it on, your way.</h2>
          <p>Each item keeps its own terms. Students decide how to arrange the handoff.</p>
        </div>
        <NumberedList items={[
          "Find a listing, or tell the Want Board what you need.",
          "Send a request with the details that matter.",
          "Agree on a handoff directly with the other student.",
        ]} />
      </section>

      <section className="impact-band">
        <div className="container impact-band-inner">
          <Sprout size={29} strokeWidth={1.5} aria-hidden="true" />
          <h2>Reuse is a campus habit, not a score to chase.</h2>
          <p>ReUseU can show verified reuse activity once a campus connects its data and approves an impact method.</p>
          <ButtonLink to="/impact" variant="secondary">How impact is measured</ButtonLink>
        </div>
      </section>
    </main>
  );
}

export function RegisterPage() {
  const [message, setMessage] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!photo) {
      setPhotoPreview("");
      return;
    }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    let pendingPhotoSaved = false;
    try {
      if (photo) {
        await validateProfilePhoto(photo);
        await savePendingProfilePhoto(email, photo);
        pendingPhotoSaved = true;
      }

      const result = await registerStudent({
        fullName: String(form.get("fullName") ?? ""),
        email,
        password: String(form.get("password") ?? ""),
        department: String(form.get("department") ?? ""),
        program: String(form.get("program") ?? ""),
        academicYear: String(form.get("academicYear") ?? ""),
        campusInfo: String(form.get("campusInfo") ?? ""),
      });
      if (result.error) throw result.error;
      if (!result.user) throw new Error("Supabase did not return an account. No registration was confirmed.");

      if (result.user.identities?.length === 0) {
        if (pendingPhotoSaved) await deletePendingProfilePhoto(email);
        setMessage("If an account can be created for this address, a verification email has been sent.");
        return;
      }

      navigate(result.session && result.user.email_confirmed_at
        ? "/profile"
        : `/verify?email=${encodeURIComponent(email)}`);
    } catch (error) {
      if (pendingPhotoSaved) {
        try {
          await deletePendingProfilePhoto(email);
        } catch (cleanupError) {
          setMessage(`${getErrorMessage(error)} Temporary photo cleanup also failed: ${getErrorMessage(cleanupError)}`);
          return;
        }
      }
      setMessage(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <PageFrame className="auth-page">
      <div className="auth-copy">
        <h1>Make room for good things.</h1>
        <p className="lead">Create a student account to request items and pass yours on.</p>
        <div className="auth-points"><p><ShieldCheck size={17} /> Student access requires campus verification.</p><p><HandHeart size={17} /> Choose sale, donation, lending, or exchange.</p></div>
      </div>
      <form className="editorial-form auth-form" onSubmit={submit}>
        <h2>Create your account</h2>
        {!isBackendConfigured() && <StatusNotice tone="warning">Authentication is unavailable until Supabase is configured with an approved university domain.</StatusNotice>}
        <Field label="Full name" id="register-name" required><input id="register-name" name="fullName" autoComplete="name" maxLength={80} required /></Field>
        <Field label="University email" id="register-email" required hint="Use the address approved by your university."><input id="register-email" name="email" type="email" autoComplete="email" required /></Field>
        <Field label="Password" id="register-password" required hint="Use at least 8 characters."><input id="register-password" name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
        <Field label="Department" id="register-department" required><input id="register-department" name="department" maxLength={120} autoComplete="organization-title" required /></Field>
        <Field label="Course or program" id="register-program" required><input id="register-program" name="program" maxLength={120} required /></Field>
        <Field label="Academic year" id="register-year" required hint="For example, first year or postgraduate."><input id="register-year" name="academicYear" maxLength={40} required /></Field>
        <Field label="Campus or hostel information" id="register-campus" hint="Private to you unless you choose to share it later."><input id="register-campus" name="campusInfo" maxLength={160} /></Field>
        <Field label="Profile photo (optional)" id="register-photo" hint="JPEG, PNG, or WebP; maximum 3 MB. This browser keeps it temporarily for upload after verification; you can also add it from your profile.">
          <input id="register-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
            setPhoto(event.currentTarget.files?.[0] ?? null);
            setMessage("");
          }} />
        </Field>
        {photoPreview && <img className="profile-photo-preview" src={photoPreview} alt="Selected profile photo preview" />}
        <button className="button button-primary button-wide" type="submit" disabled={submitting || !isBackendConfigured()}>{submitting ? "Creating account…" : "Create account"}</button>
        {message && <p className="form-result" role="alert">{message}</p>}
        <p className="form-switch">Already joined? <Link to="/login">Sign in</Link></p>
      </form>
    </PageFrame>
  );
}

export function LoginPage() {
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      const result = await signInStudent(
        String(form.get("email") ?? ""),
        String(form.get("password") ?? ""),
      );
      if (result.error) throw result.error;
      if (!result.user || !result.session) throw new Error("Supabase did not establish a session.");

      const profile = await getMyProfile();
      if (!result.user.email_confirmed_at || profile.verification_status !== "verified") {
        const { error } = await signOutStudent();
        if (error) throw error;
        navigate(`/verify?email=${encodeURIComponent(result.user.email ?? "")}`, { replace: true });
        return;
      }

      const state = location.state as { from?: string } | null;
      const destination = state?.from?.startsWith("/") ? state.from : "/dashboard";
      navigate(destination, { replace: true });
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <PageFrame className="auth-page">
      <div className="auth-copy">
        <h1>Welcome back to the exchange.</h1>
        <p className="lead">Pick up where your campus community left off.</p>
        <Link className="text-arrow" to="/">Browse the public preview <ArrowRight size={16} /></Link>
      </div>
      <form className="editorial-form auth-form" onSubmit={submit}>
        <h2>Sign in</h2>
        {!isBackendConfigured() && <StatusNotice tone="warning">Authentication is unavailable until Supabase is configured.</StatusNotice>}
        <Field label="University email" id="login-email" required><input id="login-email" name="email" type="email" autoComplete="email" required /></Field>
        <Field label="Password" id="login-password" required><input id="login-password" name="password" type="password" autoComplete="current-password" required /></Field>
        <p className="form-switch"><Link to="/forgot-password">Forgot your password?</Link></p>
        <button className="button button-primary button-wide" type="submit" disabled={submitting || !isBackendConfigured()}>{submitting ? "Signing in…" : "Sign in"}</button>
        {message && <p className="form-result" role="alert">{message}</p>}
        <p className="form-switch"><Link to="/verify">Need a verification email?</Link></p>
        <p className="form-switch">New to ReUseU? <Link to="/register">Create an account</Link></p>
      </form>
    </PageFrame>
  );
}

export function VerificationPage() {
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [verified, setVerified] = useState(false);
  const { session, loading } = useSupabaseSession();
  const location = useLocation();

  useEffect(() => {
    const queryEmail = new URLSearchParams(location.search).get("email");
    const state = location.state as { email?: string } | null;
    setEmail(queryEmail ?? state?.email ?? session?.user.email ?? "");
  }, [location.search, location.state, session?.user.email]);

  useEffect(() => {
    let active = true;
    if (!session?.user.email_confirmed_at) {
      setVerified(false);
      return () => { active = false; };
    }
    void getMyProfile().then((profile) => {
      if (active) setVerified(profile.verification_status === "verified");
    }).catch((error: unknown) => {
      if (active) setMessage(getErrorMessage(error));
    });
    return () => { active = false; };
  }, [session]);

  async function resendVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSubmitting(true);
    try {
      const { error } = await resendStudentVerification(email);
      if (error) throw error;
      setMessage("If this address has a pending account, a new verification email has been sent.");
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageFrame className="verify-page">
      <div className="verification-seal"><BadgeCheck size={36} strokeWidth={1.4} aria-hidden="true" /></div>
      <h1>One campus, verified.</h1>
      <p className="lead">Verification keeps ReUseU within the university community.</p>
      <div className="verification-card">
        {verified ? <>
          <h2>Email verified</h2>
          <p>Your university email is confirmed. You can now use protected student features.</p>
          <ButtonLink to="/profile">Continue to your profile</ButtonLink>
        </> : <>
          <h2>Check your university email</h2>
          <p>Use the confirmation link sent by Supabase. If it has expired, request a new email below.</p>
          {loading && <p role="status">Checking your verification status…</p>}
          {!isBackendConfigured() && <StatusNotice tone="warning">Supabase is not configured, so verification emails cannot be sent.</StatusNotice>}
          <form className="inline-form" onSubmit={resendVerification}>
            <Field label="University email" id="verify-email" required><input id="verify-email" name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></Field>
            <button className="button button-primary" type="submit" disabled={submitting || !isBackendConfigured()}>{submitting ? "Sending…" : "Resend verification"}</button>
          </form>
        </>}
        {message && <p className="form-result" role="alert">{message}</p>}
        <Link to="/register" className="text-arrow">Back to registration <ArrowRight size={16} /></Link>
      </div>
      <p className="fine-print"><CircleHelp size={15} /> Eligibility rules are set by each participating university.</p>
    </PageFrame>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSubmitting(true);
    try {
      const { error } = await requestPasswordReset(email);
      if (error) throw error;
      setMessage("If an account exists for this address, password-reset instructions have been sent.");
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageFrame className="auth-page">
      <div className="auth-copy">
        <h1>A fresh start.</h1>
        <p className="lead">We’ll send a password-reset link to your university email.</p>
      </div>
      <form className="editorial-form auth-form" onSubmit={submit}>
        <h2>Reset your password</h2>
        {!isBackendConfigured() && <StatusNotice tone="warning">Password recovery is unavailable until Supabase is configured.</StatusNotice>}
        <Field label="University email" id="forgot-email" required><input id="forgot-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></Field>
        <button className="button button-primary button-wide" type="submit" disabled={submitting || !isBackendConfigured()}>{submitting ? "Sending…" : "Send reset link"}</button>
        {message && <p className="form-result" role="status">{message}</p>}
        <p className="form-switch"><Link to="/login">Back to sign in</Link></p>
      </form>
    </PageFrame>
  );
}

export function ResetPasswordPage() {
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { session, loading } = useSupabaseSession();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      const { error } = await updateStudentPassword(String(form.get("password") ?? ""));
      if (error) throw error;
      setMessage("Your password has been updated.");
      navigate(session?.user.email_confirmed_at ? "/profile" : "/verify", { replace: true });
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageFrame className="auth-page">
      <div className="auth-copy">
        <h1>Choose a new password.</h1>
        <p className="lead">Use at least 8 characters and keep it unique to your account.</p>
      </div>
      <form className="editorial-form auth-form" onSubmit={submit}>
        <h2>Set a new password</h2>
        {!isBackendConfigured() && <StatusNotice tone="warning">Password reset is unavailable until Supabase is configured.</StatusNotice>}
        {loading ? <p role="status">Checking your reset link…</p> : session ? <>
          <Field label="New password" id="reset-password" required hint="Use at least 8 characters.">
            <input id="reset-password" name="password" type="password" autoComplete="new-password" minLength={8} required />
          </Field>
          <button className="button button-primary button-wide" type="submit" disabled={submitting}>{submitting ? "Saving…" : "Update password"}</button>
        </> : <StatusNotice tone="warning">This reset link is invalid or expired. Request a new one to continue.</StatusNotice>}
        {message && <p className="form-result" role="status">{message}</p>}
        <p className="form-switch"><Link to="/forgot-password">Request another reset link</Link></p>
      </form>
    </PageFrame>
  );
}

export function MarketplacePage() {
  const { listings } = useReUse();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const category = searchParams.get("category") ?? "All items";
  const mode = searchParams.get("mode") ?? "All ways";
  const [sort, setSort] = useState("Recently added");

  const filtered = useMemo(() => {
    let rows = listings.filter((listing) => {
      const matchesQuery = !query || `${listing.title} ${listing.category} ${listing.description}`.toLowerCase().includes(query.toLowerCase());
      const matchesCategory = category === "All items" || listing.category === category;
      const matchesMode = mode === "All ways" || listing.mode === mode;
      return matchesQuery && matchesCategory && matchesMode;
    });
    if (sort === "Price: low to high") rows = [...rows].sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
    if (sort === "Name: A to Z") rows = [...rows].sort((a, b) => a.title.localeCompare(b.title));
    return rows;
  }, [listings, query, category, mode, sort]);

  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value === "All items" || value === "All ways") next.delete(key);
    else next.set(key, value);
    setSearchParams(next);
  }

  return (
    <PageFrame>
      <PageIntro title="Find something useful." description="Browse student listings by item, category, and the way you want to exchange." action={<ButtonLink to="/listings/new"><Tag size={16} /> List an item</ButtonLink>} />
      <div className="market-search"><SearchBar initialValue={query} onSearch={(value) => { const next = new URLSearchParams(searchParams); value ? next.set("q", value) : next.delete("q"); setSearchParams(next); }} /></div>
      <CategoriesRow items={categories} selected={category} onSelect={(value) => setFilter("category", value)} />
      <div className="market-tools">
        <FilterStrip>
          <label className="visually-hidden" htmlFor="mode-filter">Exchange mode</label>
          <select id="mode-filter" value={mode} onChange={(event) => setFilter("mode", event.target.value)}>
            <option>All ways</option><option>Sale</option><option>Free</option><option>Lend</option><option>Exchange</option>
          </select>
        </FilterStrip>
        <label className="sort-control" htmlFor="sort-listings">Sort by
          <select id="sort-listings" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option>Recently added</option><option>Price: low to high</option><option>Name: A to Z</option>
          </select>
        </label>
        <p className="results-count" aria-live="polite">{filtered.length} {filtered.length === 1 ? "item" : "items"}</p>
      </div>
      {filtered.length > 0 ? <div className="listing-grid">{filtered.map((listing, index) => <ListingCard key={listing.id} listing={listing} priority={index === 0} />)}</div> : (
        <EmptyState title="Nothing matches those filters." description="Clear a filter or try a broader search to see more student listings." action={<button className="button button-secondary" type="button" onClick={() => setSearchParams({})}>Clear filters</button>} />
      )}
      <p className="sample-note">Example listings and prices for interface preview only. Owners set real item details.</p>
    </PageFrame>
  );
}

export function ListingDetailPage() {
  const { id = "" } = useParams();
  const { listings, savedIds, toggleSaved, addRequest } = useReUse();
  const listing = listings.find((item) => item.id === id);
  const [message, setMessage] = useState("");
  const [requestResult, setRequestResult] = useState("");
  if (!listing) return <PageFrame><EmptyState title="This item is not available." description="The listing may have been removed or the address may be wrong." action={<PageSearchAction />} /></PageFrame>;
  const listingId = listing.id;
  const saved = savedIds.includes(listingId);
  function requestItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const request: DemoRequest = { id: `request-${Date.now()}`, listingId, status: "Waiting for a reply", direction: "Sent", message: message.trim() };
    addRequest(request);
    setRequestResult("Request saved in this browser preview. The seller has not been contacted.");
  }
  return (
    <PageFrame className="detail-page">
      <Link to="/marketplace" className="back-link"><ArrowRight size={15} /> Back to marketplace</Link>
      <div className="detail-layout">
        <figure className="detail-photo">{listing.image ? <img src={listing.image} width={listing.imageWidth} height={listing.imageHeight} alt={listing.imageAlt ?? ""} /> : <div className="listing-placeholder"><Image size={34} aria-hidden="true" /><span>No photo added</span></div>}</figure>
        <div className="detail-copy">
          <div className="detail-tags"><span>{listing.category}</span><span>{listing.condition}</span><span className="mode-label">{listing.mode}</span></div>
          <h1>{listing.title}</h1>
          <Price listing={listing} />
          <p className="detail-description">{listing.description}</p>
          <dl className="detail-facts">
            <div><dt>Offered by</dt><dd><ShieldCheck size={15} /> {listing.owner}</dd></div>
            <div><dt>Availability</dt><dd>{listing.availability}</dd></div>
            <div><dt>Exchange</dt><dd>{listing.mode === "Sale" ? "Price shown is an asking price. Payment is arranged between students." : `Students arrange the ${listing.mode.toLowerCase()} directly.`}</dd></div>
          </dl>
          <form className="request-box" onSubmit={requestItem}>
            <label htmlFor="request-message">Add a note to your request</label>
            <textarea id="request-message" name="message" rows={3} placeholder="Ask a question or suggest a handoff." value={message} onChange={(event) => setMessage(event.target.value)} />
            <div className="request-actions">
              <button className="button button-primary" type="submit">Request this item</button>
              <button className={`button button-secondary${saved ? " is-saved" : ""}`} type="button" aria-pressed={saved} onClick={() => toggleSaved(listing.id)}>{saved ? <Check size={16} /> : <Sparkles size={16} />} {saved ? "Saved" : "Save item"}</button>
            </div>
            {requestResult && <p className="form-result" role="status">{requestResult}</p>}
            <p className="fine-print"><ShieldCheck size={14} /> A real request requires a verified student account.</p>
          </form>
        </div>
      </div>
      <section className="detail-after">
        <SectionHeading title="A clear handoff starts here." />
        <p>Confirm the item’s condition, agree on a public campus handoff, and keep personal contact details private until both students are comfortable.</p>
      </section>
    </PageFrame>
  );
}

export function ListingFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { listings, addListing, updateListing } = useReUse();
  const original = id ? listings.find((listing) => listing.id === id && listing.owner === "You") : undefined;
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<ExchangeMode>(original?.mode ?? "Sale");
  const [imageData, setImageData] = useState<string | undefined>();
  const [imageError, setImageError] = useState("");
  const isEdit = Boolean(id);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const item: Listing = {
      id: original?.id ?? `my-item-${Date.now()}`,
      title: String(data.get("title")).trim(),
      category: String(data.get("category")),
      condition: String(data.get("condition")),
      mode,
      price: mode === "Sale" ? Number(data.get("price")) || 0 : undefined,
      image: imageData ?? original?.image,
      imageWidth: imageData ? 1200 : original?.imageWidth,
      imageHeight: imageData ? 900 : original?.imageHeight,
      imageAlt: imageData ? String(data.get("title")).trim() : original?.imageAlt,
      description: String(data.get("description")).trim(),
      owner: "You",
      availability: "Available",
    };
    if (original) updateListing(item);
    else addListing(item);
    setMessage(isEdit ? "Changes saved in this browser preview. The listing is not published online." : "Listing saved in this browser preview. It is not published online.");
    window.setTimeout(() => navigate("/dashboard"), 1300);
  }
  function choosePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setImageData(undefined);
      setImageError("Choose a JPG or PNG image.");
      return;
    }
    if (file.size > 1_000_000) {
      setImageData(undefined);
      setImageError("This image is over 1 MB. Choose a smaller file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageData(reader.result);
        setImageError("");
      } else {
        setImageData(undefined);
        setImageError("The image could not be read. Choose another file.");
      }
    };
    reader.onerror = () => {
      setImageData(undefined);
      setImageError("The image could not be read. Choose another file.");
    };
    reader.readAsDataURL(file);
  }
  if (isEdit && !original) return <PageFrame><EmptyState title="Listing not found." description="This listing is not in the preview data." action={<PageSearchAction />} /></PageFrame>;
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
                <select id="listing-category" name="category" defaultValue={original?.category ?? "Textbooks"} required>{categories.slice(1).map((category) => <option key={category}>{category}</option>)}</select>
              </Field>
              <Field label="Condition" id="listing-condition" required>
                <select id="listing-condition" name="condition" defaultValue={original?.condition ?? "Good"} required>{["New", "Very good", "Good", "Fair"].map((item) => <option key={item}>{item}</option>)}</select>
              </Field>
            </div>
            <Field label="Description" id="listing-description" required hint="Mention wear, included parts, and anything a student should know.">
              <textarea id="listing-description" name="description" rows={5} defaultValue={original?.description} maxLength={1200} required />
            </Field>
          </FormSection>
          <FormSection title="How should it move on?">
            <Field label="Exchange type" id="listing-mode" required>
              <select id="listing-mode" name="mode" value={mode} onChange={(event) => setMode(event.target.value as ExchangeMode)} required><option>Sale</option><option>Free</option><option>Lend</option><option>Exchange</option></select>
            </Field>
            {mode === "Sale" && <Field label="Asking price (sample USD)" id="listing-price" required hint="Example currency only. Payment is arranged between students.">
              <div className="currency-field"><span aria-hidden="true">$</span><input id="listing-price" name="price" type="number" min="0" step="1" defaultValue={original?.price ?? ""} required /></div>
            </Field>}
          </FormSection>
          <FormSection title="Photos">
            <label className="upload-field" htmlFor="listing-photo"><span className="upload-mark">+</span><span><strong>Add item photos</strong><small>JPG or PNG, up to 1 MB. Kept in this browser preview.</small></span><input id="listing-photo" name="photo" type="file" accept="image/png,image/jpeg" aria-describedby="listing-photo-help" onChange={choosePhoto} /></label>
            <span className="field-help field-error" id="listing-photo-help" aria-live="polite">{imageError}</span>
            {imageData ? <img className="upload-preview" src={imageData} alt="Preview of the selected listing photo" /> : original?.image && <img className="upload-preview" src={original.image} alt={original.imageAlt ?? "Current listing photo"} />}
          </FormSection>
          <StatusNotice>Preview mode. Saving keeps this listing in this browser only.</StatusNotice>
          <button className="button button-primary" type="submit">{isEdit ? "Save changes" : "Save listing"}</button>
          {message && <p className="form-result" role="status">{message}</p>}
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

export function WantBoardPage() {
  const [wanted, setWanted] = useState<WantedRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  async function loadRequests() {
    setError("");
    try {
      setWanted(await getWantedRequests());
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadRequests();
  }, []);

  async function closeRequest(id: string) {
    setActionError("");
    try {
      await closeWantedRequest(id);
      await loadRequests();
    } catch (cause) {
      setActionError(getErrorMessage(cause));
    }
  }

  async function removeRequest(id: string) {
    if (!window.confirm("Delete this wanted request? This cannot be undone.")) return;
    setActionError("");
    try {
      await deleteWantedRequest(id);
      await loadRequests();
    } catch (cause) {
      setActionError(getErrorMessage(cause));
    }
  }

  const openRequests = wanted.filter((request) => request.status === "open");
  const closedRequests = wanted.filter((request) => request.status !== "open");
  return (
    <PageFrame>
      <PageIntro title="What are you looking for?" description="The Want Board lets students ask for a useful item before buying new." action={<ButtonLink to="/want-board/new"><Search size={16} /> Post a request</ButtonLink>} />
      <div className="want-intro-band"><p>Looking for something?</p><h2>Ask once. Let the campus answer.</h2><ButtonLink to="/want-board/new" variant="secondary">Write a wanted post <ArrowRight size={16} /></ButtonLink></div>
      {error && <StatusNotice tone="warning">{error}</StatusNotice>}
      {actionError && <p className="form-result" role="alert">{actionError}</p>}
      {loading ? <p className="async-state" role="status">Loading wanted requests…</p> : openRequests.length ? (
        <div className="want-list">{openRequests.map((post) => (
          <WantedRow key={post.id} post={post} onClose={closeRequest} onDelete={removeRequest} />
        ))}</div>
      ) : <EmptyState title="No open requests yet." description="Post what you need and students can respond with a matching item." action={<ButtonLink to="/want-board/new">Post a request</ButtonLink>} />}
      {closedRequests.length > 0 && <section className="closed-wanted-section">
        <SectionHeading title="Your closed requests" />
        <div className="want-list">{closedRequests.map((post) => (
          <WantedRow key={post.id} post={post} onClose={closeRequest} onDelete={removeRequest} />
        ))}</div>
      </section>}
    </PageFrame>
  );
}

function WantedRow({
  post,
  onClose,
  onDelete,
}: {
  post: WantedRequest;
  onClose: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const { session } = useSupabaseSession();
  const isOwner = session?.user.id === post.requesterId;
  return (
    <article className="wanted-row">
      <div className="wanted-category">{post.category}</div>
      <div>
        <h2><Link to={`/want-board/${post.id}`}>{post.title}</Link></h2>
        <p>{post.details}</p>
        <p className="wanted-owner">Requested by {post.requesterName}</p>
      </div>
      <div className="wanted-meta">
        <span>{post.preferredModes.length ? post.preferredModes.join(", ") : "Any transaction method"}</span>
        {post.maxBudget !== undefined && <span>Up to {post.currency} {post.maxBudget.toFixed(2)}</span>}
        <Link to={`/want-board/${post.id}`}>See possible matches <ArrowRight size={15} /></Link>
        {isOwner && <div className="wanted-owner-actions">
          <Link to={`/want-board/${post.id}/edit`}>Edit</Link>
          {post.status === "open" && <button className="text-button" type="button" onClick={() => onClose(post.id)}>Close request</button>}
          <button className="text-button" type="button" onClick={() => onDelete(post.id)}>Delete</button>
        </div>}
      </div>
    </article>
  );
}

export function WantFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { session } = useSupabaseSession();
  const [request, setRequest] = useState<WantedRequest | null>(null);
  const [categoryOptions, setCategoryOptions] = useState<Array<{ id: string; name: string }>>([]);
  const [condition, setCondition] = useState<WantedRequest["preferredCondition"]>("any");
  const [methods, setMethods] = useState<WantedRequest["preferredModes"]>([]);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getListingCategories(), id ? getWantedRequest(id) : Promise.resolve(null)])
      .then(([categoriesResult, loadedRequest]) => {
        if (!active) return;
        if (loadedRequest && loadedRequest.requesterId !== session?.user.id) {
          setMessage("Only the student who posted this request can edit it.");
          return;
        }
        setCategoryOptions(categoriesResult);
        setRequest(loadedRequest);
        setCondition(loadedRequest?.preferredCondition ?? "any");
        setMethods(loadedRequest?.preferredModes ?? []);
      })
      .catch((cause: unknown) => {
        if (active) setMessage(getErrorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id, session?.user.id]);

  function toggleMethod(method: WantedRequest["preferredModes"][number], checked: boolean) {
    setMethods((current) => checked
      ? [...new Set([...current, method])]
      : current.filter((value) => value !== method));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const budget = String(data.get("budget") ?? "").trim();
    const categoryId = String(data.get("category") ?? "");
    setSaving(true);
    setMessage("");
    try {
      const currencyCode = String(data.get("currency") ?? "").trim().toUpperCase();
      if (budget && !/^[A-Z]{3}$/.test(currencyCode)) {
        throw new Error("Enter a three-letter currency code, such as USD or INR.");
      }
      const input = {
        category_id: categoryId,
        title: String(data.get("title") ?? "").trim(),
        details: String(data.get("details") ?? "").trim(),
        mode: methods.length === 1 ? methods[0] : "any" as const,
        preferred_condition: condition,
        preferred_modes: methods,
        max_budget_minor: budget ? Math.round(Number(budget) * 100) : null,
        currency: budget ? currencyCode : null,
        required_date: String(data.get("requiredDate") ?? "") || null,
        notes: String(data.get("notes") ?? "").trim() || null,
      };
      const requestId = id
        ? (await updateWantedRequest(id, input), id)
        : await createWantedRequest(input);
      navigate(`/want-board/${requestId}`);
    } catch (cause) {
      setMessage(getErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <PageFrame><p className="async-state" role="status">Loading request…</p></PageFrame>;
  if (id && (!request || request.requesterId !== session?.user.id)) {
    return <PageFrame><StatusNotice tone="warning">{message || "This wanted request is not available to edit."}</StatusNotice></PageFrame>;
  }
  return (
    <PageFrame className="form-page">
      <PageIntro title={id ? "Edit your request." : "Put the need out there."} description="Give students enough detail to find something that fits." />
      <form className="editorial-form wanted-form" onSubmit={submit}>
        <Field label="What are you looking for?" id="wanted-title" required><input id="wanted-title" name="title" maxLength={90} defaultValue={request?.title} required /></Field>
        <Field label="Category" id="wanted-category" required>
          <select id="wanted-category" name="category" defaultValue={request?.categoryId ?? ""} required>
            <option value="" disabled>Select a category</option>
            {categoryOptions.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </Field>
        <Field label="Description" id="wanted-details" required hint="Share size, course, timing, or other useful details.">
          <textarea id="wanted-details" name="details" rows={5} maxLength={900} defaultValue={request?.details} required />
        </Field>
        <Field label="Preferred condition" id="wanted-condition">
          <select id="wanted-condition" value={condition} onChange={(event) => setCondition(event.target.value as WantedRequest["preferredCondition"])}>
            <option value="any">Any condition</option><option value="new">New</option><option value="very_good">Very good or better</option><option value="good">Good or better</option><option value="fair">Fair or better</option>
          </select>
        </Field>
        <fieldset className="form-section wanted-methods"><legend>Preferred transaction methods</legend>
          <div className="wanted-method-grid">
            {(["sale", "donation", "lending", "exchange"] as const).map((method) => (
              <label key={method}><input type="checkbox" checked={methods.includes(method)} onChange={(event) => toggleMethod(method, event.target.checked)} />{method === "donation" ? "Free / donation" : method}</label>
            ))}
          </div>
          <p className="field-help">Leave all unchecked to consider any transaction method.</p>
        </fieldset>
        <Field label="Maximum budget (optional)" id="wanted-budget" hint="Listings over this amount will not be suggested.">
          <input id="wanted-budget" name="budget" type="number" min="0" max="89999999999999.99" step="0.01" defaultValue={request?.maxBudget} />
        </Field>
        <Field label="Budget currency" id="wanted-currency" hint="Use the same currency code as the listing, such as USD or INR.">
          <input id="wanted-currency" name="currency" defaultValue={request?.currency ?? "USD"} maxLength={3} pattern="[A-Za-z]{3}" autoCapitalize="characters" />
        </Field>
        <Field label="Required by (optional)" id="wanted-required-date">
          <input id="wanted-required-date" name="requiredDate" type="date" defaultValue={request?.requiredDate} />
        </Field>
        <Field label="Additional notes (optional)" id="wanted-notes">
          <textarea id="wanted-notes" name="notes" rows={3} maxLength={900} defaultValue={request?.notes} />
        </Field>
        {message && <p className="form-result" role="alert">{message}</p>}
        <button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : id ? "Save changes" : "Publish request"}</button>
      </form>
    </PageFrame>
  );
}

export function WantRequestPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { session } = useSupabaseSession();
  const [request, setRequest] = useState<WantedRequest | null>(null);
  const [matches, setMatches] = useState<ListingMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const isOwner = request?.requesterId === session?.user.id;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getWantedRequest(id)
      .then(async (loadedRequest) => {
        if (!active) return;
        setRequest(loadedRequest);
        if (loadedRequest?.status === "open") {
          const results = await getListingMatches(loadedRequest);
          if (active) setMatches(results);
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

  async function closeRequest() {
    if (!request) return;
    setActionBusy(true);
    setError("");
    try {
      await closeWantedRequest(request.id);
      setRequest({ ...request, status: "closed" });
      setMatches([]);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setActionBusy(false);
    }
  }

  async function removeRequest() {
    if (!request || !window.confirm("Delete this wanted request? This cannot be undone.")) return;
    setActionBusy(true);
    setError("");
    try {
      await deleteWantedRequest(request.id);
      navigate("/want-board");
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setActionBusy(false);
    }
  }

  if (loading) return <PageFrame><p className="async-state" role="status">Finding relevant listings…</p></PageFrame>;
  if (!request) return <PageFrame>{error && <StatusNotice tone="warning">{error}</StatusNotice>}<EmptyState title="This request is not available." description="It may have been removed, closed, or the address may be wrong." action={<ButtonLink to="/want-board">Back to Want Board</ButtonLink>} /></PageFrame>;
  return (
    <PageFrame>
      <PageIntro title={request.title} description={request.details} action={isOwner && <div className="wanted-detail-actions">
        <ButtonLink to={`/want-board/${request.id}/edit`} variant="secondary">Edit request</ButtonLink>
        {request.status === "open" && <button className="button button-secondary" type="button" disabled={actionBusy} onClick={() => void closeRequest()}>Close request</button>}
        <button className="text-button" type="button" disabled={actionBusy} onClick={() => void removeRequest()}>Delete</button>
      </div>} />
      {error && <StatusNotice tone="warning">{error}</StatusNotice>}
      <div className="match-summary">
        <span>{request.category} · {request.status}</span>
        <p>Posted by {request.requesterName}. Preferred condition: {request.preferredCondition === "any" ? "any" : request.preferredCondition.replace("_", " ")}.</p>
        <p>Methods: {request.preferredModes.length ? request.preferredModes.join(", ") : "any"}{request.maxBudget !== undefined ? ` · Budget up to ${request.currency} ${request.maxBudget.toFixed(2)}` : ""}{request.requiredDate ? ` · Needed by ${new Date(`${request.requiredDate}T00:00:00`).toLocaleDateString()}` : ""}</p>
        {request.notes && <p>{request.notes}</p>}
      </div>
      {request.status === "open" && (matches.length ? (
        <section>
          <SectionHeading title="Suggested listings" >A transparent keyword and preference score ranks these available items.</SectionHeading>
          <div className="matched-listings">{matches.map((match) => (
            <div className="matched-listing" key={match.listing.id}>
              <div className="match-relevance"><strong>{match.percentage}%</strong><span>match</span></div>
              <div><ListingCard listing={match.listing} /><ul className="match-reasons">{match.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul></div>
            </div>
          ))}</div>
        </section>
      ) : <EmptyState title="No matching listings yet." description="New available listings will be checked against this request automatically." action={<ButtonLink to="/marketplace" variant="secondary">Browse listings</ButtonLink>} />)}
    </PageFrame>
  );
}

export function MatchesPage() {
  const { session } = useSupabaseSession();
  const [wanted, setWanted] = useState<WantedRequest[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [matches, setMatches] = useState<ListingMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getWantedRequests()
      .then((requests) => {
        if (!active) return;
        const ownRequests = requests.filter((request) =>
          request.status === "open" && request.requesterId === session?.user.id,
        );
        setWanted(ownRequests);
        setSelectedId(ownRequests[0]?.id ?? "");
      })
      .catch((cause: unknown) => {
        if (active) setError(getErrorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [session?.user.id]);

  const selected = wanted.find((item) => item.id === selectedId);
  useEffect(() => {
    let active = true;
    setMatches([]);
    if (selected) {
      getListingMatches(selected)
        .then((results) => { if (active) setMatches(results); })
        .catch((cause: unknown) => { if (active) setError(getErrorMessage(cause)); });
    }
    return () => { active = false; };
  }, [selectedId, wanted]);

  if (loading) return <PageFrame><p className="async-state" role="status">Loading your matches…</p></PageFrame>;
  return (
    <PageFrame>
      <PageIntro title="A need meets a spare." description="Your open requests are compared with currently available student listings." />
      {error && <StatusNotice tone="warning">{error}</StatusNotice>}
      {wanted.length ? <>
        <div className="match-selector"><label htmlFor="match-post">Choose one of your open requests</label>
          <select id="match-post" value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>{wanted.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select>
        </div>
        {selected && <div className="match-summary"><span>{selected.category}</span><h2>{selected.title}</h2><p>{selected.details}</p></div>}
        {matches.length ? <div className="listing-grid">{matches.map((match) => (
          <div className="matched-listing" key={match.listing.id}>
            <div className="match-relevance"><strong>{match.percentage}%</strong><span>match</span></div>
            <div><ListingCard listing={match.listing} /><ul className="match-reasons">{match.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul></div>
          </div>
        ))}</div> : <EmptyState title="No close match yet." description="We'll check new listings as they become available." action={<ButtonLink to="/want-board/new">Post a request</ButtonLink>} />}
      </> : <EmptyState title="Start with a request." description="Post something you need and we will compare it with available listings." action={<ButtonLink to="/want-board/new">Post a request</ButtonLink>} />}
      <p className="sample-note">Scores use weighted category, keyword, budget, condition, transaction-method, and availability rules. No AI model is used.</p>
    </PageFrame>
  );
}

function ReviewAbuseReport({ reviewId }: { reviewId: string }) {
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await submitReport({ reviewId, reason: "abusive_review", details });
      setSubmitted(true);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <details className="trust-report">
      <summary>Report this review</summary>
      {submitted ? <p role="status">Thanks. Your report was sent to the moderation team.</p> : (
        <form className="editorial-form" onSubmit={submit}>
          <Field label="Why should this review be reviewed?" id={`review-report-${reviewId}`}>
            <textarea id={`review-report-${reviewId}`} rows={3} maxLength={2000} value={details} onChange={(event) => setDetails(event.target.value)} required />
          </Field>
          {error && <p className="form-result" role="alert">{error}</p>}
          <button className="button button-secondary" type="submit" disabled={submitting}>{submitting ? "Sending…" : "Send report"}</button>
        </form>
      )}
    </details>
  );
}

function getSemesterCampaignInput(formData: FormData): SemesterCampaignInput {
  const startsAt = new Date(String(formData.get("starts_at") ?? ""));
  const endsAt = new Date(String(formData.get("ends_at") ?? ""));
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) {
    throw new Error("Choose valid campaign dates, with the end after the start.");
  }
  return {
    title: String(formData.get("title") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
    location: String(formData.get("location") ?? "").trim() || null,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    status: String(formData.get("status") ?? "draft") as SemesterCampaignInput["status"],
  };
}

export function ProfilePage() {
  const [message, setMessage] = useState("");
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof getMyProfile>> | null>(null);
  const [activity, setActivity] = useState<Awaited<ReturnType<typeof getMyProfileActivity>> | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoPreview, setPhotoPreview] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { session } = useSupabaseSession();

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      try {
        let currentProfile = await getMyProfile();
        try {
          const uploadedPath = await uploadPendingProfilePhotoForCurrentUser();
          if (uploadedPath) currentProfile = await getMyProfile();
        } catch (photoError) {
          currentProfile = await getMyProfile();
          if (active) setMessage(`Your profile loaded, but the saved registration photo could not be fully processed: ${getErrorMessage(photoError)}`);
        }
        const [currentActivity, signedPhotoUrl] = await Promise.all([
          getMyProfileActivity(),
          currentProfile.avatar_path ? createProfilePhotoUrl(currentProfile.avatar_path) : Promise.resolve(""),
        ]);
        if (!active) return;
        setProfile(currentProfile);
        setActivity(currentActivity);
        setPhotoUrl(signedPhotoUrl);
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError));
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadProfile();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!photo) {
      setPhotoPreview("");
      return;
    }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function updateField<Key extends keyof EditableStudentProfile>(key: Key, value: EditableStudentProfile[Key]) {
    setProfile((current) => current ? { ...current, [key]: value } : current);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setMessage("");
    setSaving(true);
    let profileSaved = false;
    try {
      const editable: EditableStudentProfile = {
        full_name: profile.full_name,
        display_name: profile.display_name,
        department: profile.department,
        program: profile.program,
        academic_year: profile.academic_year,
        campus_info: profile.campus_info,
        biography: profile.biography,
      };
      await updateMyProfile(editable);
      profileSaved = true;
      if (photo) {
        await validateProfilePhoto(photo);
        const email = session?.user.email;
        const pendingPhoto = email ? await getPendingProfilePhoto(email) : null;
        await uploadMyProfilePhoto(photo);
        if (email && pendingPhoto) await deletePendingProfilePhoto(email);
      }
      const savedProfile = await getMyProfile();
      const signedPhotoUrl = savedProfile.avatar_path
        ? await createProfilePhotoUrl(savedProfile.avatar_path)
        : "";
      setProfile(savedProfile);
      setPhoto(null);
      setPhotoUrl(signedPhotoUrl);
      setMessage("Your profile has been saved.");
    } catch (saveError) {
      if (profileSaved) {
        try {
          const savedProfile = await getMyProfile();
          setProfile(savedProfile);
          setPhotoUrl(savedProfile.avatar_path ? await createProfilePhotoUrl(savedProfile.avatar_path) : "");
          setMessage(`Your profile details were saved, but the photo update was not fully completed: ${getErrorMessage(saveError)}`);
        } catch (refreshError) {
          setMessage(`${getErrorMessage(saveError)} The updated profile could not be reloaded: ${getErrorMessage(refreshError)}`);
        }
      } else {
        setMessage(getErrorMessage(saveError));
      }
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    setMessage("");
    try {
      const { error: signOutError } = await signOutStudent();
      if (signOutError) throw signOutError;
      navigate("/login", { replace: true });
    } catch (logoutError) {
      setMessage(getErrorMessage(logoutError));
    }
  }

  if (loading) return <PageFrame><p role="status">Loading your profile…</p></PageFrame>;
  if (error || !profile) return <PageFrame><StatusNotice tone="warning">{error || "Your student profile could not be loaded."}</StatusNotice></PageFrame>;

  return (
    <PageFrame className="profile-page">
      <PageIntro title="Your campus profile." description="Manage the details other verified students can see." action={<button className="button button-secondary" type="button" onClick={() => void logout()}>Sign out</button>} />
      <div className="profile-layout">
        <div className="profile-monogram">
          {(photoPreview || photoUrl)
            ? <img src={photoPreview || photoUrl} alt={`${profile.full_name}'s profile`} />
            : <span aria-hidden="true">{profile.full_name.trim().charAt(0).toUpperCase()}</span>}
        </div>
        <form className="editorial-form profile-form" onSubmit={submit}>
          <h2>Profile details</h2>
          <Field label="Full name" id="profile-name" required>
            <input id="profile-name" name="name" autoComplete="name" value={profile.full_name} onChange={(event) => updateField("full_name", event.target.value)} maxLength={80} required />
          </Field>
          <Field label="Department" id="profile-department">
            <input id="profile-department" value={profile.department ?? ""} onChange={(event) => updateField("department", event.target.value || null)} maxLength={120} />
          </Field>
          <Field label="Course or program" id="profile-program">
            <input id="profile-program" value={profile.program ?? ""} onChange={(event) => updateField("program", event.target.value || null)} maxLength={120} />
          </Field>
          <Field label="Academic year" id="profile-year">
            <input id="profile-year" value={profile.academic_year ?? ""} onChange={(event) => updateField("academic_year", event.target.value || null)} maxLength={40} />
          </Field>
          <Field label="Campus or hostel information" id="profile-campus" hint="Private to you; not shown on your public student profile.">
            <input id="profile-campus" value={profile.campus_info ?? ""} onChange={(event) => updateField("campus_info", event.target.value || null)} maxLength={160} />
          </Field>
          <Field label="Short biography" id="profile-bio">
            <textarea id="profile-bio" value={profile.biography ?? ""} onChange={(event) => updateField("biography", event.target.value || null)} maxLength={500} rows={4} />
          </Field>
          <Field label="Profile photo" id="profile-photo" hint="JPEG, PNG, or WebP; maximum 3 MB.">
            <input id="profile-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPhoto(event.currentTarget.files?.[0] ?? null)} />
          </Field>
          {photoPreview && <img className="profile-photo-preview" src={photoPreview} alt="Selected profile photo preview" />}
          <StatusNotice>Verified email status: {profile.verification_status}. Your university email, role, and verification state are never editable here.</StatusNotice>
          <button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Save profile"}</button>
          {message && <p className="form-result" role="status">{message}</p>}
        </form>
        <aside className="profile-privacy">
          <ShieldCheck size={22} />
          <h2>Profile activity</h2>
          {activity && <div className="profile-stats">
            <p><strong>{activity.listingCount}</strong><span>Listings</span></p>
            <p><strong>{activity.completedTransactions}</strong><span>Completed transactions</span></p>
            <p><strong>{activity.reuseScore}</strong><span>ReUse Score · completed exchanges</span></p>
            <p><strong>{activity.averageRating === null ? "—" : `${activity.averageRating}/5`}</strong><span>{activity.reviewCount} reviews</span></p>
          </div>}
          <h3>Recent listings</h3>
          {activity?.listings.length ? <ul className="profile-listings">{activity.listings.map((listing) => (
            <li key={listing.id}><span>{listing.title}</span><small>{listing.status}</small></li>
          ))}</ul> : <p>You have not listed any items yet.</p>}
          <h3>Recent reviews</h3>
          {activity?.reviews.length ? activity.reviews.map((review) => (
            <blockquote className="profile-review" key={review.id}>
              <p>{review.comment || "No written comment."}</p>
              <footer>{review.rating}/5 · {new Date(review.created_at).toLocaleDateString()}</footer>
              <ReviewAbuseReport reviewId={review.id} />
            </blockquote>
          )) : <p>No reviews yet. Reviews from completed exchanges will appear here.</p>}
          <p>Keep phone numbers, room numbers, and student IDs out of your public profile. Campus and hostel information stays private.</p>
        </aside>
      </div>
    </PageFrame>
  );
}

export function DashboardPage() {
  const { listings, savedIds, requests, wanted } = useReUse();
  const own = listings.filter((item) => item.owner === "You");
  return (
    <PageFrame>
      <PageIntro title="Your ReUseU desk." description="A clear view of your saved items, listings, and requests." action={<ButtonLink to="/listings/new"><Tag size={16} /> List an item</ButtonLink>} />
      <div className="dashboard-ledger">
        <div className="ledger-main">
          <SectionHeading title="Pick up where you left off." />
          <div className="dashboard-links">
            <DashboardLink to="/requests" label="Transaction requests" value={`${requests.length}`} detail="Requests in this browser preview" />
            <DashboardLink to="/saved" label="Saved items" value={`${savedIds.length}`} detail="Items you saved on this device" />
            <DashboardLink to="/want-board" label="Wanted posts" value={`${wanted.length}`} detail="Sample and local posts" />
          </div>
          <SectionHeading title="Your listings" action={<Link className="text-arrow" to="/listings/new">Add a listing <ArrowRight size={15} /></Link>} />
          {own.length ? <div className="owned-list">{own.map((listing) => <div className="owned-row" key={listing.id}>{listing.image ? <img src={listing.image} width="88" height="88" alt="" /> : <div className="owned-placeholder" aria-hidden="true"><Image size={20} /></div>}<div><h3>{listing.title}</h3><p>{listing.category} · {listing.availability}</p></div><Link to={`/listings/${listing.id}/edit`} aria-label={`Edit ${listing.title}`}><ChevronRight size={19} /></Link></div>)}</div> : <div className="dashboard-empty"><p>You have not added an item in this browser preview.</p><ButtonLink to="/listings/new" variant="secondary">Create a listing</ButtonLink></div>}
        </div>
        <aside className="dashboard-aside">
          <h2>Good to know</h2>
          <p>Demo activity stays in this browser. It is not visible to other students.</p>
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
  const { listings, savedIds } = useReUse();
  const saved = listings.filter((listing) => savedIds.includes(listing.id));
  return (
    <PageFrame>
      <PageIntro title="Keep a short list." description="Saved items stay in this browser preview for your next visit." />
      {saved.length ? <div className="listing-grid">{saved.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div> : <EmptyState title="Nothing saved yet." description="Use the bookmark on an item to keep it close while you compare." action={<PageSearchAction />} />}
    </PageFrame>
  );
}

export function RequestsPage() {
  const { listings, requests, updateRequest } = useReUse();
  const rows = requests.map((request) => ({ request, listing: listings.find((item) => item.id === request.listingId) })).filter((row) => row.listing);
  return (
    <PageFrame>
      <PageIntro title="Requests, in one place." description="See what you asked for and the decisions made on your listings." />
      {rows.length ? (
        <div className="request-table">
          <div className="request-table-head"><span>Item</span><span>Direction</span><span>Status</span><span>Actions</span></div>
          {rows.map(({ request, listing }) => (
            <div className="request-table-row" key={request.id}>
              <Link to={`/listing/${listing!.id}`} className="request-item"><img src={listing!.image} width="64" height="64" alt="" /><span>{listing!.title}<small>{listing!.category}</small></span></Link>
              <span>{request.direction}</span><span className="request-status">{request.status}</span>
              <span className="request-row-actions">
                {request.status === "Waiting for a reply" && <button className="text-button" type="button" onClick={() => updateRequest(request.id, "Cancelled")}>Cancel request</button>}
                {request.status === "Accepted" && <Link to={`/listing/${listing!.id}`}>View item</Link>}
              </span>
            </div>
          ))}
        </div>
      ) : <EmptyState title="No requests yet." description="When you ask about an item, its status will appear here." action={<PageSearchAction />} />}
      <p className="sample-note">Status changes are stored in this browser preview. No student is contacted.</p>
    </PageFrame>
  );
}

export function NotificationsPage() {
  const [notifications, setNotifications] = useState<Awaited<ReturnType<typeof getMyNotifications>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getMyNotifications()
      .then((rows) => { if (active) setNotifications(rows); })
      .catch((cause: unknown) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function markRead(id: string) {
    setError("");
    try {
      await markNotificationRead(id);
      setNotifications((current) => current.map((notification) =>
        notification.id === id ? { ...notification, read_at: new Date().toISOString() } : notification,
      ));
      window.dispatchEvent(new Event("reuseu-notifications-updated"));
    } catch (cause) {
      setError(getErrorMessage(cause));
    }
  }

  function notificationCopy(eventType: string, payload: unknown): {
    title: string;
    description: string;
    wantedRequestId?: string;
    campaignId?: string;
  } {
    const data = payload && typeof payload === "object" && !Array.isArray(payload)
      ? payload as Record<string, unknown>
      : {};
    const wantedTitle = typeof data.wanted_title === "string" ? data.wanted_title : "a student request";
    const listingTitle = typeof data.listing_title === "string" ? data.listing_title : "a campus listing";
    const wantedRequestId = typeof data.wanted_request_id === "string" ? data.wanted_request_id : undefined;
    const campaignId = typeof data.campaign_id === "string" ? data.campaign_id : undefined;
    if (eventType === "campaign_update") {
      return {
        title: typeof data.title === "string" ? data.title : "A campus announcement",
        description: typeof data.message === "string" ? data.message : "There is an update from your campus.",
        campaignId,
      };
    }
    if (eventType === "wanted_request_match") {
      return { title: "A request may fit your listing", description: `Someone is looking for “${wantedTitle}”.`, wantedRequestId };
    }
    if (eventType === "wanted_listing_match") {
      return { title: "A listing may fit your request", description: `“${listingTitle}” may be relevant to what you need.`, wantedRequestId };
    }
    const titles: Record<string, string> = {
      transaction_requested: "A student requested your item",
      transaction_accepted: "Your request was accepted",
      transaction_rejected: "A request was rejected",
      transaction_declined: "A request was declined",
      transaction_cancelled: "A request was cancelled",
      transaction_expired: "A request expired",
      transaction_completed: "A handoff was completed",
      review_received: "You received a new review",
    };
    const description = eventType === "review_received" && typeof data.rating === "number"
      ? `A student left you a ${data.rating}-star review.`
      : "Open the related page to see the latest details.";
    return { title: titles[eventType] ?? "A ReUseU update", description, wantedRequestId };
  }

  return (
    <PageFrame>
      <PageIntro title="A note from your campus." description="Request updates and possible matches appear here." />
      {error && <StatusNotice tone="warning">{error}</StatusNotice>}
      {loading ? <p className="async-state" role="status">Loading notifications…</p> : notifications.length ? <div className="notice-list">{notifications.map((notification) => {
        const copy = notificationCopy(notification.event_type, notification.payload);
        return <article className={`notice-row${notification.read_at ? " is-read" : ""}`} key={notification.id}>
          <div className="notice-copy"><h2>{copy.title}</h2><p>{copy.description}</p>
            <div className="notification-links">
              {notification.listing_id && <Link to={`/listing/${notification.listing_id}`}>View listing</Link>}
              {copy.wantedRequestId && <Link to={`/want-board/${copy.wantedRequestId}`}>View wanted request</Link>}
              {copy.campaignId && <Link to={`/semester-switch?campaign=${encodeURIComponent(copy.campaignId)}`}>View campaign</Link>}
              {notification.transaction_request_id && <Link to="/requests">View transaction</Link>}
            </div>
          </div>
          <div className="notice-actions">{!notification.read_at && <span className="notice-unread">Unread</span>}<button type="button" className="text-button" onClick={() => void markRead(notification.id)} disabled={Boolean(notification.read_at)}>{notification.read_at ? "Read" : "Mark as read"}</button></div>
        </article>
      })}</div> : <EmptyState title="You are all caught up." description="New requests and listing matches will appear here." />}
    </PageFrame>
  );
}

export function ScorePage() {
  const [dashboard, setDashboard] = useState<Awaited<ReturnType<typeof getMyReuseDashboard>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getMyReuseDashboard()
      .then((result) => { if (active) setDashboard(result); })
      .catch((cause: unknown) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function formatSavings(amountMinor: number, currency: string): string {
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amountMinor / 100);
    } catch {
      return `${(amountMinor / 100).toFixed(2)} ${currency}`;
    }
  }

  const activityLabels: Record<string, string> = {
    sale_completed: "Purchase completed",
    donation_completed: "Donation completed",
    lending_handoff_completed: "Borrow or lend completed",
    exchange_completed: "Exchange completed",
  };

  return (
    <PageFrame>
      <PageIntro title="Your reuse, counted fairly." description="ReUse Score rewards confirmed handoffs, never the number of listings created." />
      {error && <StatusNotice tone="warning">{error}</StatusNotice>}
      {loading ? <p className="async-state" role="status">Calculating verified activity…</p> : <>
        <div className="score-feature">
          <div className="score-mark"><Leaf size={31} strokeWidth={1.3} aria-hidden="true" /></div>
          <div>
            <p className="score-status">{dashboard?.score ? `Campus rank #${dashboard.score.campus_rank}` : "Verified completed activity only"}</p>
            <h2>{dashboard?.score?.score ?? 0} ReUse points</h2>
            <p>{dashboard?.score?.items_reused ?? 0} items reused across {dashboard?.score?.successful_transactions ?? 0} mutually confirmed transactions.</p>
          </div>
        </div>
        <div className="dashboard-links score-metrics">
          <div className="dashboard-link-row"><div><h3>Donations given</h3><p>Completed donation handoffs</p></div><strong>{dashboard?.score?.donations ?? 0}</strong></div>
          <div className="dashboard-link-row"><div><h3>Borrowing</h3><p>Completed lending handoffs as borrower</p></div><strong>{dashboard?.score?.borrowing_transactions ?? 0}</strong></div>
          <div className="dashboard-link-row"><div><h3>Lending</h3><p>Completed lending handoffs as lender</p></div><strong>{dashboard?.score?.lending_transactions ?? 0}</strong></div>
          <div className="dashboard-link-row"><div><h3>Exchanges</h3><p>Completed exchange handoffs</p></div><strong>{dashboard?.score?.exchanges ?? 0}</strong></div>
        </div>
        <section className="score-rules">
          <SectionHeading title="Estimated money saved" />
          {dashboard?.savingsTotals.length ? <div className="savings-totals">{dashboard.savingsTotals.map((total) => (
            <article className="savings-total" key={total.currency}>
              <strong>{formatSavings(total.amountMinor, total.currency)}</strong>
              <span>{total.transactionCount} transactions with estimates · {total.currency}</span>
            </article>
          ))}</div> : <EmptyState title="No savings estimate yet." description="Savings appear only when a completed transaction has a currency and a student-provided replacement value." />}
          <p>Sale estimates use replacement value minus the asking price. Donation and borrowing estimates use the listing owner’s stated replacement value. Values are estimates, not confirmed cash savings; currencies are kept separate.</p>
        </section>
      </>}
      <section className="score-rules">
        <SectionHeading title="How points are calculated." />
        <div className="score-rule-list">
          <div><span>+10</span><h3>Every completed transaction</h3><p>Both participants must confirm the handoff.</p></div>
          <div><span>+5</span><h3>Donation</h3><p>Extra points go to the student donating the item.</p></div>
          <div><span>+5</span><h3>Exchange</h3><p>Both participants receive the exchange bonus.</p></div>
          <div><span>+3</span><h3>Lending or borrowing</h3><p>Both lender and borrower receive the handoff bonus.</p></div>
        </div>
        <StatusNotice>Each completed listing can award points once per participant. Pending, rejected, cancelled, expired, and merely published listings earn no points. Campaign participation is shown separately from this activity formula.</StatusNotice>
      </section>
      <section className="score-rules">
        <SectionHeading title="Your contribution history" />
        {dashboard?.history.length ? <ol className="contribution-history">{dashboard.history.map((entry) => (
          <li key={entry.id}>
            <div><strong>{activityLabels[entry.activity_type] ?? "Reuse completed"}</strong><span>{entry.listing_title} · {entry.category_name}</span></div>
            <div><strong>+{entry.points} points</strong><span>{entry.participant_role === "owner" ? "Shared by you" : "Received by you"} · {new Date(entry.created_at).toLocaleDateString()}</span></div>
          </li>
        ))}</ol> : !loading && <EmptyState title="Nothing to score yet." description="Your history will include real transactions after both students confirm a handoff." />}
      </section>
      <section className="leaderboard-preview">
        <div><h2>Campus ranking</h2><p>Ranks are based on verified completed activity using the published formula above.</p></div>
        {dashboard?.leaderboard.length ? <ol className="reuse-leaderboard">{dashboard.leaderboard.map((student) => (
          <li key={student.profile_id} className={student.profile_id === dashboard.score?.profile_id ? "is-current-student" : ""}>
            <span>#{student.campus_rank}</span><strong>{student.full_name}{student.profile_id === dashboard.score?.profile_id ? " (you)" : ""}</strong><span>{student.score} points</span>
          </li>
        ))}</ol> : !loading && <EmptyState title="No campus activity yet." description="The ranking starts when a completed reuse transaction is recorded." />}
      </section>
    </PageFrame>
  );
}

export function SemesterSwitchPage() {
  const [campaignParams] = useSearchParams();
  const requestedCampaignId = campaignParams.get("campaign") ?? "";
  const [campaigns, setCampaigns] = useState<Awaited<ReturnType<typeof getVisibleSemesterCampaigns>>>([]);
  const [selectedId, setSelectedId] = useState("");
  const [dashboard, setDashboard] = useState<Awaited<ReturnType<typeof getSemesterCampaignDashboard>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [campaignLoading, setCampaignLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getVisibleSemesterCampaigns()
      .then((rows) => {
        if (!active) return;
        setCampaigns(rows);
        const now = Date.now();
        const current = rows.find((campaign) =>
          campaign.status === "active"
          && new Date(campaign.starts_at).getTime() <= now
          && new Date(campaign.ends_at).getTime() >= now,
        );
        setSelectedId(
          rows.find((campaign) => campaign.id === requestedCampaignId)?.id
          ?? current?.id
          ?? rows[0]?.id
          ?? "",
        );
      })
      .catch((cause: unknown) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [requestedCampaignId]);

  useEffect(() => {
    if (!selectedId) {
      setDashboard(null);
      return;
    }
    let active = true;
    setCampaignLoading(true);
    getSemesterCampaignDashboard(selectedId)
      .then((result) => { if (active) setDashboard(result); })
      .catch((cause: unknown) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setCampaignLoading(false); });
    return () => { active = false; };
  }, [selectedId]);

  const now = Date.now();
  const campaignIsOpen = dashboard?.campaign.status === "active"
    && new Date(dashboard.campaign.starts_at).getTime() <= now
    && new Date(dashboard.campaign.ends_at).getTime() >= now;
  const stats = dashboard?.summary;

  return (
    <PageFrame className="semester-page">
      {error && <StatusNotice tone="warning">{error}</StatusNotice>}
      <section className="semester-hero">
        <div className="semester-copy">
          <p className="profile-kicker"><Sprout size={15} /> Campus reuse campaign</p>
          <h1>Leave less behind. Pass more forward.</h1>
          <p className="lead">Share unused books, equipment, stationery, and hostel resources so another student can use them next semester.</p>
          {dashboard && <p className="campaign-date"><MapPin size={15} /> {dashboard.campaign.location || "Campus handoff details to be confirmed"} · {new Date(dashboard.campaign.starts_at).toLocaleDateString()} – {new Date(dashboard.campaign.ends_at).toLocaleDateString()}</p>}
          {dashboard && campaignIsOpen && <div className="hero-actions"><ButtonLink to={`/listings/new?campaign=${encodeURIComponent(dashboard.campaign.id)}`}>List an item for this campaign</ButtonLink><ButtonLink to="/want-board" variant="secondary">Find something you need</ButtonLink></div>}
          {dashboard && !campaignIsOpen && <StatusNotice>{dashboard.campaign.status === "completed" ? "This campaign has ended. Its confirmed reuse contributions remain available below." : "This campaign is scheduled. Listing participation opens on the campaign start date."}</StatusNotice>}
          {!dashboard && !loading && <ButtonLink to="/impact" variant="secondary">View campus sustainability data</ButtonLink>}
        </div>
        <div className="semester-object"><img src={`${import.meta.env.BASE_URL}images/old-books-01-1920.jpg`} width="2400" height="2466" alt="A stack of books that could be passed on to another student" /></div>
      </section>
      {loading ? <p className="async-state" role="status">Loading campaign details…</p> : campaigns.length > 1 && (
        <div className="match-selector"><label htmlFor="semester-campaign">Choose a campaign</label>
          <select id="semester-campaign" value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
            {campaigns.map((campaign) => <option key={campaign.id} value={campaign.id}>{campaign.title} · {campaign.status}</option>)}
          </select>
        </div>
      )}
      {!loading && campaigns.length === 0 && !error && <EmptyState title="No Semester Switch campaign is scheduled." description="Campaign dates and details will appear here once an administrator configures a campaign." />}
      {dashboard && <>
        <section className="campaign-stat-grid" aria-label="Campaign participation">
          <article><strong>{stats?.items_shared ?? 0}</strong><span>items reused</span></article>
          <article><strong>{stats?.participating_students ?? 0}</strong><span>students participating</span></article>
          <article><strong>{stats?.donations ?? 0}</strong><span>donations completed</span></article>
          <article><strong>{stats?.borrowing_transactions ?? 0}</strong><span>borrow/lend handoffs</span></article>
        </section>
        {error && <StatusNotice tone="warning">{error}</StatusNotice>}
        {campaignLoading ? <p className="async-state" role="status">Loading confirmed campaign activity…</p> : <>
          <section className="campaign-content-section">
            <SectionHeading title="Items shared during this campaign" />
            {dashboard.items.length ? <div className="campaign-items">{dashboard.items.map((item) => (
              <article key={item.listing_id}>
                <span>{item.category_name} · {item.mode}</span>
                <h3>{item.title}</h3>
                <p>Handoff confirmed {new Date(item.completed_at).toLocaleDateString()}</p>
                {item.estimated_weight_kg !== null && <small>Estimated weight: {item.estimated_weight_kg} kg · user provided</small>}
              </article>
            ))}</div> : <EmptyState title="No completed campaign handoffs yet." description="Only items with a mutually confirmed transaction during the campaign are counted here." />}
          </section>
          <section className="campaign-content-section">
            <SectionHeading title="Student contributions" />
            {dashboard.leaderboard.length ? <ol className="reuse-leaderboard">{dashboard.leaderboard.map((student) => (
              <li key={student.profile_id}>
                <span>#{student.campaign_rank}</span><strong>{student.full_name}</strong><span>{student.items_shared} items · {student.points} points</span>
              </li>
            ))}</ol> : <EmptyState title="The campaign leaderboard is waiting." description="Contributions appear after completed handoffs; publishing a listing does not count." />}
          </section>
        </>}
      </>}
      <section className="semester-checklist">
        <h2>A safe, useful pass-on.</h2>
        <ul><li>List the condition and included parts accurately.</li><li>Arrange the handoff at a public campus location.</li><li>For a loan, agree on return timing together.</li></ul>
        <p>Campaign totals count completed database transactions only, not listings or pending requests.</p>
      </section>
    </PageFrame>
  );
}

export function ImpactPage() {
  const [dashboard, setDashboard] = useState<Awaited<ReturnType<typeof getCampusSustainabilityDashboard>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getCampusSustainabilityDashboard()
      .then((result) => { if (active) setDashboard(result); })
      .catch((cause: unknown) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function formatSavings(amountMinor: number, currency: string): string {
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amountMinor / 100);
    } catch {
      return `${(amountMinor / 100).toFixed(2)} ${currency}`;
    }
  }

  const summary = dashboard?.summary;
  const maxCategoryCount = Math.max(0, ...dashboard?.categories.map((category) => category.items_reused) ?? []);

  return (
    <PageFrame>
      <PageIntro title="Campus sustainability, counted honestly." description="Every total comes from completed student transactions. Estimates are labeled, and no carbon impact is inferred." action={<ButtonLink to="/semester-switch" variant="secondary">Open Semester Switch</ButtonLink>} />
      {error && <StatusNotice tone="warning">{error}</StatusNotice>}
      {loading ? <p className="async-state" role="status">Loading campus activity…</p> : <>
        <section className="impact-metric-grid" aria-label="Verified reuse metrics">
          <article><strong>{summary?.successful_transactions ?? 0}</strong><span>completed transactions</span></article>
          <article><strong>{summary?.items_reused ?? 0}</strong><span>items reused</span></article>
          <article><strong>{summary?.donations ?? 0}</strong><span>donations</span></article>
          <article><strong>{summary?.borrowing_transactions ?? 0}</strong><span>borrow/lend handoffs</span></article>
          <article><strong>{summary?.exchanges ?? 0}</strong><span>exchanges</span></article>
          <article><strong>{summary?.participating_students ?? 0}</strong><span>participating students</span></article>
        </section>
        <div className="impact-ledger">
          <section className="impact-panel">
            <SectionHeading title="Estimated student savings" />
            {dashboard?.savings.length ? dashboard.savings.map((saving) => (
              <div className="savings-total" key={saving.currency}>
                <strong>{formatSavings(saving.estimated_savings_minor, saving.currency)}</strong>
                <span>{saving.transactions_with_estimates} completed transactions · {saving.currency} · estimate</span>
              </div>
            )) : <EmptyState title="No savings estimates available." description="Amounts are shown only when completed listings include a student-provided replacement value and currency." />}
            <p>Sale estimates use replacement value minus asking price; donation and borrowing use the stated replacement value. Different currencies are not combined.</p>
          </section>
          <section className="impact-panel">
            <SectionHeading title="Popular reuse categories" />
            {dashboard?.categories.length ? <ol className="category-activity">{dashboard.categories.map((category) => (
              <li key={category.category_id}>
                <div><strong>{category.category_name}</strong><span>{category.items_reused} reused</span></div>
                <span className="category-activity-bar"><span style={{ width: `${maxCategoryCount ? Math.max(2, category.items_reused / maxCategoryCount * 100) : 0}%` }} /></span>
              </li>
            ))}</ol> : <EmptyState title="No category activity yet." description="Categories are ranked when items have completed handoffs." />}
          </section>
        </div>
        <section className="impact-section">
          <SectionHeading title="Semester-wise activity" />
          {dashboard?.semesters.length ? <div className="semester-activity-grid">{dashboard.semesters.map((semester) => (
            <article key={`${semester.calendar_year}-${semester.semester}`}>
              <h3>{semester.semester} {semester.calendar_year}</h3>
              <p>{semester.completed_transactions} handoffs · {semester.participating_students} students</p>
              <span>{semester.donations} donations · {semester.borrowing_transactions} borrow/lend · {semester.exchanges} exchanges</span>
            </article>
          ))}</div> : <EmptyState title="No semester activity yet." description="Semester totals appear after real handoffs are completed." />}
        </section>
        <section className="impact-section">
          <SectionHeading title="Participation leaderboard" />
          {dashboard?.leaderboard.length ? <ol className="reuse-leaderboard">{dashboard.leaderboard.map((student) => (
            <li key={student.profile_id}>
              <span>#{student.campus_rank}</span><strong>{student.full_name}</strong><span>{student.successful_transactions} completed · {student.score} points</span>
            </li>
          ))}</ol> : <EmptyState title="No campus participation yet." description="The leaderboard is based on the verified ReUse Score formula." />}
        </section>
        <section className="impact-note">
          <Sprout size={19} />
          <p>{summary?.estimated_weight_kg ? `${summary.estimated_weight_kg} kg is the total of optional student-entered item weights, not a measured environmental saving.` : "No item weights have been provided. Weight and carbon savings are not inferred from category or transaction type."}</p>
        </section>
      </>}
    </PageFrame>
  );
}

export function AdminPage() {
  const [tab, setTab] = useState("Reports");
  const [reports, setReports] = useState<Awaited<ReturnType<typeof getOpenReports>>>([]);
  const [campaigns, setCampaigns] = useState<Awaited<ReturnType<typeof getAdminSemesterCampaigns>>>([]);
  const [loading, setLoading] = useState(true);
  const [campaignLoading, setCampaignLoading] = useState(true);
  const [actingId, setActingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [announcementCount, setAnnouncementCount] = useState<number | null>(null);
  const [campaignActing, setCampaignActing] = useState(false);
  const [campaignActingId, setCampaignActingId] = useState("");
  const tabs = ["Reports", "Campaign announcements", "Semester Switch"];

  async function loadReports() {
    setReports(await getOpenReports());
  }

  useEffect(() => {
    let active = true;
    loadReports()
      .catch((cause: unknown) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function loadCampaigns() {
    setCampaigns(await getAdminSemesterCampaigns());
  }

  useEffect(() => {
    let active = true;
    loadCampaigns()
      .catch((cause: unknown) => { if (active) setError(getErrorMessage(cause)); })
      .finally(() => { if (active) setCampaignLoading(false); });
    return () => { active = false; };
  }, []);

  async function handleReportReview(event: FormEvent<HTMLFormElement>, reportId: string) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setActingId(reportId);
    setError("");
    setNotice("");
    try {
      await reviewReport(
        reportId,
        String(formData.get("status")) as "in_review" | "actioned" | "dismissed",
        String(formData.get("reason") ?? ""),
      );
      await loadReports();
      setNotice("Report status and moderation note saved.");
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setActingId("");
    }
  }

  async function handleAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError("");
    setNotice("");
    setAnnouncementCount(null);
    try {
      const count = await announceCampaign(
        String(formData.get("title") ?? ""),
        String(formData.get("message") ?? ""),
      );
      setAnnouncementCount(count);
      setNotice(`Announcement sent to ${count} verified students.`);
      form.reset();
    } catch (cause) {
      setError(getErrorMessage(cause));
    }
  }

  async function handleCampaignCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError("");
    setNotice("");
    setCampaignActing(true);
    try {
      await createSemesterCampaign(getSemesterCampaignInput(new FormData(form)));
      form.reset();
      await loadCampaigns();
      setNotice("Semester Switch campaign created.");
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setCampaignActing(false);
    }
  }

  async function handleCampaignUpdate(event: FormEvent<HTMLFormElement>, campaignId: string) {
    event.preventDefault();
    setError("");
    setNotice("");
    setCampaignActingId(campaignId);
    try {
      await updateSemesterCampaign(campaignId, getSemesterCampaignInput(new FormData(event.currentTarget)));
      await loadCampaigns();
      setNotice("Campaign configuration saved.");
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setCampaignActingId("");
    }
  }

  function toDateTimeLocal(value: string): string {
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  }

  return (
    <PageFrame className="admin-page">
      <PageIntro title="Keep the exchange in good shape." description="A moderator workspace for reports, listings, and member support." />
      {error && <StatusNotice tone="warning">{error}</StatusNotice>}
      {notice && <StatusNotice tone="success">{notice}</StatusNotice>}
      <div className="admin-toolbar"><div className="tab-list" role="tablist" aria-label="Admin sections">{tabs.map((item) => <button key={item} type="button" role="tab" aria-selected={tab === item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{item}</button>)}</div></div>
      <section className="admin-queue">
        {tab === "Reports" ? <>
          <div className="admin-queue-head"><div><h2>Reports queue</h2><p>Only authorized administrators can review reports.</p></div><span className="queue-status">{reports.length} open</span></div>
          {loading ? <p className="async-state" role="status">Loading reports…</p> : reports.length ? (
            <div className="request-list">{reports.map((report) => <article className="request-list-card" key={report.id}>
              <h3>{report.reason.replace(/_/g, " ")}</h3>
              <p>Reported {report.listing_id ? "listing" : report.review_id ? "review" : "student"}: <strong>{report.targetTitle ?? report.targetName}</strong></p>
              {report.targetReview && <blockquote className="profile-review">
                <p>{report.targetReview.comment || "No written comment."}</p>
                <footer>{report.targetReview.rating}/5</footer>
              </blockquote>}
              {report.details && <p>{report.details}</p>}
              <p>{new Date(report.created_at).toLocaleString()} · {report.status.replace("_", " ")}</p>
              <form className="editorial-form" onSubmit={(event) => void handleReportReview(event, report.id)}>
                <Field label="Action" id={`report-status-${report.id}`}>
                  <select name="status" defaultValue="in_review">
                    <option value="in_review">Start review</option>
                    <option value="actioned">Action taken</option>
                    <option value="dismissed">Dismiss report</option>
                  </select>
                </Field>
                <Field label="Moderator note" id={`report-reason-${report.id}`}>
                  <textarea name="reason" rows={2} minLength={1} maxLength={1000} required placeholder="Record the reason for this action." />
                </Field>
                <button className="button button-secondary" type="submit" disabled={actingId === report.id}>{actingId === report.id ? "Saving…" : "Save review"}</button>
              </form>
            </article>)}</div>
          ) : !error ? <EmptyState title="No open reports." description="New listing and student reports will appear here for administrator review." /> : null}
        </> : tab === "Campaign announcements" ? <>
          <div className="admin-queue-head"><div><h2>Campaign announcement</h2><p>Send a persistent in-app notice to verified students.</p></div></div>
          <form className="editorial-form" onSubmit={(event) => void handleAnnouncement(event)}>
            <Field label="Announcement title" id="campaign-title"><input id="campaign-title" name="title" maxLength={120} required /></Field>
            <Field label="Message" id="campaign-message"><textarea id="campaign-message" name="message" rows={5} maxLength={1000} required /></Field>
            <button className="button button-primary" type="submit">Send announcement</button>
          </form>
          {announcementCount !== null && <p className="fine-print">{announcementCount} notification records created.</p>}
        </> : <>
          <div className="admin-queue-head"><div><h2>Semester Switch campaigns</h2><p>Configure dates, handoff locations, and campaign visibility.</p></div></div>
          <form className="editorial-form admin-campaign-form" onSubmit={(event) => void handleCampaignCreate(event)}>
            <h3>Create a campaign</h3>
            <Field label="Campaign title" id="new-campaign-title"><input id="new-campaign-title" name="title" maxLength={120} required /></Field>
            <Field label="Description" id="new-campaign-description"><textarea id="new-campaign-description" name="description" rows={3} maxLength={3000} required /></Field>
            <Field label="Campus location (optional)" id="new-campaign-location"><input id="new-campaign-location" name="location" maxLength={240} /></Field>
            <div className="field-pair">
              <Field label="Starts" id="new-campaign-start"><input id="new-campaign-start" name="starts_at" type="datetime-local" required /></Field>
              <Field label="Ends" id="new-campaign-end"><input id="new-campaign-end" name="ends_at" type="datetime-local" required /></Field>
            </div>
            <Field label="Visibility" id="new-campaign-status"><select id="new-campaign-status" name="status" defaultValue="draft"><option value="draft">Draft</option><option value="active">Published</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></Field>
            <button className="button button-primary" type="submit" disabled={campaignActing}>{campaignActing ? "Creating…" : "Create campaign"}</button>
          </form>
          {campaignLoading ? <p className="async-state" role="status">Loading campaign settings…</p> : campaigns.length ? (
            <div className="admin-campaign-list">{campaigns.map((campaign) => <form className="editorial-form admin-campaign-form" key={campaign.id} onSubmit={(event) => void handleCampaignUpdate(event, campaign.id)}>
              <h3>{campaign.title}</h3>
              <Field label="Campaign title" id={`campaign-title-${campaign.id}`}><input id={`campaign-title-${campaign.id}`} name="title" defaultValue={campaign.title} maxLength={120} required /></Field>
              <Field label="Description" id={`campaign-description-${campaign.id}`}><textarea id={`campaign-description-${campaign.id}`} name="description" rows={3} defaultValue={campaign.description} maxLength={3000} required /></Field>
              <Field label="Campus location (optional)" id={`campaign-location-${campaign.id}`}><input id={`campaign-location-${campaign.id}`} name="location" defaultValue={campaign.location ?? ""} maxLength={240} /></Field>
              <div className="field-pair">
                <Field label="Starts" id={`campaign-start-${campaign.id}`}><input id={`campaign-start-${campaign.id}`} name="starts_at" type="datetime-local" defaultValue={toDateTimeLocal(campaign.starts_at)} required /></Field>
                <Field label="Ends" id={`campaign-end-${campaign.id}`}><input id={`campaign-end-${campaign.id}`} name="ends_at" type="datetime-local" defaultValue={toDateTimeLocal(campaign.ends_at)} required /></Field>
              </div>
              <Field label="Status" id={`campaign-status-${campaign.id}`}><select id={`campaign-status-${campaign.id}`} name="status" defaultValue={campaign.status}><option value="draft">Draft</option><option value="active">Published</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></Field>
              <button className="button button-secondary" type="submit" disabled={campaignActingId === campaign.id}>{campaignActingId === campaign.id ? "Saving…" : "Save campaign"}</button>
            </form>)}</div>
          ) : !error ? <EmptyState title="No campaigns configured." description="Create a Semester Switch campaign above to publish dates, details, and a listing call to action." /> : null}
        </>}
      </section>
      <section className="admin-guard"><ShieldCheck size={20} /><p>Report access, moderation actions, and announcements are enforced by administrator-only database functions.</p></section>
    </PageFrame>
  );
}

export function NotFoundPage() {
  return <PageFrame><EmptyState title="This page isn't here." description="Return to the marketplace or start from the home page." action={<ButtonLink to="/">Go to ReUseU</ButtonLink>} /></PageFrame>;
}
