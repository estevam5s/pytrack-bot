import { Telegraf } from "telegraf";
import { config } from "./config.js";

// Registra os comandos no menu do Telegram (botão "/" do chat).
const bot = new Telegraf(config.botToken);

const COMMANDS = [
  { command: "menu", description: "📲 Abrir o menu principal" },
  { command: "start", description: "Iniciar / boas-vindas" },
  { command: "login", description: "🔐 Entrar na sua conta" },
  { command: "logout", description: "Sair da conta" },
  { command: "perfil", description: "👤 Seu XP, nível e plano" },
  { command: "plano", description: "💳 Sua assinatura" },
  { command: "exercicios", description: "✅ Escolher e resolver exercícios" },
  { command: "desafio", description: "🎯 Desafio do dia" },
  { command: "conquistas", description: "🏅 Seus exercícios concluídos" },
  { command: "trilhas", description: "🛤️ As 17 trilhas" },
  { command: "projetos", description: "📦 Projetos para o portfólio" },
  { command: "ranking", description: "🏆 Top da comunidade" },
  { command: "limpar", description: "🧹 Limpar o histórico do chat" },
  { command: "suporte", description: "🛟 Falar com o suporte" },
  { command: "ajuda", description: "❓ Ver todos os comandos" },
];

async function run() {
  await bot.telegram.setMyCommands(COMMANDS);
  const me = await bot.telegram.getMe();
  await bot.telegram.setMyDescription(
    "Bot oficial da PyTrack. Gerencie seu plano, resolva exercícios com correção por IA, veja trilhas, projetos e ranking — direto no Telegram.",
  );
  await bot.telegram.setMyShortDescription("PyTrack no Telegram: plano, exercícios com IA, trilhas e mais.");
  console.log(`✅ Comandos e descrição configurados para @${me.username}`);
  process.exit(0);
}

run().catch((e) => {
  console.error("Falha no setup:", e);
  process.exit(1);
});
