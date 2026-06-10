import { type Context } from "telegraf";
import { admin } from "../lib/supabase.js";
import { getSession } from "../lib/sessions.js";
import { listExercises, getExercise } from "../lib/platform.js";
import { setFlow } from "../lib/state.js";
import { config } from "../config.js";

// Apaga as últimas N mensagens da conversa (limpa o histórico).
export async function cmdLimpar(ctx: Context, fromMessageId?: number) {
  const chatId = ctx.chat!.id;
  const baseId = fromMessageId ?? (ctx.message as { message_id?: number })?.message_id ?? 0;
  if (!baseId) return;
  let deleted = 0;
  // tenta apagar de trás para frente (limite ~48h do Telegram)
  for (let id = baseId; id > Math.max(1, baseId - 100); id--) {
    try {
      await ctx.telegram.deleteMessage(chatId, id);
      deleted++;
    } catch {
      /* mensagem antiga demais ou já apagada — ignora */
    }
  }
  const msg = await ctx.reply(`🧹 Histórico limpo (${deleted} mensagens). Use /menu para recomeçar.`);
  // auto-apaga este aviso depois de 4s
  setTimeout(() => ctx.telegram.deleteMessage(chatId, msg.message_id).catch(() => {}), 4000);
}

// Desafio do dia — exercício determinístico por data.
export async function cmdDesafio(ctx: Context) {
  const s = await getSession(ctx.chat!.id);
  if (!s) return ctx.reply("Faça login primeiro: /login");
  const all = await listExercises(null, 50);
  if (all.length === 0) return ctx.reply("Sem exercícios disponíveis.");
  const day = Math.floor(Date.now() / 86400000);
  const ex = all[day % all.length];
  const full = await getExercise(ex.ex_id);
  if (!full) return ctx.reply("Erro ao carregar o desafio.");
  setFlow(ctx.chat!.id, { kind: "exercise_upload", exId: full.ex_id as string, objective: full.objective as string });
  await ctx.reply(
    `🎯 *Desafio do dia*\n\n*${full.title}*\n_${full.level} · ${full.category}_\n\n${full.objective}\n\n📎 Envie um arquivo *.py* com a solução para a IA avaliar.`,
    { parse_mode: "Markdown" },
  );
}

// Conquistas — quantos exercícios o usuário concluiu.
export async function cmdConquistas(ctx: Context) {
  const s = await getSession(ctx.chat!.id);
  if (!s) return ctx.reply("Faça login primeiro: /login");
  const { count } = await admin
    .from("exercise_completions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", s.user_id);
  const { data: recent } = await admin
    .from("exercise_completions")
    .select("ex_id, score, completed_at")
    .eq("user_id", s.user_id)
    .order("completed_at", { ascending: false })
    .limit(5);
  const lines = (recent ?? []).map((r) => `• ${r.ex_id} — nota ${r.score ?? "—"}`);
  await ctx.reply(
    `🏅 *Suas conquistas*\n\nExercícios concluídos pelo bot: *${count ?? 0}*\n\n` +
      (lines.length ? `Recentes:\n${lines.join("\n")}` : "Resolva exercícios com /exercicios para começar!"),
    { parse_mode: "Markdown" },
  );
}

export async function cmdSuporte(ctx: Context) {
  await ctx.reply(
    `🛟 *Suporte PyTrack*\n\nPrecisa de ajuda? Fale com a gente:\n\n📧 ${config.siteUrl}/contato\n💬 Dentro da plataforma, em Suporte.`,
    { parse_mode: "Markdown" },
  );
}
