import { requireSupabaseClient } from "../lib/supabase";

export const LISTING_IMAGE_BUCKET = "listing-images";
export const MAX_LISTING_IMAGE_BYTES = 5 * 1024 * 1024;

const imageSignatures: Record<string, (bytes: Uint8Array) => boolean> = {
  "image/jpeg": (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  "image/png": (bytes) => bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10",
  "image/webp": (bytes) => String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP",
};

export async function validateListingImage(file: File): Promise<void> {
  if (file.size === 0 || file.size > MAX_LISTING_IMAGE_BYTES) {
    throw new Error("Choose an image that is 5 MB or smaller.");
  }

  const validateSignature = imageSignatures[file.type];
  if (!validateSignature) {
    throw new Error("Use a JPEG, PNG, or WebP image.");
  }

  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!validateSignature(bytes)) {
    throw new Error("The file contents do not match its image type.");
  }
}

export async function uploadListingImage(
  listingId: string,
  file: File,
  altText: string,
  sortOrder = 0,
): Promise<string> {
  await validateListingImage(file);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(listingId)) {
    throw new Error("A valid listing ID is required before uploading its image.");
  }
  const normalizedAltText = altText.trim();
  if (normalizedAltText.length < 1 || normalizedAltText.length > 240) {
    throw new Error("Add alternative text between 1 and 240 characters.");
  }

  const client = requireSupabaseClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Sign in with a verified student account before uploading an image.");

  const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
  const storagePath = `${user.id}/${listingId}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await client.storage.from(LISTING_IMAGE_BUCKET).upload(storagePath, file, {
    contentType: file.type,
    upsert: false,
  });
  if (uploadError) throw uploadError;

  const { error: metadataError } = await client.from("listing_images").insert({
    listing_id: listingId,
    storage_path: storagePath,
    alt_text: normalizedAltText,
    sort_order: sortOrder,
  });
  if (metadataError) {
    const { error: cleanupError } = await client.storage.from(LISTING_IMAGE_BUCKET).remove([storagePath]);
    if (cleanupError) {
      throw new Error(`Image metadata could not be saved (${metadataError.message}); uploaded file cleanup also failed (${cleanupError.message}).`);
    }
    throw metadataError;
  }

  return storagePath;
}

export async function createListingImageUrl(storagePath: string): Promise<string> {
  const { data, error } = await requireSupabaseClient()
    .storage.from(LISTING_IMAGE_BUCKET)
    .createSignedUrl(storagePath, 60 * 60);
  if (error) throw error;
  return data.signedUrl;
}

export async function removeListingImage(storagePath: string): Promise<void> {
  const client = requireSupabaseClient();
  const { data: image, error: readError } = await client
    .from("listing_images")
    .select("id")
    .eq("storage_path", storagePath)
    .maybeSingle();
  if (readError) throw readError;

  if (image) {
    const { error: deleteMetadataError } = await client
      .from("listing_images")
      .delete()
      .eq("id", image.id);
    if (deleteMetadataError) throw deleteMetadataError;
  }

  const { error: deleteFileError } = await client
    .storage.from(LISTING_IMAGE_BUCKET)
    .remove([storagePath]);
  if (deleteFileError) throw deleteFileError;
}
