import { Telegraf, Markup } from "telegraf";
import { message } from "telegraf/filters";
import { config } from "./config.js";
import { getSession, saveSession, clearSession } from "./lib/sessions.js";
import { getUserTier, login, TIER_LABEL } from "./lib/platform.js";
import { getFlow, setFlow, clearFlow } from "./lib/state.js";
import { cmdPlano, cmdPerfil, cmdRanking } from "./commands/account.js";
import { cmdTrilhas, cmdProjetos, cmdExercicios, onPickExercise } from "./commands/learn.js";
import { handleDocument } from "./commands/exercise.js";
import { cmdAdmin, cmdStats, cmdUsuarios, cmdUsuario, cmdSetPlan, cmdBroadcast } from "./commands/admin.js";
import { showMainMenu, handleMenuContent } from "./commands/menu.js";
import { cmdLimpar, cmdDesafio, cmdConquistas, cmdSuporte } from "./commands/extras.js";

const bot = new Telegraf(config.botToken);

// ——— /start e /menu ———
bot.start((ctx) => showMainMenu(ctx, false));
bot.command("menu", (ctx) => showMainMenu(ctx, false));

// ——— /ajuda ———
bot.command(["ajuda", "help"], async (ctx) => {
  const s = await getSession(ctx.chat.id);
  let txt =
    `📖 *Comandos*\n\n` +
    `🔐 /login — entrar na sua conta\n` +
    `🚪 /logout — sair\n` +
    `👤 /perfil — seu XP, nível e plano\n` +
    `💳 /plano — sua assinatura\n` +
    `🛤️ /trilhas — as 17 trilhas\n` +
    `✅ /exercicios [busca] — escolher e resolver exercícios\n` +
    `📦 /projetos — projetos para o portfólio\n` +
    `🏆 /ranking — top da comunidade\n`;
  if (s?.isAdmin) {
    txt += `\n👑 *Admin*\n/admin · /stats · /usuarios · /usuario <email> · /plano\\_set · /broadcast\n`;
  }
  await ctx.reply(txt, { parse_mode: "Markdown" });
});

// ——— login ———
bot.command("login", async (ctx) => {
  const s = await getSession(ctx.chat.id);
  if (s) return ctx.reply(`Você já está logado como ${s.email}. Use /logout para trocar de conta.`);
  setFlow(ctx.chat.id, { kind: "login_email" });
  await ctx.reply("📧 Qual é o *e-mail* da sua conta PyTrack?", { parse_mode: "Markdown" });
});

bot.command("logout", async (ctx) => {
  await clearSession(ctx.chat.id);
  clearFlow(ctx.chat.id);
  await ctx.reply("👋 Você saiu da conta. Use /login para entrar de novo.");
});

// ——— comandos de conta/conteúdo ———
bot.command("plano", cmdPlano);
bot.command("perfil", cmdPerfil);
bot.command("ranking", cmdRanking);
bot.command("trilhas", cmdTrilhas);
bot.command("projetos", cmdProjetos);
bot.command("exercicios", async (ctx) => {
  const q = ctx.message.text.replace(/^\/exercicios(@\w+)?\s*/, "").trim() || null;
  await cmdExercicios(ctx, q);
});
bot.command("desafio", cmdDesafio);
bot.command("conquistas", cmdConquistas);
bot.command("suporte", cmdSuporte);
bot.command("limpar", (ctx) => cmdLimpar(ctx, ctx.message.message_id));

// ——— comandos admin ———
bot.command("admin", cmdAdmin);
bot.command("stats", cmdStats);
bot.command("usuarios", cmdUsuarios);
bot.command("usuario", async (ctx) => cmdUsuario(ctx, ctx.message.text.replace(/^\/usuario(@\w+)?\s*/, "").trim()));
bot.command("plano_set", async (ctx) => cmdSetPlan(ctx, ctx.message.text.replace(/^\/plano_set(@\w+)?\s*/, "")));
bot.command("broadcast", async (ctx) => cmdBroadcast(ctx, ctx.message.text.replace(/^\/broadcast(@\w+)?\s*/, "")));

