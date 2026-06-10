import { config } from "../config.js";
import { admin } from "./supabase.js";

const TIER_RANK: Record<string, number> = { free: 0, essencial: 1, completo: 2, suprema: 3, vitalicio: 4 };
export const TIER_LABEL: Record<string, string> = {
  free: "Gratuito", essencial: "Essencial", completo: "Completo", suprema: "Suprema", vitalicio: "Vitalício",
};
export const tierAtLeast = (tier: string, min: string) => (TIER_RANK[tier] ?? 0) >= (TIER_RANK[min] ?? 0);

// login via endpoint /api/extension/login (GoTrue) — reusa a infra existente
export async function login(email: string, password: string) {
  const res = await fetch(`${config.siteUrl}/api/extension/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "E-mail ou senha inválidos.");
  return data as { access_token: string; refresh_token: string; user: { id: string; email: string; name: string | null } };
}

export async function getUserTier(userId: string): Promise<string> {
  const { data: sub } = await admin
    .from("subscriptions")
    .select("status, metadata, stripe_price_id")
    .eq("user_id", userId)
    .maybeSingle();
  const isAdmin = false;
  if (!sub) return "free";
  if (!["active", "trialing", "past_due"].includes(sub.status as string)) return "free";
  const meta = (sub.metadata as { tier?: string })?.tier;
  if (meta && meta in TIER_RANK) return meta;
  return "essencial";
}

export async function getProfile(userId: string) {
  const { data } = await admin
    .from("users_profile")
    .select("name, xp, current_level, headline")
    .eq("user_id", userId)
    .maybeSingle();
  return data;
}

export async function getSubscription(userId: string) {
  const { data } = await admin
    .from("subscriptions")
    .select("status, current_period_end, stripe_price_id")
    .eq("user_id", userId)
    .maybeSingle();
  return data;
}

export async function listExercises(query: string | null, limit = 8) {
  let q = admin.from("practice_exercises").select("ex_id, title, category, level, objective").order("order_index").limit(limit);
  if (query) q = q.ilike("title", `%${query}%`);
  const { data } = await q;
  return data ?? [];
}

export async function getExercise(exId: string) {
  const { data } = await admin
    .from("practice_exercises")
    .select("ex_id, title, category, level, objective, requirements")
    .eq("ex_id", exId)
    .maybeSingle();
  return data;
}

export async function listProjects(limit = 8) {
  const { data } = await admin
    .from("projects")
    .select("id, title, description, level, area")
    .order("order_index")
    .limit(limit);
  return data ?? [];
}

export async function listTracks() {
  // espelha as 17 trilhas
  return [
    "🟢 Primeiros Passos (Grátis)", "Python Developer", "Backend Developer", "Data Analytics",
    "Automação & Produtividade", "Apps Desktop & Jogos", "Engenharia de Dados", "Machine Learning & IA",
    "DevOps & Cloud", "Arquitetura de Software", "IoT & Embarcados", "Cyber Security", "Blockchain",
    "Bioinformática", "Quant & Finanças", "🟣 Python Mastery — Suprema",
  ];
}

export async function ranking(limit = 10) {
  const { data } = await admin
    .from("community_profiles")
    .select("display_name, username, level, xp")
    .order("xp", { ascending: false })
    .limit(limit);
  return data ?? [];
}

// correção de exercício via Edge Function (BYOK + fallback NVIDIA)
export async function correctExercise(accessToken: string, objective: string, code: string) {
  const res = await fetch(`${config.supabaseUrl}/functions/v1/correct-exercise`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, apikey: config.supabaseAnonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ objective, code, language: "python" }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Falha na correção.");
  return data as { score: number | null; feedback: string; strengths?: string[]; improvements?: string[]; bestSolution?: string };
}

export async function markExerciseDone(userId: string, exId: string, score: number | null) {
  await admin.from("exercise_completions").upsert(
    { user_id: userId, ex_id: exId, score, source: "telegram", completed_at: new Date().toISOString() },
    { onConflict: "user_id,ex_id" },
  );
  // dá XP
  try { await admin.rpc("community_add_xp", { uid: userId, amount: 15 }); } catch { /* opcional */ }
}
