import { Markup, type Context } from "telegraf";
import { config } from "../config.js";
import { getSession } from "../lib/sessions.js";
import { listExercises, listProjects, listTracks, getExercise } from "../lib/platform.js";
import { setFlow } from "../lib/state.js";

export async function cmdTrilhas(ctx: Context) {
  const tracks = await listTracks();
  await ctx.reply(
    `🛤️ *As 17 trilhas da PyTrack*\n\n${tracks.map((t) => `• ${t}`).join("\n")}\n\nAcesse o conteúdo completo no site ou nos apps.`,
    { parse_mode: "Markdown", ...Markup.inlineKeyboard([[Markup.button.url("Ver trilhas", `${config.siteUrl}/trilhas`)]]) },
  );
}

export async function cmdProjetos(ctx: Context) {
  const projects = await listProjects(8);
  if (projects.length === 0) return ctx.reply("Nenhum projeto disponível.");
  const lines = projects.map((p) => `• *${p.title}* — _${p.level} · ${p.area}_`);
  await ctx.reply(
    `📦 *Projetos para o portfólio*\n\n${lines.join("\n")}\n\nVeja todos e envie suas soluções no site.`,
    { parse_mode: "Markdown", ...Markup.inlineKeyboard([[Markup.button.url("Ver projetos", `${config.siteUrl}/meus-projetos`)]]) },
  );
}

// /exercicios [busca] — lista com botões para escolher e resolver
export async function cmdExercicios(ctx: Context, query: string | null) {
  const s = await getSession(ctx.chat!.id);
  if (!s) return ctx.reply("Faça login para resolver exercícios: /login");
  const list = await listExercises(query, 8);
  if (list.length === 0) return ctx.reply("Nenhum exercício encontrado. Tente outra busca: /exercicios <termo>");
  const buttons = list.map((e) => [Markup.button.callback(`${e.title.slice(0, 48)} (${e.level})`, `ex:${e.ex_id}`)]);
  await ctx.reply(
    `✅ *Escolha um exercício para resolver*\n${query ? `Busca: "${query}"\n` : ""}\nAo escolher, eu mostro o objetivo e você me envia o arquivo .py com a solução — a IA corrige e marca como concluído.`,
    { parse_mode: "Markdown", ...Markup.inlineKeyboard(buttons) },
  );
}

// callback ao escolher um exercício: mostra objetivo e ativa o modo de upload
export async function onPickExercise(ctx: Context, exId: string) {
  const s = await getSession(ctx.chat!.id);
  if (!s) return ctx.answerCbQuery("Faça login primeiro.");
  const ex = await getExercise(exId);
  if (!ex) return ctx.answerCbQuery("Exercício não encontrado.");
  setFlow(ctx.chat!.id, { kind: "exercise_upload", exId, objective: ex.objective as string });
  await ctx.answerCbQuery();
  await ctx.reply(
    `📝 *${ex.title}*\n_${ex.level} · ${ex.category}_\n\n*Objetivo:*\n${ex.objective}\n\n` +
      `📎 Agora *envie um arquivo .py* com a sua solução. A IA vai avaliar e, se estiver boa, marco como concluído (+15 XP).`,
    { parse_mode: "Markdown" },
  );
}
