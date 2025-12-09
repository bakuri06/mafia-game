// src/engine/Room.ts
import {
  Player,
  RoomConfig,
  GameState,
  NightRecord,
  ActionType,
  Team,
  GameLogEntry,
} from "../types/game";
import { Server } from "socket.io";
import { distributeRoles } from "./roles";
import { MatchService } from "../services/MatchService";
import { v4 as uuidv4 } from "uuid";

export class Room {
  public id: string;
  public players: Map<string, Player>;
  public config: RoomConfig;
  public state: GameState;
  public createdAt: number;
  public lastActivityAt: number;
  public gameLog: GameLogEntry[] = [];

  private timerInterval: NodeJS.Timeout | null = null;
  private pausedTimeRemaining: number = 0;

  private nightActions: NightRecord = {
    mafiaVotes: new Map(),
    mafiaTarget: null,
    doctorTarget: null,
    maniacTarget: null,
    detectiveTarget: null,
  };

  public dayVotes: Map<string, string> = new Map();
  private previousPhaseBeforePause: GameState["phase"] | null = null;

  constructor(id: string, hostPlayer: Player, config: RoomConfig) {
    this.id = id;
    this.players = new Map();
    this.createdAt = Date.now();
    this.lastActivityAt = Date.now();

    // Set default config values
    this.config = {
      ...config,
      roleRevealDuration: config.roleRevealDuration || 10,
      nightDuration: config.nightDuration || 30,
      dayDiscussionDuration: config.dayDiscussionDuration || 60,
      dayVotingDuration: config.dayVotingDuration || 30,
      lastWordsDuration: config.lastWordsDuration || 15,
      speakingTimeDuration: config.speakingTimeDuration || 30,
      allowSelfHeal: config.allowSelfHeal !== false,
      maxSelfHeals: config.maxSelfHeals || 1,
      doctorConsecutiveHealBlock: config.doctorConsecutiveHealBlock !== false,
    };

    this.state = {
      phase: "LOBBY",
      turn: 0,
      timer: 0,
      myId: null,
      activeSpeakerId: null,
      speakingOrder: [],
    };

    this.addPlayer(hostPlayer);
  }

  // --- PLAYER MANAGEMENT ---
  addPlayer(player: Player): boolean {
    if (this.players.size >= this.config.maxPlayers) return false;
    if (this.state.phase !== "LOBBY") return false;

    this.players.set(player.id, player);
    this.updateActivity();
    return true;
  }

  getPlayerBySocket(socketId: string): Player | undefined {
    return Array.from(this.players.values()).find(
      (p) => p.socketId === socketId
    );
  }

  removePlayer(playerId: string): void {
    this.players.delete(playerId);
    this.updateActivity();
  }

  private updateActivity(): void {
    this.lastActivityAt = Date.now();
  }

  // --- CHAT LOGIC ---
  public handleChat(playerSocketId: string, text: string, io: Server) {
    const player = this.getPlayerBySocket(playerSocketId);
    if (!player) return;

    // Validate message
    if (!text || text.trim().length === 0) return;
    if (text.length > 500) return; // Max message length

    // Check if player can speak
    if (!player.isAlive && this.state.phase !== "GAME_OVER") return;
    if (player.attributes.isMuted) return;

    let scope: "GLOBAL" | "MAFIA" = "GLOBAL";

    if (this.state.phase === "NIGHT") {
      if (player.team !== "BLACK") return;
      scope = "MAFIA";
    }

    const msgPayload = {
      id: uuidv4(),
      senderName: player.username,
      text: text.trim(),
      scope,
      timestamp: Date.now(),
    };

    if (scope === "MAFIA") {
      const mafiaSockets = Array.from(this.players.values())
        .filter((p) => p.team === "BLACK")
        .map((p) => p.socketId);

      io.to(mafiaSockets).emit("game:chat", msgPayload);
    } else {
      io.to(this.id).emit("game:chat", msgPayload);
    }

    this.updateActivity();
  }

