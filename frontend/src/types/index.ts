// src/types/index.ts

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

export interface Player {
  id: string;
  username: string;
  role: Role | null;
  team: Team | null;
  isAlive: boolean;
  isHost: boolean;
  isConnected: boolean;
  reconnectToken?: string; // Only visible to the player themselves
  attributes: {
    isMuted: boolean;
    isSpeaking?: boolean; // For UI animations
  };
}

export interface GameState {
  roomId: string | null;
  phase: GamePhase;
  timer: number;
  turn: number;
  myId: string | null;
  activeSpeakerId: string | null;
  speakingOrder?: string[];
  lastVictimId?: string | null;
  pausedBy?: string | null;
  pausedAt?: number;
}

export interface RoomConfig {
  maxPlayers: number;
  includeManiac: boolean;
  roundDuration: number;
  roleRevealDuration?: number;
  nightDuration?: number;
  dayDiscussionDuration?: number;
  dayVotingDuration?: number;
  lastWordsDuration?: number;
  speakingTimeDuration?: number;
  allowSelfHeal?: boolean;
  maxSelfHeals?: number;
  doctorConsecutiveHealBlock?: boolean;
}

export interface ChatMessage {
  id: string;
  senderName: string;
  text: string;
  scope: "GLOBAL" | "MAFIA" | "SYSTEM";
  timestamp: number;
}

export interface GameLogEntry {
  turn: number;
  phase: GamePhase;
  events: string[];
  deaths: string[];
  timestamp: number;
}

// ============================================================
// SOCKET EVENT PAYLOADS
// ============================================================

export interface RoomSyncPayload {
  roomId: string;
  config: RoomConfig;
  gameState: {
    phase: GamePhase;
    timer: number;
    turn: number;
    myId: string | null;
    activeSpeakerId: string | null;
    speakingOrder?: string[];
    lastVictimId?: string | null;
    pausedBy?: string | null;
    pausedAt?: number;
  };
  players: Player[];
  me?: Player;
  gameLog?: GameLogEntry[];
}

export interface PhaseChangeEvent {
  newPhase: GamePhase;
  events: string[];
  deaths: string[];
  speakingOrder?: string[];
  activeSpeaker?: string | null;
  victimId?: string | null;
}

export interface GameOverEvent {
  winner: Team;
  players: Player[];
}

export interface VoteUpdateEvent {
  voterId: string;
  voterName: string;
  candidateId: string;
}

export interface InvestigationResult {
  targetId: string;
  targetName: string;
  isMafia: boolean;
}

export interface TeammateActionEvent {
  actorId: string;
  actorName: string;
  targetId: string;
}

export interface PlayerConnectionEvent {
  playerId: string;
  username: string;
}

// ============================================================
// UTILITY TYPES
// ============================================================

export type ActionType = "KILL" | "HEAL" | "INVESTIGATE" | "MANIAC_KILL" | "VOTE";

export interface VoteCount {
  candidateId: string;
  candidateName: string;
  votes: number;
  voters: string[]; // Player IDs who voted
}