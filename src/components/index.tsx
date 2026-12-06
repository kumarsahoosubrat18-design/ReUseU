import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowDown, ArrowRight, Bell, Bookmark, Check, ChevronDown, CircleHelp, Heart, Leaf,
  Image as ImageIcon, Menu, Plus, Search, ShieldCheck, SlidersHorizontal, X,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useReUse } from "../hooks/useReUse";
import { useSupabaseSession } from "../hooks/useSupabaseSession";
import { isBackendConfigured } from "../services/auth.service";
import { getUnreadNotificationCount } from "../services/notifications.service";
import type { Listing } from "../types/app";

export function SiteShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { notices, storageWarning } = useReUse();
  const { session } = useSupabaseSession();
  const location = useLocation();
  const backendConfigured = isBackendConfigured();
  const [unread, setUnread] = useState(backendConfigured ? 0 : notices.filter((notice) => !notice.read).length);
  const [notificationError, setNotificationError] = useState("");

  useEffect(() => {
    if (!session?.user.id) {
      setUnread(backendConfigured ? 0 : notices.filter((notice) => !notice.read).length);
      setNotificationError("");
      return;
    }

    let active = true;
    async function refreshCount() {
      try {
        const count = await getUnreadNotificationCount();
        if (active) {
          setUnread(count);
          setNotificationError("");
        }
      } catch (error) {
        if (active) setNotificationError(error instanceof Error ? error.message : "Notification count could not be loaded.");
      }
    }
    const handleNotificationUpdate = () => { void refreshCount(); };
    void refreshCount();
    window.addEventListener("reuseu-notifications-updated", handleNotificationUpdate);
    return () => {
      active = false;
      window.removeEventListener("reuseu-notifications-updated", handleNotificationUpdate);
    };
  }, [session?.user.id, location.pathname, backendConfigured, notices]);

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="demo-ribbon">
        <span>{backendConfigured ? "Live marketplace" : "Backend setup needed"}</span>
        <p>{backendConfigured ? "Listings, wanted requests, matches, and notifications use Supabase." : "Marketplace features need Supabase configuration. Sample content is preview only."}</p>
        <Link to="/marketplace">Explore listings <ArrowRight size={14} aria-hidden="true" /></Link>
      </div>
      {storageWarning && <p className="storage-warning" role="status">Browser storage is unavailable. Changes may not remain after you leave.</p>}
      <header className="site-header">
        <div className="header-inner container">
          <Link className="wordmark" to="/" aria-label="ReUseU home">
            <span>ReUse</span><span className="wordmark-u">U</span>
          </Link>
          <nav className="primary-nav" aria-label="Main navigation">
            <NavLink to="/marketplace">Marketplace</NavLink>
            <NavLink to="/want-board">Want board</NavLink>
            <NavLink to="/semester-switch">Semester Switch</NavLink>
          </nav>
          <div className="header-actions">
            <Link className="header-icon-link" to="/saved" aria-label="Saved items">
              <Bookmark size={18} aria-hidden="true" /><span>Saved</span>
            </Link>
            <Link className="header-icon-link notification-link" to="/notifications" aria-label={`Notifications, ${unread} unread`}>
              <Bell size={18} aria-hidden="true" /><span>Updates</span>
              {unread > 0 && <span className="count-badge">{unread}</span>}
              {notificationError && <span className="notification-count-error" role="status" title={notificationError}>Count unavailable</span>}
            </Link>
            <Link className="header-icon-link header-signin" to={session ? "/profile" : "/login"}>{session ? "Your profile" : "Sign in"}</Link>
            <details className="space-menu">
              <summary aria-label="Open student pages">Your space <ChevronDown size={15} aria-hidden="true" /></summary>
              <div className="space-menu-panel">
                    <Link to="/dashboard" onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}>Dashboard</Link>
                    <Link to="/profile" onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}>Profile</Link>
                    <Link to="/requests" onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}>Requests</Link>
                    <Link to="/matches" onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}>Matches</Link>
                    <Link to="/score" onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}>ReUse Score</Link>
                    <Link to="/impact" onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}>Impact</Link>
                    <Link to="/admin" onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}>Admin preview</Link>
              </div>
            </details>
            <Link className="header-create" to="/listings/new"><Plus size={16} aria-hidden="true" /> List an item</Link>
            <button className="mobile-menu-toggle icon-button" type="button" aria-expanded={mobileOpen} aria-label={mobileOpen ? "Close navigation" : "Open navigation"} onClick={() => setMobileOpen((open) => !open)}>
              {mobileOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>
        {mobileOpen && (
          <nav className="mobile-nav container" aria-label="Mobile navigation">
            <NavLink onClick={() => setMobileOpen(false)} to="/marketplace">Marketplace</NavLink>
            <NavLink onClick={() => setMobileOpen(false)} to="/want-board">Want board</NavLink>
            <NavLink onClick={() => setMobileOpen(false)} to="/matches">Matches</NavLink>
            <NavLink onClick={() => setMobileOpen(false)} to="/dashboard">Dashboard</NavLink>
            <NavLink onClick={() => setMobileOpen(false)} to="/profile">Profile</NavLink>
            <NavLink onClick={() => setMobileOpen(false)} to="/semester-switch">Semester Switch</NavLink>
            <NavLink onClick={() => setMobileOpen(false)} to="/impact">Sustainability</NavLink>
            <NavLink onClick={() => setMobileOpen(false)} to="/admin">Admin preview</NavLink>
            <NavLink onClick={() => setMobileOpen(false)} to="/login">Sign in</NavLink>
            <NavLink onClick={() => setMobileOpen(false)} to="/register">Create account</NavLink>
          </nav>
        )}
      </header>
      <div key={location.pathname} id="main-content">
        <Outlet />
      </div>
      <SiteFooter />
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-main">
        <div className="footer-signoff">
          <Link className="wordmark footer-wordmark" to="/" aria-label="ReUseU home">
            <span>ReUse</span><span className="wordmark-u">U</span>
          </Link>
          <p>Good things deserve another student.</p>
        </div>
        <div className="footer-links">
          <div><h2>Find something</h2><Link to="/marketplace">Marketplace</Link><Link to="/want-board">Want board</Link><Link to="/matches">Matches</Link></div>
          <div><h2>Pass it on</h2><Link to="/listings/new">List an item</Link><Link to="/semester-switch">Semester Switch</Link><Link to="/impact">Impact</Link></div>
          <div><h2>Your account</h2><Link to="/login">Sign in</Link><Link to="/register">Create account</Link><Link to="/profile">Profile</Link><Link to="/requests">Requests</Link><Link to="/notifications">Notifications</Link></div>
        </div>
      </div>
      <div className="container footer-bottom">
        <p>ReUseU · student-powered circular exchange</p>
        <p>Marketplace and Want Board data use Supabase; impact and semester-switch tools remain previews.</p>
      </div>
      <p className="container photo-credits" data-credits>
        Photographs: <a href="https://commons.wikimedia.org/wiki/File:Old_Books_01.JPG" target="_blank" rel="noreferrer">Ch. Maderthoner (CC0)</a>,{" "}
        <a href="https://commons.wikimedia.org/wiki/File:Texas_Instruments_Longines_Symphonette_Calculator_1st_version.jpg" target="_blank" rel="noreferrer">Mister rf (CC BY-SA 4.0)</a>,{" "}
        <a href="https://commons.wikimedia.org/wiki/File:Suitcase_BW_2025-08-17_14-54-11.jpg" target="_blank" rel="noreferrer">Berthold Werner (CC BY-SA 4.0)</a>,{" "}
        Wikimedia Commons.
      </p>
    </footer>
  );
}

