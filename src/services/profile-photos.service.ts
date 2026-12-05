import { requireSupabaseClient } from "../lib/supabase";
import { deletePendingProfilePhoto, getPendingProfilePhoto } from "./pending-profile-photo.service";

export const PROFILE_PHOTO_BUCKET = "profile-photos";
export const MAX_PROFILE_PHOTO_BYTES = 3 * 1024 * 1024;

const imageSignatures: Record<string, (bytes: Uint8Array) => boolean> = {
  "image/jpeg": (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  "image/png": (bytes) => bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10",
  "image/webp": (bytes) => String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP",
};

export async function validateProfilePhoto(file: File): Promise<void> {
  if (file.size === 0 || file.size > MAX_PROFILE_PHOTO_BYTES) {
    throw new Error("Choose a profile photo that is 3 MB or smaller.");
  }
  const validateSignature = imageSignatures[file.type];
  if (!validateSignature) throw new Error("Use a JPEG, PNG, or WebP profile photo.");
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!validateSignature(bytes)) throw new Error("The file contents do not match its image type.");
}

export async function uploadMyProfilePhoto(file: File): Promise<string> {
  await validateProfilePhoto(file);
  const client = requireSupabaseClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user || !user.email_confirmed_at) {
    throw new Error("Verify your university email before uploading a profile photo.");
  }

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("avatar_path, verification_status")
    .eq("id", user.id)
    .single();
  if (profileError) throw profileError;
  if (profile.verification_status !== "verified") {
    throw new Error("Only verified students can upload a profile photo.");
  }

  const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
  const storagePath = `${user.id}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await client.storage.from(PROFILE_PHOTO_BUCKET).upload(storagePath, file, {
    contentType: file.type,
    upsert: false,
  });
  if (uploadError) throw uploadError;

  const { error: updateError } = await client
    .from("profiles")
    .update({ avatar_path: storagePath })
    .eq("id", user.id);
  if (updateError) {
    const { error: cleanupError } = await client.storage.from(PROFILE_PHOTO_BUCKET).remove([storagePath]);
    if (cleanupError) {
      throw new Error(`The profile photo could not be saved (${updateError.message}); uploaded file cleanup also failed (${cleanupError.message}).`);
    }
    throw updateError;
  }

  if (profile.avatar_path) {
    const { error: cleanupError } = await client.storage.from(PROFILE_PHOTO_BUCKET).remove([profile.avatar_path]);
    if (cleanupError) {
      throw new Error(`The new photo was saved, but the previous photo could not be removed (${cleanupError.message}).`);
    }
  }
  return storagePath;
}

export async function uploadPendingProfilePhotoForCurrentUser(): Promise<string | null> {
  const client = requireSupabaseClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error) throw error;
  if (!user?.email) return null;

  const file = await getPendingProfilePhoto(user.email);
  if (!file) return null;
  const path = await uploadMyProfilePhoto(file);
  await deletePendingProfilePhoto(user.email);
  return path;
}

export async function createProfilePhotoUrl(storagePath: string): Promise<string> {
  const { data, error } = await requireSupabaseClient()
    .storage.from(PROFILE_PHOTO_BUCKET)
    .createSignedUrl(storagePath, 60 * 60);
  if (error) throw error;
  return data.signedUrl;
}
