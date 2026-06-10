<div align="center">

# 🤖 PyTrack Telegram Bot

**Bot oficial da PyTrack para o Telegram** — gerencie seu plano, resolva exercícios com correção por IA, veja trilhas, projetos e ranking, tudo no chat.

[![Bot](https://img.shields.io/badge/Telegram-@PyTrack__SaaS__Bot-2CA5E0?logo=telegram)](https://t.me/PyTrack_SaaS_Bot)

</div>

---

## ✨ O que ele faz

| Recurso | Descrição |
|--------|-----------|
| 🔐 **Login** | Entra com a sua conta PyTrack; o bot identifica seu plano automaticamente. |
| 👤 **Perfil & Plano** | Veja XP, nível, assinatura e gerencie o plano. |
| ✅ **Exercícios com IA** | Escolha um exercício, **envie um arquivo `.py`** com a solução → a IA avalia, dá nota/feedback e marca como concluído (+XP). |
| 📦 **Projetos & Trilhas** | Liste projetos do portfólio e as 17 trilhas. |
| 🏆 **Ranking** | Top da comunidade por XP. |
| 👑 **Admin** | Comandos exclusivos: métricas, gestão de usuários, alterar planos, broadcast. |

## 🧱 Arquitetura

```
bot-telegran/
  src/
    index.ts            # bot principal (Telegraf), roteamento e fluxo de login
    setup.ts            # registra comandos/descrição no Telegram
    config.ts           # env + lista de admins
    lib/
      supabase.ts       # cliente admin (service role)
      sessions.ts       # sessões por chat (tabela telegram_sessions) + refresh de token
      platform.ts       # login, dados, correção de exercício (Edge Function)
      broadcast.ts      # avisos em massa
      state.ts          # estado de conversa (login, upload de exercício)
    commands/
      account.ts        # /perfil /plano /ranking
      learn.ts          # /trilhas /projetos /exercicios + escolha
      exercise.ts       # recebe .py → corrige por IA → marca concluído
      admin.ts          # /admin /stats /usuarios /usuario /plano_set /broadcast
```

- **Telegraf** (framework robusto de bots).
- **Supabase** (service role) para sessões, dados e comandos admin.
- **Edge Function `correct-exercise`** para a correção por IA (respeita a chave BYOK do usuário).
- Sessões persistidas em `telegram_sessions`; conclusões em `exercise_completions`.

## 🔐 Segurança

- A senha enviada no login é **apagada da conversa** imediatamente após o uso.
- Tokens de sessão são guardados no banco (service role) e **renovados automaticamente** (refresh).
- Comandos admin só funcionam para os e-mails em `ADMIN_EMAILS`.

## ▶️ Rodar

```bash
cd bot-telegran
npm install
cp .env.example .env     # preencha BOT_TOKEN, SUPABASE_*, etc.
npm run setup            # registra os comandos no Telegram (uma vez)
npm start                # inicia o bot (polling)
```

> Para produção, rode em um host 24/7 (Railway, Render, Fly.io, VPS, etc.). Em escala, prefira **webhook** a polling.

## 💬 Comandos

**Usuário:** `/start` · `/login` · `/logout` · `/perfil` · `/plano` · `/trilhas` · `/exercicios [busca]` · `/projetos` · `/ranking` · `/ajuda`

**Admin:** `/admin` · `/stats` · `/usuarios` · `/usuario <email>` · `/plano_set <email> <tier>` · `/broadcast <mensagem>`

## 🔄 Fluxo de resolução de exercício

1. `/exercicios fastapi` → o bot lista exercícios (botões).
2. Você toca em um → o bot mostra o **objetivo**.
3. Você **envia o arquivo `.py`** com a solução.
4. A IA corrige: **nota, pontos fortes, melhorias e solução de referência**.
5. Se a nota ≥ 60, o exercício é **marcado como concluído** e você ganha XP.

---

<div align="center">

Feito com 🐍 pela **PyTrack** — [www.pytrack.com.br](https://www.pytrack.com.br)

</div>
