import { admin } from "./supabase.js";
import { isAdminEmail } from "../config.js";

export interface Session {
  chat_id: number;
  user_id: string;
  email: string;
  access_token: string;
  refresh_token: string;
  isAdmin: boolean;
}

const cache = new Map<number, Session>();

export async function getSession(chatId: number): Promise<Session | null> {
  if (cache.has(chatId)) return cache.get(chatId)!;
  const { data } = await admin
    .from("telegram_sessions")
    .select("chat_id, user_id, email, access_token, refresh_token")
    .eq("chat_id", chatId)
    .maybeSingle();
  if (!data) return null;
  const s: Session = {
    chat_id: data.chat_id,
    user_id: data.user_id,
    email: data.email,
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    isAdmin: isAdminEmail(data.email),
  };
  cache.set(chatId, s);
  return s;
}

export async function saveSession(s: Omit<Session, "isAdmin">): Promise<void> {
  await admin.from("telegram_sessions").upsert(
    { ...s, updated_at: new Date().toISOString() },
    { onConflict: "chat_id" },
  );
  cache.set(s.chat_id, { ...s, isAdmin: isAdminEmail(s.email) });
}

export async function clearSession(chatId: number): Promise<void> {
  await admin.from("telegram_sessions").delete().eq("chat_id", chatId);
  cache.delete(chatId);
}

// renova o access_token quando necessário (Supabase tokens expiram em 1h)
export async function freshToken(s: Session): Promise<string> {
  const { data, error } = await admin.auth.refreshSession({ refresh_token: s.refresh_token });
  if (error || !data.session) return s.access_token;
  await saveSession({
    chat_id: s.chat_id,
    user_id: s.user_id,
    email: s.email,
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  });
  return data.session.access_token;
}
