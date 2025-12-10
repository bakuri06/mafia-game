import React, { createContext, useContext, useEffect, useReducer } from "react";
import socketService from "../services/socket";
import type { 
  GameState, 
  Player, 
  RoomSyncPayload, 
  ChatMessage,
  PhaseChangeEvent,
  GameOverEvent,
  VoteUpdateEvent,
  InvestigationResult,
  GameLogEntry,
  RoomConfig
} from "../types";
import { notification, message } from "antd";

interface State {
  isConnected: boolean;
  isReconnecting: boolean;
  gameState: GameState;
  players: Player[];
  messages: ChatMessage[];
  error: string | null;
  gameLog: GameLogEntry[];
  currentVotes: Map<string, string>;
  myCurrentAction: { action: string; targetId: string } | null;
  config: RoomConfig | null;
}

const initialState: State = {
  isConnected: false,
  isReconnecting: false,
  gameState: {
    roomId: null,
    phase: "LOBBY",
    timer: 0,
    turn: 0,
    myId: null,
    activeSpeakerId: null,
    speakingOrder: [],
  },
  players: [],
  messages: [],
  error: null,
  gameLog: [],
  currentVotes: new Map(),
  myCurrentAction: null,
  config: null,
};

type Action =
  | { type: "CONNECTED" }
  | { type: "DISCONNECTED" }
  | { type: "RECONNECTING" }
  | { type: "SYNC_ROOM"; payload: RoomSyncPayload }
  | { type: "UPDATE_PLAYERS"; payload: Player[] }
  | { type: "UPDATE_TIMER"; payload: number }
  | { type: "SET_ERROR"; payload: string }
  | { type: "CLEAR_ERROR" }
  | { type: "NEW_MESSAGE"; payload: ChatMessage }
  | { type: "PHASE_CHANGE"; payload: PhaseChangeEvent }
  | { type: "GAME_OVER"; payload: GameOverEvent }
  | { type: "VOTE_UPDATE"; payload: VoteUpdateEvent }
  | { type: "VOTE_CANCELLED"; payload: string }
  | { type: "SET_MY_ACTION"; payload: { action: string; targetId: string } | null }
  | { type: "PLAYER_DISCONNECTED"; payload: { playerId: string; username: string } }
  | { type: "PLAYER_RECONNECTED"; payload: { playerId: string; username: string } };

const gameReducer = (state: State, action: Action): State => {
  switch (action.type) {
    case "CONNECTED":
      return { ...state, isConnected: true, isReconnecting: false, error: null };
    
    case "DISCONNECTED":
      return { ...state, isConnected: false };
    
    case "RECONNECTING":
      return { ...state, isReconnecting: true };
    
    case "SYNC_ROOM":
      //  Save reconnect token and roomId if provided
      if (action.payload.me?.reconnectToken) {
        socketService.saveReconnectToken(action.payload.me.reconnectToken);
      }
      if (action.payload.roomId) {
        socketService.saveRoomId(action.payload.roomId);
      }
      
      return {
        ...state,
        isReconnecting: false,
        gameState: {
          roomId: action.payload.roomId,
          phase: action.payload.gameState.phase,
          timer: action.payload.gameState.timer,
          turn: action.payload.gameState.turn || 0,
          myId: action.payload.me?.id || state.gameState.myId,
          activeSpeakerId: action.payload.gameState.activeSpeakerId,
          speakingOrder: action.payload.gameState.speakingOrder,
          lastVictimId: action.payload.gameState.lastVictimId,
          pausedBy: action.payload.gameState.pausedBy,
          pausedAt: action.payload.gameState.pausedAt,
        },
        players: action.payload.players,
        gameLog: action.payload.gameLog || state.gameLog,
        config: action.payload.config || state.config,
        error: null,
      };
    
    case "UPDATE_PLAYERS":
      return { ...state, players: action.payload };
    
    case "UPDATE_TIMER":
      return {
        ...state,
        gameState: { ...state.gameState, timer: action.payload },
      };
    
    case "SET_ERROR":
      return { ...state, error: action.payload };
    
    case "CLEAR_ERROR":
      return { ...state, error: null };
    
    case "NEW_MESSAGE":
      return { 
        ...state, 
        messages: [...state.messages, action.payload].slice(-100)
      };
    
    case "PHASE_CHANGE":
      const systemMessages: ChatMessage[] = action.payload.events.map((event, i) => ({
        id: `system-${Date.now()}-${i}`,
        senderName: "SYSTEM",
        text: event,
        scope: "SYSTEM" as const,
        timestamp: Date.now(),
      }));
      
      return {
        ...state,
        messages: [...state.messages, ...systemMessages].slice(-100),
        gameState: {
          ...state.gameState,
          phase: action.payload.newPhase,
          activeSpeakerId: action.payload.activeSpeaker || null,
          speakingOrder: action.payload.speakingOrder || state.gameState.speakingOrder,
          lastVictimId: action.payload.victimId,
        },
        currentVotes: new Map(),
        myCurrentAction: null,
      };
    
    case "GAME_OVER":
      // Clear session data on game over
      socketService.clearSession();
      
      return {
        ...state,
        gameState: { ...state.gameState, phase: "GAME_OVER" },
        players: action.payload.players,
      };
    
    case "VOTE_UPDATE":
      const newVotes = new Map(state.currentVotes);
      newVotes.set(action.payload.voterId, action.payload.candidateId);
      return { ...state, currentVotes: newVotes };
    
    case "VOTE_CANCELLED":
      const votesAfterCancel = new Map(state.currentVotes);
      votesAfterCancel.delete(action.payload);
      return { ...state, currentVotes: votesAfterCancel };
    
    case "SET_MY_ACTION":
      return { ...state, myCurrentAction: action.payload };
    
    case "PLAYER_DISCONNECTED":
      return {
        ...state,
        players: state.players.map(p => 
          p.id === action.payload.playerId 
            ? { ...p, isConnected: false }
            : p
        ),
      };
    
    case "PLAYER_RECONNECTED":
      return {
        ...state,
        players: state.players.map(p => 
          p.id === action.payload.playerId 
            ? { ...p, isConnected: true }
            : p
        ),
      };
    
    default:
      return state;
  }
};