export function PageIntro({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="page-intro">
      <div><h1>{title}</h1><p className="lead">{description}</p></div>
      {action && <div className="page-intro-action">{action}</div>}
    </div>
  );
}

export function SectionHeading({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="section-heading">
      <div><h2>{title}</h2>{children && <p>{children}</p>}</div>
      {action}
    </div>
  );
}

export function ButtonLink({ to, children, variant = "primary", className = "" }: { to: string; children: ReactNode; variant?: "primary" | "secondary" | "text"; className?: string }) {
  return <Link className={`button button-${variant} ${className}`} to={to}>{children}</Link>;
}

export function ListingCard({
  listing,
  compact = false,
  priority = false,
  isSaved,
  isSaving = false,
  onToggleSaved,
}: {
  listing: Listing;
  compact?: boolean;
  priority?: boolean;
  isSaved?: boolean;
  isSaving?: boolean;
  onToggleSaved?: (listingId: string) => void;
}) {
  const { savedIds, toggleSaved } = useReUse();
  const saved = isSaved ?? savedIds.includes(listing.id);
  const price = listing.mode === "Free"
    ? "Free"
    : listing.mode === "Lend"
      ? "Borrow"
      : listing.mode === "Exchange"
        ? "Exchange"
        : formatListingPrice(listing.price ?? 0, listing.currency);
  return (
    <article className={`listing-card${compact ? " listing-card-compact" : ""}`}>
      <div className="listing-photo">
        <Link to={`/listing/${listing.id}`} aria-label={`View ${listing.title}`}>
          {listing.image ? <img src={listing.image} width={listing.imageWidth} height={listing.imageHeight} alt={listing.imageAlt ?? ""} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} /> : <span className="listing-placeholder"><ImageIcon size={28} aria-hidden="true" /><span>No photo added</span></span>}
        </Link>
        <span className={`mode-label mode-${listing.mode.toLowerCase()}`}>{listing.mode}</span>
        <button className={`save-button${saved ? " is-saved" : ""}`} type="button" disabled={isSaving} aria-label={saved ? `Remove ${listing.title} from saved items` : `Save ${listing.title}`} aria-pressed={saved} onClick={() => onToggleSaved ? onToggleSaved(listing.id) : toggleSaved(listing.id)}>
          <Heart size={18} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
        </button>
      </div>
      <div className="listing-card-copy">
        <div className="listing-overline"><span>{listing.category}</span><span>{listing.condition}</span></div>
        <div className="listing-title-row">
          <h3><Link to={`/listing/${listing.id}`}>{listing.title}</Link></h3>
          <strong>{price}</strong>
        </div>
        <div className="listing-card-foot">
          <span><ShieldCheck size={14} aria-hidden="true" /> {listing.owner}</span>
          <span>{listing.availability}</span>
        </div>
      </div>
    </article>
  );
}

