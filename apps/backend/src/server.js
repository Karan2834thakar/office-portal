import http from "node:http";
import { Server } from "socket.io";
import { app } from "./app.js";
import { env } from "./config/env.js";
import { connectDatabase } from "./config/database.js";
import { seedDefaultRoles, seedMasterAdmin } from "./config/seed.js";

const boot = async () => {
  await connectDatabase();
  await seedDefaultRoles();
  await seedMasterAdmin();

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: env.corsOrigin, credentials: true }
  });

  io.on("connection", (socket) => {
    socket.on("join-conversation", (conversationId) => socket.join(conversationId));
    socket.on("chat-message", (payload) => io.to(payload.conversationId).emit("chat-message", payload));
    socket.on("notify-user", (payload) => io.to(payload.userId).emit("notify-user", payload));
  });

  server.listen(env.port, () => {
    console.log(`Backend running at http://localhost:${env.port} (db: ${env.dbProvider})`);
  });
};

boot().catch((error) => {
  console.error("Failed to start backend", error);
  process.exit(1);
});
