import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowRight, BadgeCheck, Check, ChevronRight, CircleHelp, HandHeart, Image, Leaf, MapPin,
  Search, ShieldCheck, Sparkles, Sprout, Tag,
} from "lucide-react";
import {
  Link, useNavigate, useParams, useSearchParams,
} from "react-router-dom";
import {
  ButtonLink, CategoriesRow, EmptyState, Field, FilterStrip, FormSection,
  InlineAction, ListingCard, NumberedList, PageIntro, PageSearchAction, SearchBar,
  SectionHeading, StatusNotice,
} from "./components";
import { categories } from "./data";
import { useReUse } from "./state";
import type { DemoRequest, ExchangeMode, Listing, WantedPost } from "./types";

function PageFrame({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <main className={`page-frame container ${className}`}>{children}</main>;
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
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("Your details are valid for this preview. Registration is not connected, so no account was created.");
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
        <StatusNotice>Preview only. Connect campus-approved verification before accepting registrations.</StatusNotice>
        <Field label="Full name" id="register-name" required><input id="register-name" name="name" autoComplete="name" required /></Field>
        <Field label="University email" id="register-email" required hint="Use the address approved by your university."><input id="register-email" name="email" type="email" autoComplete="email" required /></Field>
        <Field label="Password" id="register-password" required hint="Use at least 8 characters."><input id="register-password" name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
        <button className="button button-primary button-wide" type="submit">Create account</button>
        {message && <p className="form-result" role="status">{message}</p>}
        <p className="form-switch">Already joined? <Link to="/login">Sign in</Link></p>
      </form>
    </PageFrame>
  );
}

export function LoginPage() {
  const [message, setMessage] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("Sign-in is not connected in this preview. No credentials were sent.");
  }
  return (
    <PageFrame className="auth-page">
      <div className="auth-copy">
        <h1>Welcome back to the exchange.</h1>
        <p className="lead">Pick up where your campus community left off.</p>
        <Link className="text-arrow" to="/marketplace">Browse without signing in <ArrowRight size={16} /></Link>
      </div>
      <form className="editorial-form auth-form" onSubmit={submit}>
        <h2>Sign in</h2>
        <StatusNotice>Authentication is not connected. This form will not send your details.</StatusNotice>
        <Field label="University email" id="login-email" required><input id="login-email" name="email" type="email" autoComplete="email" required /></Field>
        <Field label="Password" id="login-password" required><input id="login-password" name="password" type="password" autoComplete="current-password" required /></Field>
        <button className="button button-primary button-wide" type="submit">Sign in</button>
        {message && <p className="form-result" role="status">{message}</p>}
        <p className="form-switch"><Link to="/verify">Need to verify your email?</Link></p>
        <p className="form-switch">New to ReUseU? <Link to="/register">Create an account</Link></p>
      </form>
    </PageFrame>
  );
}

