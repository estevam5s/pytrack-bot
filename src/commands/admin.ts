import { type Context } from "telegraf";
import { admin } from "../lib/supabase.js";
import { getSession } from "../lib/sessions.js";
import { TIER_LABEL } from "../lib/platform.js";
import { broadcastFromBot } from "../lib/broadcast.js";

async function ensureAdmin(ctx: Context): Promise<boolean> {
  const s = await getSession(ctx.chat!.id);
  if (!s || !s.isAdmin) {
    await ctx.reply("⛔ Comando exclusivo do administrador.");
    return false;
  }
  return true;
}

export async function cmdAdmin(ctx: Context) {
  if (!(await ensureAdmin(ctx))) return;
  await ctx.reply(
    `👑 *Painel do administrador*\n\n` +
      `/stats — métricas da plataforma\n` +
      `/usuarios — últimos usuários\n` +
      `/usuario <email> — detalhes de um usuário\n` +
      `/plano\\_set <email> <tier> — alterar plano\n` +
      `/broadcast <mensagem> — avisar todos os usuários\n`,
    { parse_mode: "Markdown" },
  );
}

export async function cmdStats(ctx: Context) {
  if (!(await ensureAdmin(ctx))) return;
  const [users, subs, exercises, projects, completions] = await Promise.all([
    admin.auth.admin.listUsers({ perPage: 1 }),
    admin.from("subscriptions").select("status", { count: "exact", head: true }).in("status", ["active", "trialing"]),
    admin.from("practice_exercises").select("id", { count: "exact", head: true }),
    admin.from("projects").select("id", { count: "exact", head: true }),
    admin.from("exercise_completions").select("id", { count: "exact", head: true }),
  ]);
  const totalUsers = (users.data as { total?: number })?.total ?? "?";
  await ctx.reply(
    `📊 *Métricas da PyTrack*\n\n` +
      `👥 Usuários: *${totalUsers}*\n` +
      `💳 Assinantes ativos: *${subs.count ?? 0}*\n` +
      `✅ Exercícios: *${exercises.count ?? 0}*\n` +
      `📦 Projetos: *${projects.count ?? 0}*\n` +
      `🎯 Exercícios resolvidos (via bot): *${completions.count ?? 0}*`,
    { parse_mode: "Markdown" },
  );
}

export async function cmdUsuarios(ctx: Context) {
  if (!(await ensureAdmin(ctx))) return;
  const { data } = await admin.auth.admin.listUsers({ perPage: 10 });
  const lines = (data?.users ?? []).map((u) => `• ${u.email} ${u.email_confirmed_at ? "✅" : "⏳"}`);
  await ctx.reply(`👥 *Últimos usuários*\n\n${lines.join("\n") || "Nenhum"}`, { parse_mode: "Markdown" });
}

export async function cmdUsuario(ctx: Context, email: string) {
  if (!(await ensureAdmin(ctx))) return;
  if (!email) return ctx.reply("Uso: /usuario <email>");
  const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
  const u = (data?.users ?? []).find((x) => x.email?.toLowerCase() === email.toLowerCase());
  if (!u) return ctx.reply("Usuário não encontrado.");
  const [{ data: prof }, { data: sub }] = await Promise.all([
    admin.from("users_profile").select("name, xp, current_level").eq("user_id", u.id).maybeSingle(),
    admin.from("subscriptions").select("status, metadata").eq("user_id", u.id).maybeSingle(),
  ]);
  const tier = (sub?.metadata as { tier?: string })?.tier ?? (sub?.status === "active" ? "essencial" : "free");
  await ctx.reply(
    `👤 *${u.email}*\n\n` +
      `Nome: ${prof?.name ?? "—"}\n` +
      `Plano: *${TIER_LABEL[tier] ?? tier}* (${sub?.status ?? "free"})\n` +
      `XP: ${prof?.xp ?? 0} · Nível: ${prof?.current_level ?? "básico"}\n` +
      `Confirmado: ${u.email_confirmed_at ? "sim" : "não"}\n` +
      `Criado: ${new Date(u.created_at).toLocaleDateString("pt-BR")}`,
    { parse_mode: "Markdown" },
  );
}

// /plano_set <email> <tier>
export async function cmdSetPlan(ctx: Context, args: string) {
  if (!(await ensureAdmin(ctx))) return;
  const [email, tier] = args.trim().split(/\s+/);
  const TIERS = ["free", "essencial", "completo", "suprema", "vitalicio"];
  if (!email || !TIERS.includes(tier)) return ctx.reply("Uso: /plano_set <email> <free|essencial|completo|suprema|vitalicio>");
  const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
  const u = (data?.users ?? []).find((x) => x.email?.toLowerCase() === email.toLowerCase());
  if (!u) return ctx.reply("Usuário não encontrado.");
  if (tier === "free") {
    await admin.from("subscriptions").delete().eq("user_id", u.id);
  } else {
    await admin.from("subscriptions").upsert(
      { user_id: u.id, status: "active", metadata: { tier, manual: true, by: "telegram" }, current_period_end: "2126-01-01T00:00:00Z" },
      { onConflict: "user_id" },
    );
  }
  await ctx.reply(`✅ Plano de *${email}* alterado para *${TIER_LABEL[tier] ?? tier}*.`, { parse_mode: "Markdown" });
}

export async function cmdBroadcast(ctx: Context, message: string) {
  if (!(await ensureAdmin(ctx))) return;
  if (!message.trim()) return ctx.reply("Uso: /broadcast <mensagem>");
  await ctx.reply("📣 Enviando para todos os usuários...");
  const res = await broadcastFromBot(message.trim());
  await ctx.reply(res.error ? `Erro: ${res.error}` : `✅ Aviso enviado para *${res.sent}* usuário(s).`, { parse_mode: "Markdown" });
}
