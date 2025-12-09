// src/services/socket.ts
import { io, Socket } from 'socket.io-client';

const URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:4000';

const RECONNECT_TOKEN_KEY = 'mafia_reconnect_token';
const ROOM_ID_KEY = 'mafia_room_id';

class SocketService {
  public socket: Socket | null = null;
  private heartbeatInterval: number | null = null;

  /**
   * Connect to the server
   * Attempts to reconnect using saved token if available
   */
  connect(): Socket {
    if (!this.socket || !this.socket.connected) {
      this.socket = io(URL, {
        autoConnect: true,
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        timeout: 20000,
        transports: ['websocket', 'polling'],
      });

      this.setupConnectionHandlers();
    }

    if (!this.socket.connected) {
      this.socket.connect();
    }

    return this.socket;
  }

  /**
   * Setup connection event handlers
   */
  private setupConnectionHandlers() {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('✅ Socket connected:', this.socket?.id);
      
      // Attempt to reconnect to previous room if token exists
      const token = this.getReconnectToken();
      const roomId = this.getRoomId();
      
      if (token && roomId) {
        console.log('🔄 Attempting to reconnect with token...');
        this.emit('lobby:reconnect', { token });
      }
    });

    this.socket.on('disconnect', (reason) => {
      console.log('❌ Socket disconnected:', reason);
      
      // If the disconnection was due to io server disconnect, clear the token
      if (reason === 'io server disconnect') {
        // Server kicked us out - clear saved data
        this.clearReconnectToken();
        this.clearRoomId();
      }
    });

    this.socket.on('connect_error', (error) => {
      console.error('❌ Connection error:', error.message);
    });

    this.socket.on('reconnect', (attemptNumber) => {
      console.log(`✅ Reconnected after ${attemptNumber} attempts`);
    });

    this.socket.on('reconnect_attempt', (attemptNumber) => {
      console.log(`🔄 Reconnection attempt ${attemptNumber}...`);
    });

    this.socket.on('reconnect_error', (error) => {
      console.error('❌ Reconnection error:', error.message);
    });

    this.socket.on('reconnect_failed', () => {
      console.error('❌ Reconnection failed - max attempts reached');
      this.clearReconnectToken();
      this.clearRoomId();
    });
  }

  /**
   * Disconnect from the server
   */
  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.stopHeartbeat();
  }

  /**
   * Emit an event to the server
   */
  emit(event: string, data?: any) {
    if (this.socket && this.socket.connected) {
      this.socket.emit(event, data);
      console.log(`📤 Emitted: ${event}`, data);
    } else {
      console.warn(`⚠️ Cannot emit ${event} - socket not connected`);
    }
  }

  /**
   * Check if socket is currently connected
   */
  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  /**
   * Start heartbeat/ping to keep connection alive
   */
  startHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    this.heartbeatInterval = setInterval(() => {
      if (this.socket && this.socket.connected) {
        this.emit('ping');
      }
    }, 30000); // Ping every 30 seconds
  }

  /**
   * Stop heartbeat
   */
  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  // ============================================================
  // RECONNECT TOKEN MANAGEMENT
  // ============================================================

  /**
   * Save reconnect token to localStorage
   */
  saveReconnectToken(token: string) {
    try {
      localStorage.setItem(RECONNECT_TOKEN_KEY, token);
      console.log('💾 Reconnect token saved');
    } catch (error) {
      console.error('Failed to save reconnect token:', error);
    }
  }

  /**
   * Get reconnect token from localStorage
   */
  getReconnectToken(): string | null {
    try {
      return localStorage.getItem(RECONNECT_TOKEN_KEY);
    } catch (error) {
      console.error('Failed to get reconnect token:', error);
      return null;
    }
  }

  /**
   * Clear reconnect token from localStorage
   */
  clearReconnectToken() {
    try {
      localStorage.removeItem(RECONNECT_TOKEN_KEY);
      console.log('🗑️ Reconnect token cleared');
    } catch (error) {
      console.error('Failed to clear reconnect token:', error);
    }
  }

  /**
   * Save room ID to localStorage
   */
  saveRoomId(roomId: string) {
    try {
      localStorage.setItem(ROOM_ID_KEY, roomId);
      console.log('💾 Room ID saved');
    } catch (error) {
      console.error('Failed to save room ID:', error);
    }
  }

  /**
   * Get room ID from localStorage
   */
  getRoomId(): string | null {
    try {
      return localStorage.getItem(ROOM_ID_KEY);
    } catch (error) {
      console.error('Failed to get room ID:', error);
      return null;
    }
  }

  /**
   * Clear room ID from localStorage
   */
  clearRoomId() {
    try {
      localStorage.removeItem(ROOM_ID_KEY);
      console.log('🗑️ Room ID cleared');
    } catch (error) {
      console.error('Failed to clear room ID:', error);
    }
  }

  /**
   * Clear all saved session data
   */
  clearSession() {
    this.clearReconnectToken();
    this.clearRoomId();
  }

  // ============================================================
  // UTILITY METHODS
  // ============================================================

  /**
   * Wait for socket to be connected (useful for initialization)
   */
  async waitForConnection(timeoutMs: number = 5000): Promise<boolean> {
    if (this.socket?.connected) {
      return true;
    }

    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        resolve(false);
      }, timeoutMs);

      this.socket?.once('connect', () => {
        clearTimeout(timeout);
        resolve(true);
      });
    });
  }

  /**
   * Get the socket instance (for direct access if needed)
   */
  getSocket(): Socket | null {
    return this.socket;
  }
}

// Export a singleton instance
const socketService = new SocketService();
export default socketService;