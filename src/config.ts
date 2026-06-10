import "dotenv/config";

function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Variável de ambiente ausente: ${name}`);
  return v;
}

export const config = {
  botToken: req("BOT_TOKEN"),
  supabaseUrl: req("SUPABASE_URL"),
  supabaseAnonKey: req("SUPABASE_ANON_KEY"),
  supabaseServiceRole: req("SUPABASE_SERVICE_ROLE"),
  siteUrl: process.env.SITE_URL ?? "https://www.pytrack.com.br",
  adminEmails: (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
};

export const isAdminEmail = (email?: string | null) =>
  !!email && config.adminEmails.includes(email.toLowerCase());