export function VerificationPage() {
  const [message, setMessage] = useState("");
  return (
    <PageFrame className="verify-page">
      <div className="verification-seal"><BadgeCheck size={36} strokeWidth={1.4} aria-hidden="true" /></div>
      <h1>One campus, verified.</h1>
      <p className="lead">Verification keeps ReUseU within the university community.</p>
      <div className="verification-card">
        <h2>Check your university email</h2>
        <p>Enter the address used to register. The email check is a preview only until an approved identity provider is connected.</p>
        <form className="inline-form" onSubmit={(event) => { event.preventDefault(); setMessage("Email verification is not connected. No message was sent."); }}>
          <Field label="University email" id="verify-email" required><input id="verify-email" name="email" type="email" autoComplete="email" required /></Field>
          <button className="button button-primary" type="submit">Check email</button>
        </form>
        {message && <p className="form-result" role="status">{message}</p>}
        <Link to="/register" className="text-arrow">Back to registration <ArrowRight size={16} /></Link>
      </div>
      <p className="fine-print"><CircleHelp size={15} /> Eligibility rules are set by each participating university.</p>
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
  const { wanted } = useReUse();
  return (
    <PageFrame>
      <PageIntro title="What are you looking for?" description="The Want Board lets students ask for a useful item before buying new." action={<ButtonLink to="/want-board/new"><Search size={16} /> Post a request</ButtonLink>} />
      <div className="want-intro-band"><p>Looking for something?</p><h2>Ask once. Let the campus answer.</h2><ButtonLink to="/want-board/new" variant="secondary">Write a wanted post <ArrowRight size={16} /></ButtonLink></div>
      <div className="want-list">
        {wanted.map((post) => <WantedRow key={post.id} post={post} />)}
      </div>
      <p className="sample-note">Sample wanted posts illustrate the board. Student posts will appear here when connected.</p>
    </PageFrame>
  );
}

function WantedRow({ post }: { post: WantedPost }) {
  return (
    <article className="wanted-row">
      <div className="wanted-category">{post.category}</div>
      <div><h2>{post.title}</h2><p>{post.details}</p></div>
      <div className="wanted-meta"><span>{post.mode}</span><Link to="/matches">See possible matches <ArrowRight size={15} /></Link></div>
    </article>
  );
}

export function WantFormPage() {
  const navigate = useNavigate();
  const { addWanted } = useReUse();
  const [message, setMessage] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const post: WantedPost = {
      id: `wanted-${Date.now()}`,
      title: String(data.get("title")).trim(),
      category: String(data.get("category")),
      details: String(data.get("details")).trim(),
      mode: String(data.get("mode")),
    };
    addWanted(post);
    setMessage("Saved in this browser preview. Other students cannot see it yet.");
    window.setTimeout(() => navigate("/want-board"), 1300);
  }
  return (
    <PageFrame className="form-page">
      <PageIntro title="Put the need out there." description="A good request gives other students enough to respond." />
      <form className="editorial-form wanted-form" onSubmit={submit}>
        <Field label="What are you looking for?" id="wanted-title" required><input id="wanted-title" name="title" maxLength={90} required /></Field>
        <Field label="Category" id="wanted-category" required><select id="wanted-category" name="category" required>{categories.slice(1).map((category) => <option key={category}>{category}</option>)}</select></Field>
        <Field label="How could someone help?" id="wanted-mode" required><select id="wanted-mode" name="mode" required><option>Any way</option><option>Sale</option><option>Donation</option><option>Lending</option><option>Exchange</option></select></Field>
        <Field label="Details" id="wanted-details" required hint="Share size, course, timing, or other useful details.">
          <textarea id="wanted-details" name="details" rows={5} maxLength={900} required />
        </Field>
        <StatusNotice>Wanted posts are stored locally in this preview, not published.</StatusNotice>
        <button className="button button-primary" type="submit">Save wanted post</button>
        {message && <p className="form-result" role="status">{message}</p>}
      </form>
    </PageFrame>
  );
}

