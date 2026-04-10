import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";

let adminClient = null;
let publicClient = null;

export const getSupabaseAdminClient = () => {
  if (adminClient) return adminClient;
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for supabase mode");
  }
  adminClient = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  return adminClient;
};

export const getSupabasePublicClient = () => {
  if (publicClient) return publicClient;
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY are required for supabase mode");
  }
  publicClient = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  return publicClient;
};