interface GameContextType extends State {
  joinRoom: (roomId: string, username: string) => void;
  createRoom: (username: string, config: RoomConfig) => void;
  leaveRoom: () => void;
  startGame: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  sendAction: (action: string, targetId: string) => void;
  cancelAction: () => void;
  sendVote: (candidateId: string) => void;
  cancelVote: () => void;
  sendMessage: (text: string) => void;
  requestStateSync: () => void;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  useEffect(() => {
    const socket = socketService.connect();
    socketService.startHeartbeat();

    // Connection events
    socket.on("connect", () => {
      console.log("Connected to server");
      dispatch({ type: "CONNECTED" });
    });

    socket.on("disconnect", () => {
      console.log("Disconnected from server");
      dispatch({ type: "DISCONNECTED" });
      dispatch({ type: "RECONNECTING" });
      message.warning("Connection lost. Attempting to reconnect...");
    });

    socket.on("reconnect", () => {
      console.log("Reconnected to server");
      message.success("Reconnected!");
    });

    // Lobby events
    socket.on("lobby:joined", (payload: RoomSyncPayload) => {
      dispatch({ type: "SYNC_ROOM", payload });
      message.success("Joined room successfully!");
    });

    socket.on("lobby:reconnected", (payload: RoomSyncPayload) => {
      dispatch({ type: "SYNC_ROOM", payload });
      message.success("Reconnected to game!");
    });

    socket.on("lobby:player_joined", (data: { player: Player }) => {
      notification.info({
        title: "Player Joined",
        message: "Player Joined",
        description: `${data.player.username} joined the room`,
        placement: "topRight",
        duration: 3,
      });
    });

    socket.on("lobby:player_left", (data: { playerId: string; username: string }) => {
      notification.info({
        title: "Player Left",
        message: "Player Left",
        description: `${data.username} left the room`,
        placement: "topRight",
        duration: 3,
      });
    });

    socket.on("lobby:update", ({ players }: { players: Player[] }) => {
      dispatch({ type: "UPDATE_PLAYERS", payload: players });
    });

    socket.on("lobby:config_updated", ({ }: { config: RoomConfig }) => {
      message.info("Room settings updated");
    });

    socket.on("lobby:left", () => {
      socketService.clearSession();
      message.info("Left room");
    });

    // Game events
    socket.on("game:update", (payload: RoomSyncPayload) => {
      dispatch({ type: "SYNC_ROOM", payload });
    });

    socket.on("game:timer", ({ time }: { time: number }) => {
      dispatch({ type: "UPDATE_TIMER", payload: time });
    });

    socket.on("game:phase_change", (payload: PhaseChangeEvent) => {
      dispatch({ type: "PHASE_CHANGE", payload });
      
      notification.warning({
        title: "Phase Change",
        message: "Phase Change",
        description: `Entering ${payload.newPhase.replace(/_/g, " ")} phase`,
        placement: "top",
        duration: 4,
      });
    });

    socket.on("game:over", (payload: GameOverEvent) => {
      dispatch({ type: "GAME_OVER", payload });
      
      const teamNames = {
        RED: "Civilians",
        BLACK: "Mafia",
        GREY: "Maniac"
      };
      
      notification.success({
        title: "Game Over!",
        message: "Game Over!",
        description: `${teamNames[payload.winner]} team wins!`,
        placement: "top",
        duration: 0,
      });
    });

    socket.on("game:system_message", (msg: string) => {
      notification.info({
        title: "Game Event",
        message: "Game Event",
        description: msg,
        placement: "topRight",
        duration: 4,
      });
    });

    // Action confirmations
    socket.on("game:action_confirmed", (data: { action: string; targetId: string }) => {
      dispatch({ type: "SET_MY_ACTION", payload: data });
      message.success("Action registered!");
    });

    socket.on("game:action_cancelled", () => {
      dispatch({ type: "SET_MY_ACTION", payload: null });
      message.info("Action cancelled");
    });

    socket.on("game:vote_confirmed", () => {
      message.success("Vote registered!");
    });

    socket.on("game:vote_cancelled_confirmed", () => {
      message.info("Vote cancelled");
    });

    // Vote tracking
    socket.on("game:vote_update", (payload: VoteUpdateEvent) => {
      dispatch({ type: "VOTE_UPDATE", payload });
    });

    socket.on("game:vote_cancelled", (data: { voterId: string }) => {
      dispatch({ type: "VOTE_CANCELLED", payload: data.voterId });
    });

    socket.on("game:vote_results", (data: any) => {
      console.log("Final vote results:", data);
    });

    // Detective investigation
    socket.on("game:investigation_result", (result: InvestigationResult) => {
      notification.warning({
        title: 'Investigation Result',
        message: "Investigation Result",
        description: `${result.targetName} is ${result.isMafia ? "⚫ MAFIA" : "🟢 NOT MAFIA"}`,
        placement: "top",
        duration: 8,
      });
    });

    // Connection tracking
    socket.on("game:player_disconnected", (data: { playerId: string; username: string }) => {
      dispatch({ type: "PLAYER_DISCONNECTED", payload: data });
      message.warning(`${data.username} disconnected`);
    });

    socket.on("game:player_reconnected", (data: { playerId: string; username: string }) => {
      dispatch({ type: "PLAYER_RECONNECTED", payload: data });
      message.success(`${data.username} reconnected`);
    });

    socket.on("game:host_transferred", () => {
      message.info("Host has been transferred");
    });

    // Pause/Resume
    socket.on("game:paused", (data: { by: string }) => {
      notification.warning({
        title: "Game Paused",
        message: "Game Paused",
        description: `Game paused by ${data.by}`,
        placement: "top",
        duration: 0,
      });
    });

    socket.on("game:resumed", (data: { by: string }) => {
      notification.success({
        title: "Game Resumed",
        message: "Game Resumed",
        description: `Game resumed by ${data.by}`,
        placement: "top",
        duration: 3,
      });
    });

    // Chat
    socket.on("game:chat", (chatMessage: ChatMessage) => {
      dispatch({ type: "NEW_MESSAGE", payload: chatMessage });
    });

    // Errors
    socket.on("error", (err: { message: string }) => {
      dispatch({ type: "SET_ERROR", payload: err.message });
      message.error(err.message);
      setTimeout(() => dispatch({ type: "CLEAR_ERROR" }), 5000);
    });

    return () => {
      socket.off();
      socketService.stopHeartbeat();
    };
  }, []);