  // --- GAME LOOP & TIMER ---
  public startGame(io: Server): boolean {
    if (this.players.size < 5) return false;
    if (this.state.phase !== "LOBBY") return false;

    // Check all players are connected
    const disconnectedPlayers = Array.from(this.players.values()).filter(
      (p) => !p.isConnected
    );
    if (disconnectedPlayers.length > 0) return false;

    const roles = distributeRoles(this.players.size, this.config.includeManiac);
    Array.from(this.players.values()).forEach((player, index) => {
      player.role = roles[index];
      player.isAlive = true;

      if (["MAFIA", "MAFIA_BOSS"].includes(player.role)) {
        player.team = "BLACK";
      } else if (player.role === "MANIAC") {
        player.team = "GREY";
      } else {
        player.team = "RED";
      }
    });

    this.state.phase = "ROLE_REVEAL";
    this.state.timer = this.config.roleRevealDuration!;
    this.state.turn = 0;

    this.logEvent("Game started", []);

    this.broadcastGameState(io);
    this.startIntervalLoop(io);

    return true;
  }

  private startIntervalLoop(io: Server) {
    if (this.timerInterval) clearInterval(this.timerInterval);

    this.timerInterval = setInterval(() => {
      if (this.state.phase === "PAUSED") return;

      this.state.timer--;
      io.to(this.id).emit("game:timer", { time: this.state.timer });

      if (this.state.timer <= 0) {
        this.nextPhase(io);
      }
    }, 1000);
  }

  // --- PAUSE/RESUME ---
  public pauseGame(playerId: string, io: Server): boolean {
    const player = this.players.get(playerId);
    if (!player || !player.isHost) return false;
    if (this.state.phase === "LOBBY" || this.state.phase === "GAME_OVER")
      return false;
    if (this.state.phase === "PAUSED") return false;

    this.previousPhaseBeforePause = this.state.phase;
    this.pausedTimeRemaining = this.state.timer;
    this.state.phase = "PAUSED";
    this.state.pausedBy = playerId;
    this.state.pausedAt = Date.now();

    io.to(this.id).emit("game:paused", { by: player.username });
    this.broadcastGameState(io);
    return true;
  }

  public resumeGame(playerId: string, io: Server): boolean {
    const player = this.players.get(playerId);
    if (!player || !player.isHost) return false;
    if (this.state.phase !== "PAUSED") return false;
    if (!this.previousPhaseBeforePause) return false;

    this.state.phase = this.previousPhaseBeforePause;
    this.state.timer = this.pausedTimeRemaining;
    this.state.pausedBy = undefined;
    this.state.pausedAt = undefined;
    this.previousPhaseBeforePause = null;

    io.to(this.id).emit("game:resumed", { by: player.username });
    this.broadcastGameState(io);
    return true;
  }

  // --- STATE MACHINE ---
  private nextPhase(io: Server) {
    const events: string[] = [];

    switch (this.state.phase) {
      case "ROLE_REVEAL":
        this.transitionToNight(io);
        break;

      case "NIGHT":
        this.transitionFromNight(io);
        break;

      case "DAY_DISCUSSION":
        this.transitionToVoting(io);
        break;

      case "DAY_VOTING":
        this.transitionFromVoting(io);
        break;

      case "LAST_WORDS":
        this.transitionAfterLastWords(io);
        break;
    }

    this.broadcastGameState(io);
  }

  private transitionToNight(io: Server) {
    this.state.phase = "NIGHT";
    this.state.timer = this.config.nightDuration!;
    this.resetNightActions();

    const systemMsg = "Night has fallen. Special roles, make your moves.";
    io.to(this.id).emit("game:system_message", systemMsg);
    this.logEvent(systemMsg, []);
  }

