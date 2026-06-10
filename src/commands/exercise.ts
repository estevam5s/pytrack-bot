import { type Context } from "telegraf";
import { getSession, freshToken } from "../lib/sessions.js";
import { correctExercise, markExerciseDone } from "../lib/platform.js";
import { getFlow, clearFlow } from "../lib/state.js";

// Recebe o documento .py, corrige por IA e marca como concluído.
export async function handleDocument(ctx: Context) {
  const chatId = ctx.chat!.id;
  const flow = getFlow(chatId);
  if (!flow || flow.kind !== "exercise_upload") {
    return ctx.reply("Para enviar uma solução, primeiro escolha um exercício com /exercicios");
  }
  const s = await getSession(chatId);
  if (!s) return ctx.reply("Sua sessão expirou. Faça login novamente: /login");

  const doc = (ctx.message as { document?: { file_id: string; file_name?: string } }).document;
  if (!doc) return;
  const name = doc.file_name ?? "";
  if (!name.endsWith(".py") && !name.endsWith(".txt")) {
    return ctx.reply("⚠️ Envie um arquivo *.py* com a sua solução.", { parse_mode: "Markdown" });
  }

  await ctx.reply("⏳ Recebi sua solução. Analisando com IA...");
  try {
    const link = await ctx.telegram.getFileLink(doc.file_id);
    const code = await (await fetch(link.toString())).text();
    if (!code.trim()) return ctx.reply("O arquivo está vazio.");

    const token = await freshToken(s);
    const result = await correctExercise(token, flow.objective, code);

    let msg = `🤖 *Correção por IA*\n\n`;
    if (result.score != null) msg += `Nota: *${result.score}/100*\n\n`;
    msg += `${result.feedback}\n`;
    if (result.strengths?.length) msg += `\n💪 *Pontos fortes:*\n${result.strengths.map((x) => `• ${x}`).join("\n")}\n`;
    if (result.improvements?.length) msg += `\n🔧 *Melhorias:*\n${result.improvements.map((x) => `• ${x}`).join("\n")}\n`;

    const passed = (result.score ?? 0) >= 60;
    if (passed) {
      await markExerciseDone(s.user_id, flow.exId, result.score);
      msg += `\n✅ *Exercício concluído!* (+15 XP)`;
    } else {
      msg += `\n📌 Continue tentando! Ajuste e me envie de novo.`;
    }
    clearFlow(chatId);

    // o Telegram limita ~4096 chars
    await ctx.reply(msg.slice(0, 4000), { parse_mode: "Markdown" });
    if (result.bestSolution) {
      await ctx.reply(`💡 *Solução de referência:*\n\`\`\`python\n${result.bestSolution.slice(0, 3500)}\n\`\`\``, { parse_mode: "Markdown" });
    }
  } catch (e) {
    clearFlow(chatId);
    await ctx.reply(`Erro ao corrigir: ${(e as Error).message}\n\nConfigure sua IA em Configurações → IA no site, se necessário.`);
  }
}
