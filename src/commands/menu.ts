import { Markup, type Context } from "telegraf";
import { config } from "../config.js";
import { getSession } from "../lib/sessions.js";
import {
  getUserTier, TIER_LABEL, getProfile, getSubscription, listTracks, listProjects, ranking,
} from "../lib/platform.js";
import { admin } from "../lib/supabase.js";

export function mainMenuKeyboard(isAdmin: boolean) {
  const rows: ReturnType<typeof Markup.button.callback | typeof Markup.button.url>[][] = [
    [Markup.button.callback("👤 Perfil", "menu:perfil"), Markup.button.callback("💳 Plano", "menu:plano")],
    [Markup.button.callback("✅ Exercícios", "menu:exercicios"), Markup.button.callback("🎯 Desafio do dia", "menu:desafio")],
    [Markup.button.callback("🛤️ Trilhas", "menu:trilhas"), Markup.button.callback("📦 Projetos", "menu:projetos")],
    [Markup.button.callback("🏆 Ranking", "menu:ranking"), Markup.button.callback("🏅 Conquistas", "menu:conquistas")],
    [Markup.button.callback("❓ Ajuda", "menu:ajuda"), Markup.button.callback("🧹 Limpar chat", "menu:limpar")],
  ];
  if (isAdmin) rows.push([Markup.button.callback("👑 Painel Admin", "menu:admin")]);
  rows.push([Markup.button.url("🌐 Abrir o site", config.siteUrl)]);
  return Markup.inlineKeyboard(rows);
}

const back = Markup.inlineKeyboard([[Markup.button.callback("⬅️ Menu", "menu:home")]]);

async function edit(ctx: Context, text: string, kb = back) {
  return ctx
    .editMessageText(text, { parse_mode: "Markdown", ...kb })
    .catch(() => ctx.reply(text, { parse_mode: "Markdown", ...kb }));
}

export async function showMainMenu(ctx: Context, asEdit = false) {
  const s = await getSession(ctx.chat!.id);
  if (!s) {
    const txt = "🐍 *PyTrack no Telegram*\n\nFaça login para acessar o menu completo.";
    const kb = Markup.inlineKeyboard([
      [Markup.button.callback("🔐 Fazer login", "menu:login")],
      [Markup.button.url("Criar conta", `${config.siteUrl}/auth/register`)],
    ]);
    return asEdit ? edit(ctx, txt, kb) : ctx.reply(txt, { parse_mode: "Markdown", ...kb });
  }
  const [tier, prof] = await Promise.all([getUserTier(s.user_id), getProfile(s.user_id)]);
  const txt =
    `🐍 *Menu PyTrack*\n\nOlá, ${prof?.name ?? s.email}! 👋\n` +
    `Plano: *${TIER_LABEL[tier]}* · XP: *${prof?.xp ?? 0}* · Nível: ${prof?.current_level ?? "básico"}\n\nEscolha uma opção:`;
  const kb = mainMenuKeyboard(s.isAdmin);
  return asEdit ? edit(ctx, txt, kb) : ctx.reply(txt, { parse_mode: "Markdown", ...kb });
}

// Roteia os callbacks "menu:*" que mostram conteúdo editando a mesma mensagem.
// Retorna true se tratou; false se deve ser tratado fora (exercicios/desafio/limpar/login).
export async function handleMenuContent(ctx: Context, action: string): Promise<boolean> {
  const s = await getSession(ctx.chat!.id);
  if (action === "home") { await showMainMenu(ctx, true); return true; }
  if (!s && action !== "login") { await edit(ctx, "Faça login primeiro com /login."); return true; }

  switch (action) {
    case "perfil": {
      const [tier, p] = await Promise.all([getUserTier(s!.user_id), getProfile(s!.user_id)]);
      await edit(ctx, `👤 *Seu perfil*\n\nNome: ${p?.name ?? "—"}\n${p?.headline ? `Headline: ${p.headline}\n` : ""}Plano: *${TIER_LABEL[tier]}*\nXP: *${p?.xp ?? 0}*\nNível: ${p?.current_level ?? "básico"}\nE-mail: ${s!.email}`);
      return true;
    }
    case "plano": {
      const [tier, sub] = await Promise.all([getUserTier(s!.user_id), getSubscription(s!.user_id)]);
      const renew = sub?.current_period_end ? new Date(sub.current_period_end as string).toLocaleDateString("pt-BR") : "—";
      const kb = Markup.inlineKeyboard([
        [Markup.button.url("Gerenciar", `${config.siteUrl}/configuracoes/plano`), Markup.button.url("Upgrade", `${config.siteUrl}/assinar`)],
        [Markup.button.callback("⬅️ Menu", "menu:home")],
      ]);
      await edit(ctx, `💳 *Seu plano*\n\nPlano: *${TIER_LABEL[tier]}*\nStatus: ${sub?.status ?? "free"}\nRenovação: ${renew}`, kb);
      return true;
    }
    case "trilhas": {
      const t = await listTracks();
      await edit(ctx, `🛤️ *As 17 trilhas*\n\n${t.map((x) => `• ${x}`).join("\n")}`, Markup.inlineKeyboard([[Markup.button.url("Ver no site", `${config.siteUrl}/trilhas`)], [Markup.button.callback("⬅️ Menu", "menu:home")]]));
      return true;
    }
    case "projetos": {
      const p = await listProjects(8);
      await edit(ctx, `📦 *Projetos*\n\n${p.map((x) => `• *${x.title}* — _${x.level} · ${x.area}_`).join("\n") || "Nenhum"}`, Markup.inlineKeyboard([[Markup.button.url("Ver projetos", `${config.siteUrl}/meus-projetos`)], [Markup.button.callback("⬅️ Menu", "menu:home")]]));
      return true;
    }
    case "ranking": {
      const r = await ranking(10);
      const lines = r.map((x, i) => `${i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`} ${x.display_name ?? x.username} — *${x.xp ?? 0} XP*`);
      await edit(ctx, `🏆 *Ranking*\n\n${lines.join("\n") || "—"}`);
      return true;
    }
    case "conquistas": {
      const { count } = await admin.from("exercise_completions").select("id", { count: "exact", head: true }).eq("user_id", s!.user_id);
      await edit(ctx, `🏅 *Conquistas*\n\nExercícios concluídos pelo bot: *${count ?? 0}*\n\nUse o menu de Exercícios para resolver mais.`);
      return true;
    }
    case "ajuda": {
      await edit(ctx,
        `📖 *Comandos*\n\n/menu — abrir o menu\n/perfil · /plano · /trilhas · /projetos\n/exercicios [busca] · /desafio · /conquistas\n/ranking · /suporte · /limpar · /logout\n` +
        (s?.isAdmin ? `\n👑 *Admin:* /admin /stats /usuarios /usuario /plano\\_set /broadcast` : ""));
      return true;
    }
    case "admin": {
      if (!s?.isAdmin) { await edit(ctx, "⛔ Apenas admin."); return true; }
      await edit(ctx, `👑 *Painel Admin*\n\n/stats — métricas\n/usuarios — usuários\n/usuario <email>\n/plano\\_set <email> <tier>\n/broadcast <msg>`);
      return true;
    }
  }
  return false; // exercicios / desafio / limpar / login tratados fora
}
