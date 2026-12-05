const DATABASE_NAME = "reuseu-pending-profile-photos";
const STORE_NAME = "photos";
const PHOTO_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type PendingPhoto = {
  email: string;
  file: File;
  storedAt: number;
};

function openPhotoDatabase(): Promise<IDBDatabase> {
  if (!("indexedDB" in window)) {
    return Promise.reject(new Error("This browser cannot temporarily save a profile photo. You can upload it after email verification."));
  }

  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: "email" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("The browser could not open temporary photo storage."));
    request.onblocked = () => reject(new Error("Temporary photo storage is blocked by another browser tab."));
  });
}

export async function savePendingProfilePhoto(email: string, file: File): Promise<void> {
  const database = await openPhotoDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put({
      email: email.trim().toLowerCase(),
      file,
      storedAt: Date.now(),
    } satisfies PendingPhoto);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("The profile photo could not be saved temporarily."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Temporary photo storage was interrupted."));
  }).finally(() => database.close());
}

export async function getPendingProfilePhoto(email: string): Promise<File | null> {
  const database = await openPhotoDatabase();
  try {
    const record = await new Promise<PendingPhoto | undefined>((resolve, reject) => {
      const request = database.transaction(STORE_NAME, "readonly")
        .objectStore(STORE_NAME)
        .get(email.trim().toLowerCase());
      request.onsuccess = () => resolve(request.result as PendingPhoto | undefined);
      request.onerror = () => reject(request.error ?? new Error("The pending profile photo could not be read."));
    });
    if (!record) return null;
    if (Date.now() - record.storedAt > PHOTO_TTL_MS) {
      await deletePendingProfilePhoto(email);
      return null;
    }
    return record.file;
  } finally {
    database.close();
  }
}

export async function deletePendingProfilePhoto(email: string): Promise<void> {
  const database = await openPhotoDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(email.trim().toLowerCase());
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("The temporary profile photo could not be removed."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Temporary photo cleanup was interrupted."));
  }).finally(() => database.close());
}
