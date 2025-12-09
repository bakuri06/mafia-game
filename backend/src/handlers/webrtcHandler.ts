// src/handlers/webrtcHandler.ts
import { Server, Socket } from "socket.io";
import GameManager from "../engine/GameManager";

export function registerWebRTCHandlers(io: Server, socket: Socket) {
  // Join voice channel
  socket.on("voice:join", (roomId: string) => {
    // Security: verify user is actually in the room
    if (!socket.rooms.has(roomId)) {
      socket.emit("error", { message: "Not in room" });
      return;
    }

    const room = GameManager.getRoom(roomId);
    if (!room) return;

    const player = room.getPlayerBySocket(socket.id);
    if (!player) return;

    // Notify others in the room
    socket.to(roomId).emit("voice:user-connected", {
      socketId: socket.id,
      playerId: player.id,
      username: player.username,
    });

    console.log(`${player.username} joined voice in room ${roomId}`);
  });

  // Leave voice channel
  socket.on("voice:leave", (roomId: string) => {
    const room = GameManager.getRoom(roomId);
    if (!room) return;

    const player = room.getPlayerBySocket(socket.id);
    if (!player) return;

    socket.to(roomId).emit("voice:user-disconnected", {
      socketId: socket.id,
      playerId: player.id,
    });

    console.log(`${player.username} left voice in room ${roomId}`);
  });

  // WebRTC Signaling: Offer
  socket.on("signal:offer", (payload: { target: string; sdp: any }) => {
    if (!payload.target || !payload.sdp) return;

    io.to(payload.target).emit("signal:offer", {
      sender: socket.id,
      sdp: payload.sdp,
    });
  });

  // WebRTC Signaling: Answer
  socket.on("signal:answer", (payload: { target: string; sdp: any }) => {
    if (!payload.target || !payload.sdp) return;

    io.to(payload.target).emit("signal:answer", {
      sender: socket.id,
      sdp: payload.sdp,
    });
  });

  // WebRTC Signaling: ICE Candidate
  socket.on(
    "signal:ice-candidate",
    (payload: { target: string; candidate: any }) => {
      if (!payload.target || !payload.candidate) return;

      io.to(payload.target).emit("signal:ice-candidate", {
        sender: socket.id,
        candidate: payload.candidate,
      });
    }
  );

  socket.on(
    "voice:mute_state",
    (payload: { roomId: string; isMuted: boolean }) => {
      const room = GameManager.getRoom(payload.roomId);
      if (!room) return;

      const player = room.getPlayerBySocket(socket.id);
      if (!player) return;

      // Server validates mute state based on game rules
      let serverMuted = payload.isMuted;

      // During night, non-mafia must be muted
      if (room.state.phase === "NIGHT" && player.team !== "BLACK") {
        serverMuted = true;
      }

      // Dead players are always muted (except during last words)
      if (!player.isAlive && room.state.phase !== "LAST_WORDS") {
        serverMuted = true;
      }

      // During last words, only the victim can speak
      if (
        room.state.phase === "LAST_WORDS" &&
        player.id !== room.state.lastVictimId
      ) {
        serverMuted = true;
      }

      player.attributes.isMuted = serverMuted;

      // Send back the validated mute state
      socket.emit("voice:mute_enforced", { isMuted: serverMuted });
    }
  );

  // NEW: Request list of connected voice users
  socket.on("voice:get_connected", (roomId: string) => {
    const room = GameManager.getRoom(roomId);
    if (!room) return;

    const connectedUsers = Array.from(room.players.values())
      .filter((p) => p.isConnected)
      .map((p) => ({
        socketId: p.socketId,
        playerId: p.id,
        username: p.username,
        isMuted: p.attributes.isMuted,
      }));

    socket.emit("voice:connected_list", { users: connectedUsers });
  });
}
