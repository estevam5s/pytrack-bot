import { Markup, type Context } from "telegraf";
import { config } from "../config.js";
import { getSession } from "../lib/sessions.js";
import { getProfile, getSubscription, getUserTier, TIER_LABEL, ranking } from "../lib/platform.js";

export async function cmdPlano(ctx: Context) {
  const s = await getSession(ctx.chat!.id);
  if (!s) return ctx.reply("Você precisa fazer login primeiro. Use /login");
  const tier = await getUserTier(s.user_id);
  const sub = await getSubscription(s.user_id);
  const renew = sub?.current_period_end ? new Date(sub.current_period_end as string).toLocaleDateString("pt-BR") : "—";
  await ctx.reply(
    `💳 *Seu plano*\n\n` +
      `Plano: *${TIER_LABEL[tier]}*\n` +
      `Status: ${sub?.status ?? "free"}\n` +
      `Renovação: ${renew}\n\n` +
      `Gerencie (upgrade, cancelar, reembolso) no site.`,
    {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.url("Gerenciar plano", `${config.siteUrl}/configuracoes/plano`)],
        [Markup.button.url("Fazer upgrade", `${config.siteUrl}/assinar`)],
      ]),
    },
  );
}

export async function cmdPerfil(ctx: Context) {
  const s = await getSession(ctx.chat!.id);
  if (!s) return ctx.reply("Faça login primeiro: /login");
  const p = await getProfile(s.user_id);
  const tier = await getUserTier(s.user_id);
  await ctx.reply(
    `👤 *Seu perfil*\n\n` +
      `Nome: ${p?.name ?? "—"}\n` +
      (p?.headline ? `Headline: ${p.headline}\n` : "") +
      `Plano: *${TIER_LABEL[tier]}*\n` +
      `XP: *${p?.xp ?? 0}*\n` +
      `Nível: ${p?.current_level ?? "básico"}\n` +
      `E-mail: ${s.email}`,
    { parse_mode: "Markdown" },
  );
}

export async function cmdRanking(ctx: Context) {
  const list = await ranking(10);
  if (list.length === 0) return ctx.reply("Ranking indisponível no momento.");
  const lines = list.map((r, i) => {
    const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`;
    return `${medal} ${r.display_name ?? r.username} — *${r.xp ?? 0} XP* (${r.level})`;
  });
  await ctx.reply(`🏆 *Ranking da comunidade*\n\n${lines.join("\n")}`, { parse_mode: "Markdown" });
}
