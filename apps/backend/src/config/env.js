import dotenv from "dotenv";

dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 5000),
  dbProvider: process.env.DB_PROVIDER ?? "mongo",
  mongoUri: process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/office_portal",
  supabaseUrl: process.env.SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY ?? "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  supabaseDbUrl: process.env.SUPABASE_DB_URL ?? "",
  supabaseRealtimeEnabled: process.env.SUPABASE_REALTIME_ENABLED === "true",
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? "dev-secret",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "1d",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173"
};