export function MatchesPage() {
  const { listings, wanted } = useReUse();
  const [selected, setSelected] = useState(wanted[0]?.id ?? "");
  const post = wanted.find((item) => item.id === selected);
  const matched = post ? listings.filter((listing) => listing.category === post.category || post.title.toLowerCase().includes(listing.category.toLowerCase().replace(/s$/, ""))) : [];
  return (
    <PageFrame>
      <PageIntro title="A need meets a spare." description="Compare wanted posts with the listings already in the preview." />
      <div className="match-selector">
        <label htmlFor="match-post">Choose a wanted post</label>
        <select id="match-post" value={selected} onChange={(event) => setSelected(event.target.value)}>{wanted.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select>
      </div>
      {post && <div className="match-summary"><span>{post.category}</span><h2>{post.title}</h2><p>{post.details}</p></div>}
      {matched.length ? (
        <><SectionHeading title="Possible listings" /><div className="listing-grid">{matched.map((listing) => <ListingCard key={listing.id} listing={listing} />)}</div></>
      ) : (
        <EmptyState title="No close match in this preview." description="A different category or a real campus listing may fit. Keep the request on the Want Board." action={<ButtonLink to="/want-board">Back to Want Board</ButtonLink>} />
      )}
      <p className="sample-note">Matches are category-based examples, not personalized recommendations.</p>
    </PageFrame>
  );
}

export function ProfilePage() {
  const [message, setMessage] = useState("");
  const [displayName, setDisplayName] = useState("");
  useEffect(() => {
    try {
      const savedName = localStorage.getItem("reuseu-display-name");
      if (savedName) setDisplayName(savedName);
    } catch {
      setMessage("Browser storage is unavailable. The profile cannot be loaded or saved.");
    }
  }, []);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      localStorage.setItem("reuseu-display-name", displayName.trim());
      setMessage("Saved on this device only. Profile changes are not synced.");
    } catch {
      setMessage("The profile could not be saved in this browser. Check local storage access and try again.");
    }
  }
  return (
    <PageFrame className="profile-page">
      <PageIntro title="Your campus profile." description="Choose what other students see when they view your listings." />
      <div className="profile-layout">
        <div className="profile-monogram" aria-hidden="true">{displayName.trim().charAt(0).toUpperCase() || "R"}</div>
        <form className="editorial-form profile-form" onSubmit={submit}>
          <h2>Profile details</h2>
          <Field label="Display name" id="profile-name" required hint="Your name is not shared from this preview.">
            <input id="profile-name" name="name" autoComplete="name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={60} required />
          </Field>
          <Field label="University" id="profile-campus" hint="Your university is not connected yet.">
            <input id="profile-campus" name="campus" value="Campus not connected" readOnly />
          </Field>
          <StatusNotice>Verification status is unavailable until campus identity is connected.</StatusNotice>
          <button className="button button-primary" type="submit">Save profile</button>
          {message && <p className="form-result" role="status">{message}</p>}
        </form>
        <aside className="profile-privacy"><ShieldCheck size={22} /><h2>Only share what helps.</h2><p>Keep phone numbers, room numbers, and student IDs out of your public profile.</p></aside>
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
  const { notices, markNoticeRead } = useReUse();
  return (
    <PageFrame>
      <PageIntro title="A note from your campus." description="Request updates and useful reminders appear here." />
      {notices.length ? <div className="notice-list">{notices.map((notice) => (
        <article className={`notice-row${notice.read ? " is-read" : ""}`} key={notice.id}>
          <div className="notice-copy"><h2>{notice.title}</h2><p>{notice.description}</p></div>
          <div className="notice-actions">{!notice.read && <span className="notice-unread">Unread</span>}<button type="button" className="text-button" onClick={() => markNoticeRead(notice.id)} disabled={notice.read}>{notice.read ? "Read" : "Mark as read"}</button></div>
        </article>
      ))}</div> : <EmptyState title="You are all caught up." description="New request and listing updates will appear here." />}
      <p className="sample-note">Preview notifications are examples and are not delivered by email.</p>
    </PageFrame>
  );
}

export function ScorePage() {
  return (
    <PageFrame>
      <PageIntro title="A little credit for passing things on." description="ReUse Score is a proposed way to recognize helpful campus activity." />
      <div className="score-feature">
        <div className="score-mark"><Leaf size={31} strokeWidth={1.3} aria-hidden="true" /></div>
        <div><p className="score-status">Not calculated</p><h2>Your score starts with a fair rulebook.</h2><p>Scoring and leaderboard rules need campus approval before anyone is ranked.</p></div>
      </div>
      <section className="score-rules">
        <SectionHeading title="What the score could recognize." />
        <div className="score-rule-list">
          <div><span>01</span><h3>Completed exchanges</h3><p>Only confirmed handoffs, not listing volume.</p></div>
          <div><span>02</span><h3>Useful contributions</h3><p>Donation, lending, and exchange may count differently.</p></div>
          <div><span>03</span><h3>Fair participation</h3><p>Rules should avoid rewarding high-value sales alone.</p></div>
        </div>
        <StatusNotice>These are design principles, not an active scoring formula.</StatusNotice>
      </section>
      <section className="leaderboard-preview">
        <div><h2>Campus leaderboard</h2><p>Ranking is paused until scoring, consent, and privacy rules are approved.</p></div>
        <EmptyState title="No leaderboard data." description="No student scores are collected in this preview." />
      </section>
    </PageFrame>
  );
}