  private transitionFromNight(io: Server) {
    const nightResults = this.resolveNightLogic(io);

    this.state.turn++;
    this.logEvent("Night ended", nightResults.deaths, nightResults.events);

    // Check for immediate win (e.g., Maniac kills last civilian)
    if (this.checkWinCondition(io)) {
      return;
    }

    // Generate speaking order for day discussion
    const alivePlayers = Array.from(this.players.values()).filter(
      (p) => p.isAlive
    );
    this.state.speakingOrder = this.shuffleArray(alivePlayers.map((p) => p.id));
    this.state.activeSpeakerId = this.state.speakingOrder[0] || null;

    this.state.phase = "DAY_DISCUSSION";
    this.state.timer = this.config.dayDiscussionDuration!;

    io.to(this.id).emit("game:phase_change", {
      newPhase: "DAY_DISCUSSION",
      events: nightResults.events,
      deaths: nightResults.deaths,
      speakingOrder: this.state.speakingOrder,
      activeSpeaker: this.state.activeSpeakerId,
    });
  }

  private transitionToVoting(io: Server) {
    this.state.phase = "DAY_VOTING";
    this.state.timer = this.config.dayVotingDuration!;
    this.state.activeSpeakerId = null;

    io.to(this.id).emit("game:system_message", "Voting phase has begun!");
  }

  // src/engine/Room.ts (Part 2/2 - continuation)

  private transitionFromVoting(io: Server) {
    const dayResults = this.resolveDayLogic(io);

    this.logEvent("Voting ended", dayResults.deaths, dayResults.events);

    if (dayResults.deaths.length > 0) {
      // Someone was lynched - give them last words
      this.state.phase = "LAST_WORDS";
      this.state.timer = this.config.lastWordsDuration!;
      this.state.lastVictimId = dayResults.deaths[0];

      const victim = this.players.get(dayResults.deaths[0]);
      if (victim) {
        // Unmute the victim temporarily
        victim.attributes.isMuted = false;
      }

      io.to(this.id).emit("game:phase_change", {
        newPhase: "LAST_WORDS",
        events: dayResults.events,
        deaths: dayResults.deaths,
        victimId: dayResults.deaths[0],
      });
    } else {
      // No one lynched, go to night
      this.transitionToNightAfterDay(io, dayResults.events);
    }
  }

  private transitionAfterLastWords(io: Server) {
    // Mute the victim again
    if (this.state.lastVictimId) {
      const victim = this.players.get(this.state.lastVictimId);
      if (victim) {
        victim.attributes.isMuted = true;
      }
    }

    this.transitionToNightAfterDay(io, []);
  }

  private transitionToNightAfterDay(io: Server, events: string[]) {
    if (this.checkWinCondition(io)) {
      return;
    }

    this.state.phase = "NIGHT";
    this.state.timer = this.config.nightDuration!;
    this.state.lastVictimId = undefined;
    this.dayVotes.clear();
    this.resetNightActions();

    io.to(this.id).emit("game:phase_change", {
      newPhase: "NIGHT",
      events,
      deaths: [],
    });
  }

