export type Role =
  | "CIVILIAN"
  | "MAFIA"
  | "MAFIA_BOSS"
  | "DOCTOR"
  | "DETECTIVE"
  | "MANIAC"
  | "SPECTATOR";

export type Team = "RED" | "BLACK" | "GREY";

export type GamePhase =
  | "LOBBY"
  | "ROLE_REVEAL"
  | "NIGHT"
  | "MORNING"
  | "DAY_DISCUSSION"
  | "LAST_WORDS"
  | "DAY_VOTING"
  | "GAME_OVER"
  | "PAUSED";

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  scope: "GLOBAL" | "MAFIA" | "SYSTEM";
  timestamp: number;
}

export interface Player {
  id: string;
  dbUserId?: string;
  socketId: string;
  username: string;
  role: Role | null;
  team: Team | null;
  isAlive: boolean;
  isHost: boolean;
  isConnected: boolean; // NEW: Track connection status
  disconnectedAt?: number; // NEW: Timestamp of disconnect
  reconnectToken?: string; // NEW: For secure reconnection
  attributes: {
    isMuted: boolean;
    hasUsedSelfHeal?: boolean;
    selfHealCount?: number; // NEW: Track self-heals
    lastHealedId?: string;
    investigatedBy?: string[]; // NEW: Track who investigated this player
  };
}

export interface RoomConfig {
  maxPlayers: number;
  includeManiac: boolean;
  roundDuration: number;
  roleRevealDuration?: number; // NEW
  nightDuration?: number; // NEW
  dayDiscussionDuration?: number; // NEW
  dayVotingDuration?: number; // NEW
  lastWordsDuration?: number; // NEW
  speakingTimeDuration?: number; // NEW: For personal minute
  allowSelfHeal?: boolean; // NEW
  maxSelfHeals?: number; // NEW
  doctorConsecutiveHealBlock?: boolean; // NEW
}

export interface GameState {
  phase: GamePhase;
  turn: number;
  timer: number;
  myId: string | null;
  activeSpeakerId: string | null;
  speakingOrder?: string[];
  lastVictimId?: string | null;
  pausedBy?: string | null; 
  pausedAt?: number; 
}

export type ActionType = "KILL" | "HEAL" | "INVESTIGATE" | "MANIAC_KILL";

export interface NightRecord {
  mafiaVotes: Map<string, string>;
  mafiaTarget: string | null;
  doctorTarget: string | null;
  maniacTarget: string | null;
  detectiveTarget: string | null;
}

export interface DayState {
  votes: Map<string, string>;
  isVotingOpen: boolean;
}

export interface GameLogEntry {
  turn: number;
  phase: GamePhase;
  events: string[];
  deaths: string[];
  timestamp: number;
}

export interface ReconnectInfo {
  playerId: string;
  token: string;
  roomId: string;
}

// NEW: Vote tracking for real-time updates
export interface VoteInfo {
  voterId: string;
  candidateId: string;
  timestamp: number;
}