export function SemesterSwitchPage() {
  return (
    <PageFrame className="semester-page">
      <section className="semester-hero">
        <div className="semester-copy">
          <h1>Leave less behind. Pass more forward.</h1>
          <p className="lead">Semester Switch helps students hand useful things on when the term turns.</p>
          <div className="hero-actions"><ButtonLink to="/listings/new">List something useful</ButtonLink><ButtonLink to="/want-board" variant="secondary">Find what you need</ButtonLink></div>
          <p className="campaign-date"><MapPin size={15} /> Dates and campus handoff points are set by each university.</p>
        </div>
        <div className="semester-object"><img src={`${import.meta.env.BASE_URL}images/old-books-01-1920.jpg`} width="2400" height="2466" alt="A stack of books that could be passed on to another student" /></div>
      </section>
      <section className="semester-plan">
        <SectionHeading title="A simple pass-on." />
        <NumberedList items={[
          "Mark an item available, with its condition and terms.",
          "Respond to a request and agree on the handoff.",
          "Close the listing when the item has found its next student.",
        ]} />
      </section>
      <section className="semester-checklist">
        <h2>Before you hand it over.</h2>
        <ul><li>Remove personal notes, files, and account details.</li><li>Agree on a safe public meeting place.</li><li>For a loan, set a return date together.</li></ul>
        <p>Campaign dates, locations, and collection rules are not configured in this preview.</p>
      </section>
    </PageFrame>
  );
}

export function ImpactPage() {
  return (
    <PageFrame>
      <PageIntro title="Measure what really moved." description="Sustainability reporting should follow verified exchanges, not estimates dressed as facts." />
      <div className="impact-ledger">
        <div className="impact-empty">
          <Sprout size={31} strokeWidth={1.4} aria-hidden="true" />
          <h2>No verified impact data yet.</h2>
          <p>Completed exchanges, an approved calculation method, and campus data are required before ReUseU can report impact.</p>
          <span>Data source not connected</span>
        </div>
        <div className="impact-method">
          <h2>What needs to be true.</h2>
          <div className="method-row"><span>01</span><p>A completed exchange is confirmed by its participants.</p></div>
          <div className="method-row"><span>02</span><p>A university approves the method behind any environmental estimate.</p></div>
          <div className="method-row"><span>03</span><p>Reports use aggregated data and explain their limits.</p></div>
        </div>
      </div>
      <div className="impact-note"><Leaf size={19} /><p>Until those conditions are met, the dashboard shows no carbon, waste, or savings totals.</p></div>
    </PageFrame>
  );
}

export function AdminPage() {
  const [tab, setTab] = useState("Reports");
  const tabs = ["Reports", "Listings", "Members"];
  return (
    <PageFrame className="admin-page">
      <PageIntro title="Keep the exchange in good shape." description="A moderator workspace for reports, listings, and member support." />
      <StatusNotice tone="warning">Admin access is not connected. These controls do not change real accounts or listings.</StatusNotice>
      <div className="admin-toolbar"><div className="tab-list" role="tablist" aria-label="Admin sections">{tabs.map((item) => <button key={item} type="button" role="tab" aria-selected={tab === item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{item}</button>)}</div><button className="button button-secondary" type="button" disabled title="Admin service is not connected">Export report</button></div>
      <section className="admin-queue">
        <div className="admin-queue-head"><div><h2>{tab} queue</h2><p>Restricted to authorized university moderators.</p></div><span className="queue-status">Unavailable</span></div>
        <EmptyState title={`No ${tab.toLowerCase()} data is connected.`} description="Connect the approved moderation service to load real records. No sample student data is shown here." />
      </section>
      <section className="admin-guard"><ShieldCheck size={20} /><p>Moderator roles must be assigned by a trusted administrator and enforced by the database.</p></section>
    </PageFrame>
  );
}

export function NotFoundPage() {
  return <PageFrame><EmptyState title="This page isn't here." description="Return to the marketplace or start from the home page." action={<ButtonLink to="/">Go to ReUseU</ButtonLink>} /></PageFrame>;
}
