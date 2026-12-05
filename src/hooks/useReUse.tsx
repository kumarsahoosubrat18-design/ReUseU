import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { seedListings, seedNotices, seedWanted } from "../data/seed";
import type { DemoRequest, Listing, Notice, WantedPost } from "../types/app";

type AppState = {
  listings: Listing[];
  savedIds: string[];
  wanted: WantedPost[];
  notices: Notice[];
  requests: DemoRequest[];
  storageWarning: boolean;
  addListing: (listing: Listing) => void;
  updateListing: (listing: Listing) => void;
  toggleSaved: (id: string) => void;
  addWanted: (post: WantedPost) => void;
  addRequest: (request: DemoRequest) => void;
  updateRequest: (id: string, status: DemoRequest["status"]) => void;
  markNoticeRead: (id: string) => void;
};

const ReUseContext = createContext<AppState | null>(null);

function useStoredState<T>(key: string, initialValue: T, onStorageError: (failed: boolean) => void) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved ? (JSON.parse(saved) as T) : initialValue;
    } catch {
      onStorageError(true);
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      onStorageError(true);
    }
  }, [key, value, onStorageError]);

  return [value, setValue] as const;
}

export function ReUseProvider({ children }: { children: ReactNode }) {
  const [storageWarning, setStorageWarning] = useState(false);
  const [listings, setListings] = useStoredState<Listing[]>("reuseu-listings", seedListings, setStorageWarning);
  const [savedIds, setSavedIds] = useStoredState<string[]>("reuseu-saved", [], setStorageWarning);
  const [wanted, setWanted] = useStoredState<WantedPost[]>("reuseu-wanted", seedWanted, setStorageWarning);
  const [notices, setNotices] = useStoredState<Notice[]>("reuseu-notices", seedNotices, setStorageWarning);
  const [requests, setRequests] = useStoredState<DemoRequest[]>("reuseu-requests", [], setStorageWarning);

  const value = useMemo<AppState>(
    () => ({
      listings,
      savedIds,
      wanted,
      notices,
      requests,
      storageWarning,
      addListing: (listing) => setListings((current) => [listing, ...current]),
      updateListing: (listing) =>
        setListings((current) => current.map((item) => (item.id === listing.id ? listing : item))),
      toggleSaved: (id) =>
        setSavedIds((current) =>
          current.includes(id) ? current.filter((savedId) => savedId !== id) : [id, ...current],
        ),
      addWanted: (post) => setWanted((current) => [post, ...current]),
      addRequest: (request) => setRequests((current) => [request, ...current]),
      updateRequest: (id, status) =>
        setRequests((current) => current.map((request) => (request.id === id ? { ...request, status } : request))),
      markNoticeRead: (id) =>
        setNotices((current) => current.map((notice) => (notice.id === id ? { ...notice, read: true } : notice))),
    }),
    [listings, savedIds, wanted, notices, requests, storageWarning, setListings, setSavedIds, setWanted, setNotices, setRequests],
  );

  return <ReUseContext.Provider value={value}>{children}</ReUseContext.Provider>;
}

export function useReUse() {
  const context = useContext(ReUseContext);
  if (!context) throw new Error("useReUse must be used within ReUseProvider");
  return context;
}
