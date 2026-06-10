import { createClient } from "@supabase/supabase-js";
import { config } from "../config.js";

// cliente admin (service role) — para sessões, dados e comandos admin
export const admin = createClient(config.supabaseUrl, config.supabaseServiceRole, {
  auth: { persistSession: false, autoRefreshToken: false },
});
