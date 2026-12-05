const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? "";

if (Boolean(supabaseUrl) !== Boolean(supabaseAnonKey)) {
  throw new Error("Set both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable Supabase.");
}

if (supabaseUrl) {
  try {
    new URL(supabaseUrl);
  } catch {
    throw new Error("VITE_SUPABASE_URL must be a valid absolute URL.");
  }
}

export const environment = Object.freeze({
  supabase: supabaseUrl && supabaseAnonKey
    ? Object.freeze({ url: supabaseUrl, anonKey: supabaseAnonKey })
    : null,
  isSupabaseConfigured: Boolean(supabaseUrl && supabaseAnonKey),
});
