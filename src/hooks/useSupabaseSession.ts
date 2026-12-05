import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseClient } from "../lib/supabase";

type SessionState = {
  session: Session | null;
  loading: boolean;
  error: Error | null;
};

export function useSupabaseSession(): SessionState {
  const [state, setState] = useState<SessionState>({
    session: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setState({ session: null, loading: false, error: null });
      return;
    }

    let active = true;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      if (active) setState({ session, loading: false, error: null });
    });

    void client.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      setState({
        session: data.session,
        loading: false,
        error: error ? new Error(error.message) : null,
      });
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return state;
}
