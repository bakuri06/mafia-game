// src/engine/GameManager.ts
import { Room } from "./Room";
import { Player, RoomConfig } from "../types/game";
import { v4 as uuidv4 } from "uuid";
import { Server } from "socket.io";

class GameManager {
  private static instance: GameManager;
  private rooms: Map<string, Room>;
  private cleanupInterval: NodeJS.Timeout | null = null;
  private reconnectTokens: Map<string, { playerId: string; roomId: string; expiresAt: number }>;

  private constructor() {
    this.rooms = new Map();
    this.reconnectTokens = new Map();
    this.startCleanupInterval();
  }

  public static getInstance(): GameManager {
    if (!GameManager.instance) {
      GameManager.instance = new GameManager();
    }
    return GameManager.instance;
  }

  // FIXED: Better room ID generation with collision prevention
  private generateRoomId(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Removed confusing chars
    let id: string;
    let attempts = 0;
    
    do {
      id = '';
      for (let i = 0; i < 6; i++) {
        id += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      attempts++;
      if (attempts > 100) {
        throw new Error('Failed to generate unique room ID');
      }
    } while (this.rooms.has(id));
    
    return id;
  }

  createRoom(hostName: string, socketId: string, config: RoomConfig): Room {
    // Validate username
    if (!hostName || hostName.trim().length === 0) {
      throw new Error('Username cannot be empty');
    }
    if (hostName.length > 20) {
      throw new Error('Username too long (max 20 characters)');
    }

    const roomId = this.generateRoomId();
    const reconnectToken = uuidv4();

    const host: Player = {
      id: uuidv4(),
      socketId,
      username: hostName.trim(),
      isHost: true,
      role: null,
      team: null,
      isAlive: true,
      isConnected: true,
      reconnectToken,
      attributes: { 
        isMuted: false,
        selfHealCount: 0,
      },
    };

    const newRoom = new Room(roomId, host, config);
    this.rooms.set(roomId, newRoom);

    // Store reconnect token
    this.reconnectTokens.set(reconnectToken, {
      playerId: host.id,
      roomId,
      expiresAt: Date.now() + 3 * 60 * 60 * 1000, // 3 hours
    });

    return newRoom;
  }

  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  joinRoom(
    roomId: string,
    username: string,
    socketId: string
  ): { success: boolean; room?: Room; player?: Player; error?: string } {
    // Validate username
    if (!username || username.trim().length === 0) {
      return { success: false, error: "Username cannot be empty" };
    }
    if (username.length > 20) {
      return { success: false, error: "Username too long (max 20 characters)" };
    }

    const room = this.rooms.get(roomId);
    if (!room) return { success: false, error: "Room not found" };

    // Check if username already exists
    const existingPlayer = Array.from(room.players.values()).find(
      p => p.username.toLowerCase() === username.trim().toLowerCase()
    );
    
    if (existingPlayer) {
      return { success: false, error: "Username already taken in this room" };
    }

    const reconnectToken = uuidv4();

    const newPlayer: Player = {
      id: uuidv4(),
      socketId,
      username: username.trim(),
      isHost: false,
      role: null,
      team: null,
      isAlive: true,
      isConnected: true,
      reconnectToken,
      attributes: { 
        isMuted: false,
        selfHealCount: 0,
      },
    };

    const added = room.addPlayer(newPlayer);
    if (!added) {
      return { success: false, error: "Room is full or game already started" };
    }

    // Store reconnect token
    this.reconnectTokens.set(reconnectToken, {
      playerId: newPlayer.id,
      roomId,
      expiresAt: Date.now() + 3 * 60 * 60 * 1000,
    });

    return { success: true, room, player: newPlayer };
  }

  // NEW: Reconnection system
  reconnectPlayer(
    token: string,
    newSocketId: string,
    io: Server
  ): { success: boolean; room?: Room; player?: Player; error?: string } {
    const reconnectInfo = this.reconnectTokens.get(token);
    
    if (!reconnectInfo) {
      return { success: false, error: "Invalid reconnect token" };
    }

    if (Date.now() > reconnectInfo.expiresAt) {
      this.reconnectTokens.delete(token);
      return { success: false, error: "Reconnect token expired" };
    }

    const room = this.rooms.get(reconnectInfo.roomId);
    if (!room) {
      return { success: false, error: "Room no longer exists" };
    }

    const player = room.players.get(reconnectInfo.playerId);
    if (!player) {
      return { success: false, error: "Player not found in room" };
    }

    // Update player connection
    player.socketId = newSocketId;
    player.isConnected = true;
    player.disconnectedAt = undefined;

    // Broadcast reconnection
    io.to(room.id).emit("game:player_reconnected", {
      playerId: player.id,
      username: player.username,
    });

    room.broadcastGameState(io);

    return { success: true, room, player };
  }

  // NEW: Handle disconnection
  handleDisconnect(socketId: string, io: Server): void {
    this.rooms.forEach(room => {
      const player = room.getPlayerBySocket(socketId);
      if (player) {
        player.isConnected = false;
        player.disconnectedAt = Date.now();

        // Notify room
        io.to(room.id).emit("game:player_disconnected", {
          playerId: player.id,
          username: player.username,
        });

        room.broadcastGameState(io);

        // If in lobby and host disconnects, transfer host or close room
        if (room.state.phase === "LOBBY" && player.isHost) {
          const alivePlayers = Array.from(room.players.values()).filter(
            p => p.id !== player.id
          );
          
          if (alivePlayers.length > 0) {
            // Transfer host to next player
            alivePlayers[0].isHost = true;
            io.to(room.id).emit("game:host_transferred", {
              newHostId: alivePlayers[0].id,
            });
          } else {
            // Empty room, clean it up
            room.cleanup();
            this.rooms.delete(room.id);
          }
        }
      }
    });
  }

  // NEW: Automatic cleanup of inactive rooms
  private startCleanupInterval() {
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      const INACTIVE_TIMEOUT = 30 * 60 * 1000; // 30 minutes
      const DISCONNECT_GRACE_PERIOD = 5 * 60 * 1000; // 5 minutes

      this.rooms.forEach((room, roomId) => {
        // Clean up rooms with no connected players
        const connectedPlayers = Array.from(room.players.values()).filter(
          p => p.isConnected
        );

        if (connectedPlayers.length === 0) {
          const allDisconnected = Array.from(room.players.values()).every(
            p => p.disconnectedAt && (now - p.disconnectedAt) > DISCONNECT_GRACE_PERIOD
          );

          if (allDisconnected || room.state.phase === "LOBBY") {
            console.log(`Cleaning up inactive room: ${roomId}`);
            room.cleanup();
            this.rooms.delete(roomId);
          }
        }

        // Clean up lobby rooms that are too old
        if (room.state.phase === "LOBBY" && now - room.createdAt > INACTIVE_TIMEOUT) {
          console.log(`Cleaning up old lobby: ${roomId}`);
          room.cleanup();
          this.rooms.delete(roomId);
        }
      });

      // Clean up expired reconnect tokens
      this.reconnectTokens.forEach((info, token) => {
        if (now > info.expiresAt) {
          this.reconnectTokens.delete(token);
        }
      });
    }, 60 * 1000); // Run every minute
  }

  // NEW: Get all active rooms (for admin/debugging)
  public getActiveRooms(): Array<{ id: string; players: number; phase: string }> {
    return Array.from(this.rooms.values()).map(room => ({
      id: room.id,
      players: room.players.size,
      phase: room.state.phase,
    }));
  }

  public cleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.rooms.forEach(room => room.cleanup());
    this.rooms.clear();
  }
}

export default GameManager.getInstance();