  // --- ACTION HANDLERS ---
  public handleNightAction(
    playerId: string,
    action: ActionType,
    targetId: string
  ): { success: boolean; error?: string } {
    if (this.state.phase !== "NIGHT") {
      return { success: false, error: "Not night phase" };
    }

    const actor = this.players.get(playerId);
    if (!actor || !actor.isAlive) {
      return { success: false, error: "Player not alive" };
    }

    const target = this.players.get(targetId);
    if (!target) {
      return { success: false, error: "Invalid target" };
    }

    // Validate action based on role
    if (action === "KILL") {
      if (!["MAFIA", "MAFIA_BOSS"].includes(actor.role || "")) {
        return { success: false, error: "Not mafia" };
      }

      // Mafia can't target each other
      if (target.team === "BLACK") {
        return { success: false, error: "Cannot target teammates" };
      }

      if (actor.role === "MAFIA_BOSS") {
        this.nightActions.mafiaTarget = targetId;
      } else {
        this.nightActions.mafiaVotes.set(playerId, targetId);
      }
    }

    if (action === "HEAL") {
      if (actor.role !== "DOCTOR") {
        return { success: false, error: "Not a doctor" };
      }

      // Check self-heal limit
      if (targetId === playerId) {
        if (!this.config.allowSelfHeal) {
          return { success: false, error: "Cannot heal yourself" };
        }
        if (
          (actor.attributes.selfHealCount || 0) >= this.config.maxSelfHeals!
        ) {
          return { success: false, error: "Self-heal limit reached" };
        }
      }

      // Check consecutive heal block
      if (
        this.config.doctorConsecutiveHealBlock &&
        actor.attributes.lastHealedId === targetId
      ) {
        return {
          success: false,
          error: "Cannot heal same person twice in a row",
        };
      }

      this.nightActions.doctorTarget = targetId;
    }

    if (action === "INVESTIGATE") {
      if (actor.role !== "DETECTIVE") {
        return { success: false, error: "Not a detective" };
      }

      // Can't investigate yourself
      if (targetId === playerId) {
        return { success: false, error: "Cannot investigate yourself" };
      }

      // Check if already investigated this person
      if (target.attributes.investigatedBy?.includes(playerId)) {
        return { success: false, error: "Already investigated this person" };
      }

      this.nightActions.detectiveTarget = targetId;
    }

    if (action === "MANIAC_KILL") {
      if (actor.role !== "MANIAC") {
        return { success: false, error: "Not a maniac" };
      }

      // Can't target yourself
      if (targetId === playerId) {
        return { success: false, error: "Cannot target yourself" };
      }

      this.nightActions.maniacTarget = targetId;
    }

    this.updateActivity();
    return { success: true };
  }

  // NEW: Cancel action
  public cancelNightAction(playerId: string): boolean {
    const actor = this.players.get(playerId);
    if (!actor || !actor.isAlive) return false;
    if (this.state.phase !== "NIGHT") return false;

    // Remove their action
    this.nightActions.mafiaVotes.delete(playerId);

    if (this.nightActions.doctorTarget) {
      const doctor = Array.from(this.players.values()).find(
        (p) => p.role === "DOCTOR"
      );
      if (doctor?.id === playerId) {
        this.nightActions.doctorTarget = null;
      }
    }

    if (this.nightActions.detectiveTarget) {
      const detective = Array.from(this.players.values()).find(
        (p) => p.role === "DETECTIVE"
      );
      if (detective?.id === playerId) {
        this.nightActions.detectiveTarget = null;
      }
    }

    if (this.nightActions.maniacTarget) {
      const maniac = Array.from(this.players.values()).find(
        (p) => p.role === "MANIAC"
      );
      if (maniac?.id === playerId) {
        this.nightActions.maniacTarget = null;
      }
    }

    if (actor.role === "MAFIA_BOSS") {
      this.nightActions.mafiaTarget = null;
    }

    return true;
  }

  public handleDayVote(voterId: string, targetId: string): boolean {
    if (this.state.phase !== "DAY_VOTING") return false;

    const voter = this.players.get(voterId);
    if (!voter || !voter.isAlive) return false;

    const target = this.players.get(targetId);
    if (!target || !target.isAlive) return false;

    // Can't vote for yourself
    if (voterId === targetId) return false;

    this.dayVotes.set(voterId, targetId);
    this.updateActivity();
    return true;
  }

  // NEW: Cancel day vote
  public cancelDayVote(voterId: string): boolean {
    if (this.state.phase !== "DAY_VOTING") return false;
    this.dayVotes.delete(voterId);
    return true;
  }

