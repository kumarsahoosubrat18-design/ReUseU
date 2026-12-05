import type { AuthError, Session, User } from "@supabase/supabase-js";
import { getSupabaseClient, requireSupabaseClient } from "../lib/supabase";

export type AuthResult = {
  user: User | null;
  session: Session | null;
  error: AuthError | null;
};

export type StudentRegistrationInput = {
  fullName: string;
  email: string;
  password: string;
  department: string;
  program: string;
  academicYear: string;
  campusInfo: string;
};

export function isBackendConfigured(): boolean {
  return getSupabaseClient() !== null;
}

function appRedirect(path: string): string {
  const appBase = new URL(import.meta.env.BASE_URL, window.location.origin);
  return new URL(path.replace(/^\/+/, ""), appBase).toString();
}

export async function registerStudent(input: StudentRegistrationInput): Promise<AuthResult> {
  if (input.password.length < 8) throw new Error("Use a password with at least 8 characters.");
  const { data, error } = await requireSupabaseClient().auth.signUp({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    options: {
      data: {
        full_name: input.fullName.trim(),
        display_name: input.fullName.trim(),
        department: input.department.trim(),
        program: input.program.trim(),
        academic_year: input.academicYear.trim(),
        campus_info: input.campusInfo.trim(),
      },
      emailRedirectTo: appRedirect("verify"),
    },
  });
  return { user: data.user, session: data.session, error };
}

export async function signInStudent(email: string, password: string): Promise<AuthResult> {
  const { data, error } = await requireSupabaseClient().auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  return { user: data.user, session: data.session, error };
}

export async function resendStudentVerification(email: string): Promise<{ error: AuthError | null }> {
  const { error } = await requireSupabaseClient().auth.resend({
    type: "signup",
    email: email.trim().toLowerCase(),
    options: { emailRedirectTo: appRedirect("verify") },
  });
  return { error };
}

export async function requestPasswordReset(email: string): Promise<{ error: AuthError | null }> {
  const { error } = await requireSupabaseClient().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: appRedirect("reset-password"),
  });
  return { error };
}

export async function updateStudentPassword(password: string): Promise<{ error: AuthError | null }> {
  if (password.length < 8) throw new Error("Use a password with at least 8 characters.");
  const { error } = await requireSupabaseClient().auth.updateUser({ password });
  return { error };
}

export async function signOutStudent(): Promise<{ error: AuthError | null }> {
  const { error } = await requireSupabaseClient().auth.signOut();
  return { error };
}
