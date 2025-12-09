// src/handlers/rootHandler.ts
import { Server, Socket } from "socket.io";
import { registerWebRTCHandlers } from "./webrtcHandler";
import { registerLobbyHandlers } from "./lobbyHandler";
import { registerGameHandlers } from "./gameHandler";
import GameManager from "../engine/GameManager";

export function setupSocketHandlers(io: Server) {
  io.on("connection", (socket: Socket) => {
    console.log(`User connected: ${socket.id}`);

    // Register all handlers
    registerLobbyHandlers(io, socket);
    registerGameHandlers(io, socket);
    registerWebRTCHandlers(io, socket);

    socket.on("disconnect", (reason) => {
      console.log(`User disconnected: ${socket.id} (${reason})`);
      
      // Handle player disconnection
      GameManager.handleDisconnect(socket.id, io);
    });

    // Handle errors
    socket.on("error", (error) => {
      console.error(`Socket error for ${socket.id}:`, error);
    });

    // Heartbeat/ping for connection monitoring
    socket.on("ping", () => {
      socket.emit("pong");
    });
  });

  // Global error handler
  io.on("error", (error) => {
    console.error("Socket.IO server error:", error);
  });
}