  // --- RESOLUTION LOGIC ---
  private resolveNightLogic(io: Server) {
    const deaths: string[] = [];
    const events: string[] = [];

    // 1. FIXED: Mafia Logic - Count votes properly
    let mafiaTarget = this.nightActions.mafiaTarget;

    if (!mafiaTarget && this.nightActions.mafiaVotes.size > 0) {
      // Count votes
      const voteCounts = new Map<string, number>();
      this.nightActions.mafiaVotes.forEach((targetId) => {
        voteCounts.set(targetId, (voteCounts.get(targetId) || 0) + 1);
      });

      // Find target with most votes
      let maxVotes = 0;
      voteCounts.forEach((count, targetId) => {
        if (count > maxVotes) {
          maxVotes = count;
          mafiaTarget = targetId;
        }
      });
    }

    // 2. Detective Logic
    if (this.nightActions.detectiveTarget) {
      const detective = Array.from(this.players.values()).find(
        (p) => p.role === "DETECTIVE" && p.isAlive
      );
      const target = this.players.get(this.nightActions.detectiveTarget);

      if (detective && target) {
        const isMafia = ["MAFIA", "MAFIA_BOSS"].includes(target.role || "");

        io.to(detective.socketId).emit("game:investigation_result", {
          targetId: target.id,
          targetName: target.username,
          isMafia,
        });

        // Track investigation
        if (!target.attributes.investigatedBy) {
          target.attributes.investigatedBy = [];
        }
        target.attributes.investigatedBy.push(detective.id);
      }
    }

    // 3. Resolve Deaths
    // Maniac kills first
    if (this.nightActions.maniacTarget) {
      deaths.push(this.nightActions.maniacTarget);
      const victim = this.players.get(this.nightActions.maniacTarget);
      events.push(`${victim?.username || "Someone"} was killed by a maniac.`);
    }

    // Mafia kill
    if (mafiaTarget) {
      if (mafiaTarget === this.nightActions.doctorTarget) {
        events.push("The Mafia attacked, but the Doctor saved the victim!");
      } else {
        if (!deaths.includes(mafiaTarget)) {
          deaths.push(mafiaTarget);
          const victim = this.players.get(mafiaTarget);
          events.push(
            `${victim?.username || "Someone"} was killed by the Mafia.`
          );
        }
      }
    }

    // Update Doctor's attributes
    if (this.nightActions.doctorTarget) {
      const doctor = Array.from(this.players.values()).find(
        (p) => p.role === "DOCTOR"
      );
      if (doctor) {
        doctor.attributes.lastHealedId = this.nightActions.doctorTarget;

        if (this.nightActions.doctorTarget === doctor.id) {
          doctor.attributes.selfHealCount =
            (doctor.attributes.selfHealCount || 0) + 1;
        }
      }
    }

    // Apply Deaths
    deaths.forEach((id) => {
      const p = this.players.get(id);
      if (p) {
        p.isAlive = false;
        p.attributes.isMuted = true;
      }
    });

    if (deaths.length === 0 && events.length === 0) {
      events.push("The night was peaceful. No one died.");
    }

    return { events, deaths };
  }

  private resolveDayLogic(io: Server) {
    // FIXED: Proper vote counting with tie handling
    const voteCounts = new Map<string, number>();
    const voteDetails = new Map<string, string[]>(); // targetId -> [voterIds]

    this.dayVotes.forEach((targetId, voterId) => {
      voteCounts.set(targetId, (voteCounts.get(targetId) || 0) + 1);

      if (!voteDetails.has(targetId)) {
        voteDetails.set(targetId, []);
      }
      voteDetails.get(targetId)!.push(voterId);
    });

    const activePlayers = Array.from(this.players.values()).filter(
      (p) => p.isAlive
    ).length;

    const events: string[] = [];
    const deaths: string[] = [];

    // Find all candidates with max votes
    let maxVotes = 0;
    const topCandidates: string[] = [];

    voteCounts.forEach((votes, candidateId) => {
      if (votes > maxVotes) {
        maxVotes = votes;
        topCandidates.length = 0;
        topCandidates.push(candidateId);
      } else if (votes === maxVotes) {
        topCandidates.push(candidateId);
      }
    });

    // Need majority to lynch (more than 50%)
    const majorityThreshold = Math.floor(activePlayers / 2) + 1;

    if (maxVotes >= majorityThreshold) {
      if (topCandidates.length === 1) {
        // Clear winner
        const victimId = topCandidates[0];
        const victim = this.players.get(victimId);

        if (victim) {
          victim.isAlive = false;
          deaths.push(victimId);
          events.push(
            `${victim.username} was lynched by the town with ${maxVotes} votes.`
          );
          events.push(`Their role was: ${victim.role}`);
        }
      } else {
        // Tie at majority - no one dies
        events.push(
          `Tie vote between ${topCandidates.length} players. No one was lynched.`
        );
      }
    } else {
      events.push(
        `Not enough votes for a lynch (needed ${majorityThreshold}, got ${maxVotes}).`
      );
    }

    // Broadcast vote details
    io.to(this.id).emit("game:vote_results", {
      voteCounts: Array.from(voteCounts.entries()),
      voteDetails: Array.from(voteDetails.entries()),
    });

    return { events, deaths };
  }

