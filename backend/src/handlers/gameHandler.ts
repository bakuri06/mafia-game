// src/handlers/gameHandler.ts
import { Server, Socket } from "socket.io";
import GameManager from "../engine/GameManager";
import { ActionType } from "../types/game";

export function registerGameHandlers(io: Server, socket: Socket) {
  socket.on("game:start", (payload: { roomId: string }) => {
    const room = GameManager.getRoom(payload.roomId);
    if (!room) {
      socket.emit("error", { message: "Room not found" });
      return;
    }

    const player = room.getPlayerBySocket(socket.id);
    if (!player || !player.isHost) {
      socket.emit("error", { message: "Only the host can start the game." });
      return;
    }

    const success = room.startGame(io);
    if (!success) {
      socket.emit("error", { 
        message: "Failed to start. Need at least 5 players and all must be connected." 
      });
    }
  });

  // Chat
  socket.on("game:chat_send", (payload: { roomId: string; text: string }) => {
    const room = GameManager.getRoom(payload.roomId);
    if (!room) return;
    
    room.handleChat(socket.id, payload.text, io);
  });

  // Night Action
  socket.on(
    "game:action",
    (payload: { roomId: string; action: ActionType; targetId: string }) => {
      const room = GameManager.getRoom(payload.roomId);
      if (!room) {
        socket.emit("error", { message: "Room not found" });
        return;
      }

      const player = room.getPlayerBySocket(socket.id);
      if (!player) {
        socket.emit("error", { message: "Player not found" });
        return;
      }

      const result = room.handleNightAction(
        player.id,
        payload.action,
        payload.targetId
      );

      if (result.success) {
        socket.emit("game:action_confirmed", { 
          action: payload.action,
          targetId: payload.targetId 
        });

        // If Mafia, broadcast to teammates
        if (player.team === "BLACK") {
          const teammates = Array.from(room.players.values()).filter(
            (p) => p.team === "BLACK" && p.id !== player.id
          );
          teammates.forEach((p) => {
            io.to(p.socketId).emit("game:teammate_action", {
              actorId: player.id,
              actorName: player.username,
              targetId: payload.targetId,
            });
          });
        }
      } else {
        socket.emit("error", { message: result.error || "Invalid action" });
      }
    }
  );

  // Cancel Night Action
  socket.on("game:action_cancel", (payload: { roomId: string }) => {
    const room = GameManager.getRoom(payload.roomId);
    if (!room) return;

    const player = room.getPlayerBySocket(socket.id);
    if (!player) return;

    const success = room.cancelNightAction(player.id);
    if (success) {
      socket.emit("game:action_cancelled");
      
      // Notify teammates if mafia
      if (player.team === "BLACK") {
        const teammates = Array.from(room.players.values()).filter(
          (p) => p.team === "BLACK" && p.id !== player.id
        );
        teammates.forEach((p) => {
          io.to(p.socketId).emit("game:teammate_action_cancelled", {
            actorId: player.id,
          });
        });
      }
    }
  });

  // Day Vote
  socket.on("game:vote", (payload: { roomId: string; candidateId: string }) => {
    const room = GameManager.getRoom(payload.roomId);
    if (!room) return;

    const player = room.getPlayerBySocket(socket.id);
    if (!player) return;

    const success = room.handleDayVote(player.id, payload.candidateId);

    if (success) {
      // Broadcast vote update in real-time
      io.to(room.id).emit("game:vote_update", {
        voterId: player.id,
        voterName: player.username,
        candidateId: payload.candidateId,
      });
      
      socket.emit("game:vote_confirmed", { candidateId: payload.candidateId });
    } else {
      socket.emit("error", { message: "Invalid vote" });
    }
  });

  // Cancel Vote
  socket.on("game:vote_cancel", (payload: { roomId: string }) => {
    const room = GameManager.getRoom(payload.roomId);
    if (!room) return;

    const player = room.getPlayerBySocket(socket.id);
    if (!player) return;

    const success = room.cancelDayVote(player.id);
    if (success) {
      io.to(room.id).emit("game:vote_cancelled", {
        voterId: player.id,
      });
      socket.emit("game:vote_cancelled_confirmed");
    }
  });

  // Pause Game
  socket.on("game:pause", (payload: { roomId: string }) => {
    const room = GameManager.getRoom(payload.roomId);
    if (!room) return;

    const player = room.getPlayerBySocket(socket.id);
    if (!player) return;

    const success = room.pauseGame(player.id, io);
    if (!success) {
      socket.emit("error", { message: "Cannot pause game" });
    }
  });

  // Resume Game
  socket.on("game:resume", (payload: { roomId: string }) => {
    const room = GameManager.getRoom(payload.roomId);
    if (!room) return;

    const player = room.getPlayerBySocket(socket.id);
    if (!player) return;

    const success = room.resumeGame(player.id, io);
    if (!success) {
      socket.emit("error", { message: "Cannot resume game" });
    }
  });

  // Request Current State (for sync/reconnect)
  socket.on("game:request_state", (payload: { roomId: string }) => {
    const room = GameManager.getRoom(payload.roomId);
    if (!room) return;

    const player = room.getPlayerBySocket(socket.id);
    if (!player) return;

    const state = room.getPublicState(player.id);
    socket.emit("game:update", state);
  });
}