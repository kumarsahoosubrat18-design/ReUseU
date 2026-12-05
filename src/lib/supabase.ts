import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { environment } from "../config/environment";
import type { Database } from "../types/database.types";

let client: SupabaseClient<Database> | undefined;

export function getSupabaseClient(): SupabaseClient<Database> | null {
  const config = environment.supabase;
  if (!config) return null;

  if (!client) {
    client = createClient<Database>(config.url, config.anonKey, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
      },
    });
  }

  return client;
}

export function requireSupabaseClient(): SupabaseClient<Database> {
  const configuredClient = getSupabaseClient();
  if (!configuredClient) {
    throw new Error("Supabase is not configured. Copy .env.example to .env.local and add the public project URL and anon key.");
  }
  return configuredClient;
}
