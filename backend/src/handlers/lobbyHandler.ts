// src/handlers/lobbyHandler.ts (Enhanced with validation)
import { Server, Socket } from "socket.io";
import GameManager from "../engine/GameManager";
import {
  validateUsername,
  validateRoomId,
  validateRoomConfig,
  RateLimiter,
} from "../utils/validation";

// Rate limiters
const createRoomLimiter = new RateLimiter(3, 60000); // 3 rooms per minute per IP
const joinRoomLimiter = new RateLimiter(10, 60000); // 10 joins per minute per IP

export function registerLobbyHandlers(io: Server, socket: Socket) {
  // Create Room
  socket.on("lobby:create", (payload: { username: string; config: any }) => {
    try {
      // Rate limiting
      const ip = socket.handshake.address;
      if (!createRoomLimiter.isAllowed(ip)) {
        socket.emit("error", {
          message: "Too many requests. Please wait a moment.",
        });
        return;
      }

      // Validate username
      const usernameValidation = validateUsername(payload.username);
      if (!usernameValidation.valid) {
        socket.emit("error", { message: usernameValidation.error });
        return;
      }

      // Validate config
      const configValidation = validateRoomConfig(payload.config);
      if (!configValidation.valid) {
        socket.emit("error", { message: configValidation.error });
        return;
      }

      const room = GameManager.createRoom(
        payload.username,
        socket.id,
        payload.config
      );

      socket.join(room.id);

      const player = Array.from(room.players.values()).find(
        (p) => p.socketId === socket.id
      );

      if (!player) {
        socket.emit("error", { message: "Failed to create player" });
        return;
      }

      const publicState = room.getPublicState(player.id);
      socket.emit("lobby:joined", publicState);

      console.log(`Room created: ${room.id} by ${payload.username}`);
    } catch (e: any) {
      console.error("Error creating room:", e);
      socket.emit("error", { message: e.message || "Failed to create room" });
    }
  });

  // Join Room
  socket.on("lobby:join", (payload: { roomId: string; username: string }) => {
    try {
      // Rate limiting
      const ip = socket.handshake.address;
      if (!joinRoomLimiter.isAllowed(ip)) {
        socket.emit("error", {
          message: "Too many requests. Please wait a moment.",
        });
        return;
      }

      // Validate room ID
      const roomIdValidation = validateRoomId(payload.roomId);
      if (!roomIdValidation.valid) {
        socket.emit("error", { message: roomIdValidation.error });
        return;
      }

      // Validate username
      const usernameValidation = validateUsername(payload.username);
      if (!usernameValidation.valid) {
        socket.emit("error", { message: usernameValidation.error });
        return;
      }

      const result = GameManager.joinRoom(
        payload.roomId.toUpperCase(),
        payload.username,
        socket.id
      );

      if (!result.success || !result.room || !result.player) {
        socket.emit("error", { message: result.error || "Failed to join" });
        return;
      }

      socket.join(result.room.id);

      const publicState = result.room.getPublicState(result.player.id);
      socket.emit("lobby:joined", publicState);

      socket.to(result.room.id).emit("lobby:player_joined", {
        player: {
          id: result.player.id,
          username: result.player.username,
          isHost: result.player.isHost,
        },
      });

      io.to(result.room.id).emit("lobby:update", {
        players: publicState.players,
      });

      console.log(`${payload.username} joined room ${payload.roomId}`);
    } catch (e: any) {
      console.error("Error joining room:", e);
      socket.emit("error", { message: e.message || "Failed to join room" });
    }
  });

  // Reconnect to Room
  socket.on("lobby:reconnect", (payload: { token: string }) => {
    try {
      if (!payload.token) {
        socket.emit("error", { message: "Invalid token" });
        return;
      }

      const result = GameManager.reconnectPlayer(payload.token, socket.id, io);

      if (!result.success || !result.room || !result.player) {
        socket.emit("error", {
          message: result.error || "Reconnection failed",
        });
        return;
      }

      socket.join(result.room.id);

      const publicState = result.room.getPublicState(result.player.id);
      socket.emit("lobby:reconnected", publicState);

      console.log(
        `${result.player.username} reconnected to room ${result.room.id}`
      );
    } catch (e: any) {
      console.error("Error reconnecting:", e);
      socket.emit("error", { message: e.message || "Reconnection failed" });
    }
  });

  // Leave Room
  socket.on("lobby:leave", (payload: { roomId: string }) => {
    try {
      const room = GameManager.getRoom(payload.roomId);
      if (!room) return;

      const player = room.getPlayerBySocket(socket.id);
      if (!player) return;

      if (room.state.phase !== "LOBBY") {
        socket.emit("error", { message: "Cannot leave during game" });
        return;
      }

      socket.leave(room.id);
      room.removePlayer(player.id);

      socket.emit("lobby:left", { roomId: room.id });

      io.to(room.id).emit("lobby:player_left", {
        playerId: player.id,
        username: player.username,
      });

      console.log(`${player.username} left room ${room.id}`);
    } catch (e: any) {
      console.error("Error leaving room:", e);
    }
  });

  // Update Room Config
  socket.on(
    "lobby:update_config",
    (payload: { roomId: string; config: any }) => {
      try {
        const room = GameManager.getRoom(payload.roomId);
        if (!room) return;

        const player = room.getPlayerBySocket(socket.id);
        if (!player || !player.isHost) {
          socket.emit("error", { message: "Only host can update config" });
          return;
        }

        if (room.state.phase !== "LOBBY") {
          socket.emit("error", { message: "Cannot update config during game" });
          return;
        }

        // Validate config
        const configValidation = validateRoomConfig(payload.config);
        if (!configValidation.valid) {
          socket.emit("error", { message: configValidation.error });
          return;
        }

        Object.assign(room.config, payload.config);

        io.to(room.id).emit("lobby:config_updated", {
          config: room.config,
        });

        console.log(`Config updated for room ${room.id}`);
      } catch (e: any) {
        console.error("Error updating config:", e);
      }
    }
  );
}