  // --- HELPERS ---
  private resetNightActions() {
    this.nightActions = {
      mafiaVotes: new Map(),
      mafiaTarget: null,
      doctorTarget: null,
      maniacTarget: null,
      detectiveTarget: null,
    };
  }

  private checkWinCondition(io: Server): boolean {
    const activePlayers = Array.from(this.players.values()).filter(
      (p) => p.isAlive
    );
    const mafiaCount = activePlayers.filter((p) => p.team === "BLACK").length;
    const civilianCount = activePlayers.filter((p) => p.team === "RED").length;
    const maniacCount = activePlayers.filter((p) => p.team === "GREY").length;

    let winner: Team | null = null;

    // Mafia wins if they equal or outnumber civilians+maniac
    if (mafiaCount >= civilianCount + maniacCount && maniacCount === 0) {
      winner = "BLACK";
    }

    // Civilians win if all mafia and maniac are dead
    if (mafiaCount === 0 && maniacCount === 0 && civilianCount > 0) {
      winner = "RED";
    }

    // Maniac wins if alone with 0-1 civilians and no mafia
    if (maniacCount > 0 && mafiaCount === 0 && civilianCount <= 1) {
      winner = "GREY";
    }

    if (winner) {
      this.state.phase = "GAME_OVER";

      if (this.timerInterval) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
      }

      io.to(this.id).emit("game:over", {
        winner,
        players: Array.from(this.players.values()),
      });

      this.logEvent(`Game Over - ${winner} team wins!`, []);

      MatchService.saveMatchRecord(this, winner);
      return true;
    }
    return false;
  }

  private shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  private logEvent(
    description: string,
    deaths: string[],
    events: string[] = []
  ) {
    this.gameLog.push({
      turn: this.state.turn,
      phase: this.state.phase,
      events: [description, ...events],
      deaths,
      timestamp: Date.now(),
    });
  }

  // --- PUBLIC STATE ---
  public getPublicState(requestingPlayerId: string) {
    const requester = this.players.get(requestingPlayerId);
    const isMafia = requester?.team === "BLACK";

    const publicPlayers = Array.from(this.players.values()).map((p) => {
      let visibleRole = null;

      // Show role if: it's you, you're mafia and they're mafia, they're dead, or game over
      if (p.id === requestingPlayerId) visibleRole = p.role;
      else if (isMafia && p.team === "BLACK") visibleRole = p.role;
      else if (!p.isAlive) visibleRole = p.role;
      else if (this.state.phase === "GAME_OVER") visibleRole = p.role;

      return {
        id: p.id,
        username: p.username,
        isAlive: p.isAlive,
        isHost: p.isHost,
        isConnected: p.isConnected,
        role: visibleRole,
        team: (visibleRole ? p.team : null) as any,
        attributes: {
          isMuted: p.attributes.isMuted,
        },
        reconnectToken:
          p.id === requestingPlayerId ? p.reconnectToken : undefined,
      };
    });

    return {
      roomId: this.id,
      config: this.config,
      gameState: this.state,
      players: publicPlayers,
      me: publicPlayers.find((p) => p.id === requestingPlayerId),
      gameLog: this.gameLog,
      currentVotes:
        this.state.phase === "DAY_VOTING"
          ? Array.from(this.dayVotes.entries())
          : undefined,
    };
  }

  public broadcastGameState(io: Server) {
    this.players.forEach((player) => {
      const secretState = this.getPublicState(player.id);
      io.to(player.socketId).emit("game:update", secretState);
    });
  }

  public cleanup() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }
}