// ——— callbacks do menu ———
bot.action(/^menu:(.+)$/, async (ctx) => {
  const action = ctx.match[1];
  const handled = await handleMenuContent(ctx, action);
  if (handled) { await ctx.answerCbQuery().catch(() => {}); return; }
  // ações que precisam enviar nova mensagem / fluxo
  await ctx.answerCbQuery().catch(() => {});
  if (action === "exercicios") return cmdExercicios(ctx, null);
  if (action === "desafio") return cmdDesafio(ctx);
  if (action === "conquistas") return cmdConquistas(ctx);
  if (action === "limpar") return cmdLimpar(ctx, (ctx.callbackQuery.message as { message_id?: number })?.message_id);
  if (action === "login") {
    setFlow(ctx.chat!.id, { kind: "login_email" });
    return ctx.reply("📧 Qual é o *e-mail* da sua conta PyTrack?", { parse_mode: "Markdown" });
  }
});

// ——— callbacks (escolher exercício) ———
bot.action(/^ex:(.+)$/, async (ctx) => {
  const exId = ctx.match[1];
  await onPickExercise(ctx, exId);
});

// ——— documentos (.py do exercício) ———
bot.on(message("document"), handleDocument);

// ——— texto livre (fluxo de login) ———
bot.on(message("text"), async (ctx) => {
  const text = ctx.message.text;
  if (text.startsWith("/")) return; // comandos já tratados
  const flow = getFlow(ctx.chat.id);
  if (!flow) return;

  if (flow.kind === "login_email") {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(text)) return ctx.reply("E-mail inválido. Tente novamente:");
    setFlow(ctx.chat.id, { kind: "login_password", email: text.trim() });
    return ctx.reply("🔑 Agora envie sua *senha*. (Por segurança, apago essa mensagem em seguida.)", { parse_mode: "Markdown" });
  }

  if (flow.kind === "login_password") {
    // apaga a mensagem com a senha
    try { await ctx.deleteMessage(); } catch { /* sem permissão */ }
    await ctx.reply("⏳ Entrando...");
    try {
      const res = await login(flow.email, text);
      await saveSession({
        chat_id: ctx.chat.id,
        user_id: res.user.id,
        email: res.user.email,
        access_token: res.access_token,
        refresh_token: res.refresh_token,
      });
      clearFlow(ctx.chat.id);
      const tier = await getUserTier(res.user.id);
      await ctx.reply(`✅ *Login realizado!* Bem-vindo${res.user.name ? `, ${res.user.name}` : ""}! Plano: *${TIER_LABEL[tier]}*.`, { parse_mode: "Markdown" });
      await showMainMenu(ctx, false);
    } catch (e) {
      clearFlow(ctx.chat.id);
      await ctx.reply(`❌ ${(e as Error).message}\n\nTente de novo: /login`);
    }
  }
});

bot.catch((err, ctx) => {
  console.error("Erro no bot:", err);
  ctx.reply?.("Ops, algo deu errado. Tente novamente.").catch(() => {});
});

// ——— inicialização: webhook (produção/Render) ou polling (local) ———
const WEBHOOK_URL = process.env.WEBHOOK_URL || process.env.RENDER_EXTERNAL_URL;
const PORT = Number(process.env.PORT) || 3000;

if (WEBHOOK_URL) {
  // modo webhook + servidor HTTP (Render é um Web Service que exige bind na porta)
  const secretPath = `/tg/${bot.secretPathComponent()}`;
  const http = await import("node:http");
  const callback = bot.webhookCallback(secretPath);
  const server = http.createServer((req, res) => {
    if (req.url === "/" || req.url === "/health") {
      res.writeHead(200, { "Content-Type": "text/plain" });
      return res.end("PyTrack bot ok");
    }
    return callback(req, res);
  });
  server.listen(PORT, async () => {
    await bot.telegram.setWebhook(`${WEBHOOK_URL}${secretPath}`);
    console.log(`🤖 PyTrack bot rodando (webhook) na porta ${PORT} → ${WEBHOOK_URL}${secretPath}`);
  });
} else {
  bot.launch().then(() => console.log("🤖 PyTrack bot rodando (polling)..."));
}

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
