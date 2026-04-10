import mongoose from "mongoose";
import { env } from "./env.js";
import { getSupabaseAdminClient } from "./supabase.js";

export const connectDatabase = async () => {
  if (env.dbProvider === "supabase") {
    const supabase = getSupabaseAdminClient();
    const { error } = await supabase.from("roles").select("id").limit(1);
    if (error) {
      throw new Error(`Supabase connection failed: ${error.message}`);
    }
    // Current API modules are still Mongoose-based; keep Mongo connected for compatibility
    // while Supabase migrations/realtime are enabled in parallel.
    await mongoose.connect(env.mongoUri);
    return;
  }

  await mongoose.connect(env.mongoUri);
};