function formatListingPrice(amount: number, currency?: string): string {
  if (!currency) return `$${amount.toFixed(2)}`;
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function Field({ label, id, required, hint, error, children }: { label: string; id: string; required?: boolean; hint?: string; error?: string; children?: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}{required && <span className="required-word"> (required)</span>}</label>
      {children}
      <span className={`field-help${error ? " field-error" : ""}`} id={`${id}-help`} aria-live="polite">{error || hint || ""}</span>
    </div>
  );
}

export function SearchBar({ initialValue = "", onSearch, large = false }: { initialValue?: string; onSearch: (value: string) => void; large?: boolean }) {
  const [value, setValue] = useState(initialValue);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(value.trim());
  }
  return (
    <form className={`search-bar${large ? " search-bar-large" : ""}`} role="search" onSubmit={submit}>
      <label className="visually-hidden" htmlFor={large ? "hero-search" : "catalog-search"}>Search items</label>
      <Search size={20} aria-hidden="true" />
      <input id={large ? "hero-search" : "catalog-search"} name="q" type="search" placeholder="Try “calculator” or “textbooks”" defaultValue={initialValue} onChange={(event) => setValue(event.target.value)} />
      <button className="button button-primary" type="submit">Search</button>
    </form>
  );
}

export function StatusNotice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "success" | "warning" }) {
  return <div className={`status-notice status-${tone}`} role="status"><CircleHelp size={17} aria-hidden="true" /><p>{children}</p></div>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="empty-state"><div className="empty-rule" aria-hidden="true" /><h2>{title}</h2><p>{description}</p>{action}</div>;
}

export function FilterStrip({ children }: { children: ReactNode }) {
  return <div className="filter-strip"><SlidersHorizontal size={16} aria-hidden="true" /><span>Filter</span>{children}</div>;
}

export function InlineAction({ to, children }: { to: string; children: ReactNode }) {
  return <Link className="inline-action" to={to}>{children}<ArrowRight size={16} aria-hidden="true" /></Link>;
}

export function NumberedList({ items }: { items: string[] }) {
  return <ol className="numbered-list">{items.map((item, index) => <li key={item}><span>{index + 1}</span><p>{item}</p></li>)}</ol>;
}

export function CategoriesRow({ items, selected, onSelect }: { items: string[]; selected: string; onSelect: (item: string) => void }) {
  return <div className="category-row" aria-label="Browse categories">{items.map((item) => <button key={item} type="button" className={`category-chip${selected === item ? " selected" : ""}`} aria-pressed={selected === item} onClick={() => onSelect(item)}>{item}</button>)}</div>;
}

export function ModeGlyph({ mode }: { mode: string }) {
  return <span className="mode-glyph">{mode === "Free" ? <Leaf size={16} aria-hidden="true" /> : mode === "Lend" ? <ArrowDown size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}</span>;
}

export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return <fieldset className="form-section"><legend>{title}</legend>{children}</fieldset>;
}

export function PageSearchAction({ to = "/marketplace" }: { to?: string }) {
  return <ButtonLink to={to} variant="secondary"><Search size={16} aria-hidden="true" /> Browse items</ButtonLink>;
}