  const joinRoom = (roomId: string, username: string) => {
    socketService.emit("lobby:join", { roomId: roomId.toUpperCase(), username });
  };

  const createRoom = (username: string, config: RoomConfig) => {
    socketService.emit("lobby:create", { username, config });
  };

  const leaveRoom = () => {
    if (state.gameState.roomId) {
      socketService.emit("lobby:leave", { roomId: state.gameState.roomId });
    }
  };

  const startGame = () => {
    if (state.gameState.roomId) {
      socketService.emit("game:start", { roomId: state.gameState.roomId });
    }
  };

  const pauseGame = () => {
    if (state.gameState.roomId) {
      socketService.emit("game:pause", { roomId: state.gameState.roomId });
    }
  };

  const resumeGame = () => {
    if (state.gameState.roomId) {
      socketService.emit("game:resume", { roomId: state.gameState.roomId });
    }
  };

  const sendAction = (action: string, targetId: string) => {
    if (state.gameState.roomId) {
      socketService.emit("game:action", {
        roomId: state.gameState.roomId,
        action,
        targetId,
      });
    }
  };

  const cancelAction = () => {
    if (state.gameState.roomId) {
      socketService.emit("game:action_cancel", { roomId: state.gameState.roomId });
    }
  };

  const sendVote = (candidateId: string) => {
    if (state.gameState.roomId) {
      socketService.emit("game:vote", {
        roomId: state.gameState.roomId,
        candidateId,
      });
    }
  };

  const cancelVote = () => {
    if (state.gameState.roomId) {
      socketService.emit("game:vote_cancel", { roomId: state.gameState.roomId });
    }
  };

  const sendMessage = (text: string) => {
    if (state.gameState.roomId && text.trim()) {
      socketService.emit("game:chat_send", {
        roomId: state.gameState.roomId,
        text: text.trim(),
      });
    }
  };

  const requestStateSync = () => {
    if (state.gameState.roomId) {
      socketService.emit("game:request_state", { roomId: state.gameState.roomId });
    }
  };

  return (
    <GameContext.Provider
      value={{
        ...state,
        joinRoom,
        createRoom,
        leaveRoom,
        startGame,
        pauseGame,
        resumeGame,
        sendAction,
        cancelAction,
        sendVote,
        cancelVote,
        sendMessage,
        requestStateSync,
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export const useGame = () => {
  const context = useContext(GameContext);
  if (!context) throw new Error("useGame must be used within a GameProvider");
  return context;
};