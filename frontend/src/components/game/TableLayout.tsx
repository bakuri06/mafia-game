// src/components/game/TableLayout.tsx - Enhanced Version
import React, { useMemo } from "react";
import { useGame } from "../../context/GameContext";
import { PlayerSeat } from "./PlayerSeat";
import tableImg from "../../assets/table.png";
import "./Game.css";

interface Props {
  onSeatClick: (playerId: string) => void;
  selectedId: string | null;
  canInteract: boolean;
}

export const TableLayout: React.FC<Props> = ({
  onSeatClick,
  selectedId,
  canInteract,
}) => {
  const { players, gameState, currentVotes } = useGame();

  // Get my player object
  const me = players.find((p) => p.id === gameState.myId);

  // Rotate players array so "me" is at bottom center
  const sortedPlayers = useMemo(() => {
    if (!gameState.myId) return players;
    const myIndex = players.findIndex((p) => p.id === gameState.myId);
    if (myIndex === -1) return players;

    return [...players.slice(myIndex), ...players.slice(0, myIndex)];
  }, [players, gameState.myId]);

  // Math Constants for the Ellipse
  const RADIUS_X = 380;
  const RADIUS_Y = 220;

  // Helper function to determine if a specific player is selectable
  const isPlayerSelectable = (player: any): boolean => {
    if (!canInteract) return false;
    if (!player.isAlive) return false;

    // During night: Mafia can't target other mafia
    if (gameState.phase === "NIGHT") {
      if (me?.team === "BLACK" && player.team === "BLACK" && player.role) {
        return false;
      }
    }

    return true;
  };

  // Calculate vote counts for display
  const voteCounts = useMemo(() => {
    const counts = new Map<string, number>();
    currentVotes.forEach((candidateId) => {
      counts.set(candidateId, (counts.get(candidateId) || 0) + 1);
    });
    return counts;
  }, [currentVotes]);

  // Get phase display info
  const getPhaseDisplay = () => {
    switch (gameState.phase) {
      case "DAY_DISCUSSION":
        return { icon: "💬", text: "Discussion", color: "#ffa940" };
      case "DAY_VOTING":
        return { icon: "🗳️", text: "Voting", color: "#ff4d4f" };
      case "NIGHT":
        return { icon: "🌙", text: "Night", color: "#1890ff" };
      case "ROLE_REVEAL":
        return { icon: "🎭", text: "Role Reveal", color: "#722ed1" };
      case "LAST_WORDS":
        return { icon: "💀", text: "Last Words", color: "#ff4d4f" };
      case "PAUSED":
        return { icon: "⏸️", text: "Paused", color: "#999" };
      default:
        return { icon: "❓", text: gameState.phase, color: "#999" };
    }
  };

  const phaseInfo = getPhaseDisplay();

  return (
    <div className={`game-arena ${gameState.phase}`}>
      {/* Night visual effect */}
      {gameState.phase === "NIGHT" && <div className="night-overlay" />}

      <div className="table-container">
        {/* The Table Background */}
        <img src={tableImg} alt="Poker Table" className="poker-table-img" />

        {/* Phase Indicator in Center - Enhanced */}
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            zIndex: 1,
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          <div
            className="glass-card"
            style={{
              padding: "15px 30px",
              background: "rgba(0, 0, 0, 0.85)",
              backdropFilter: "blur(15px)",
              border: `2px solid ${phaseInfo.color}`,
              borderRadius: "12px",
              boxShadow: `0 0 30px ${phaseInfo.color}40`,
            }}
          >
            <div
              style={{
                fontSize: "2.5rem",
                marginBottom: "5px",
                animation: "pulse 2s ease-in-out infinite",
              }}
            >
              {phaseInfo.icon}
            </div>
            <div
              style={{
                fontSize: "1.3rem",
                fontWeight: "bold",
                color: "white",
                letterSpacing: "1px",
              }}
            >
              {phaseInfo.text}
            </div>
          </div>
        </div>

        {/* Render Players */}
        {sortedPlayers.map((player, index) => {
          const total = sortedPlayers.length;
          const angleStep = (2 * Math.PI) / total;
          const angle = Math.PI / 2 + index * angleStep;

          const x = RADIUS_X * Math.cos(angle);
          const y = RADIUS_Y * Math.sin(angle);

          const selectable = isPlayerSelectable(player);

          return (
            <PlayerSeat
              key={player.id}
              player={player}
              style={{
                left: `calc(50% + ${x}px)`,
                top: `calc(50% + ${y}px)`,
                transform: "translate(-50%, -50%)",
              }}
              onClick={() => selectable && onSeatClick(player.id)}
              isSelected={player.id === selectedId}
              isSelectable={selectable}
            />
          );
        })}
      </div>

      {/* Speaking Order Indicator (for Day Discussion) - Enhanced */}
      {gameState.phase === "DAY_DISCUSSION" && gameState.activeSpeakerId && (
        <div
          className="phase-indicator"
          style={{
            position: "absolute",
            top: "25px",
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(0, 0, 0, 0.9)",
            backdropFilter: "blur(20px)",
            color: "white",
            padding: "15px 35px",
            borderRadius: "12px",
            border: "2px solid #52c41a",
            zIndex: 100,
            boxShadow: "0 8px 32px rgba(82, 196, 26, 0.4)",
          }}
        >
          <div
            style={{
              fontSize: "1.1rem",
              fontWeight: "bold",
              display: "flex",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <span style={{ fontSize: "1.3rem" }}>🎤</span>
            <span>
              Speaking:{" "}
              <span style={{ color: "#52c41a" }}>
                {players.find((p) => p.id === gameState.activeSpeakerId)
                  ?.username || "Unknown"}
              </span>
            </span>
          </div>
          {gameState.speakingOrder && (
            <div
              style={{
                fontSize: "0.8rem",
                marginTop: "5px",
                opacity: 0.7,
                textAlign: "center",
              }}
            >
              {gameState.speakingOrder.findIndex(
                (id) => id === gameState.activeSpeakerId
              ) + 1}{" "}
              / {gameState.speakingOrder.length}
            </div>
          )}
        </div>
      )}

      {/* Quick Vote Summary (during voting) - Enhanced */}
      {gameState.phase === "DAY_VOTING" && voteCounts.size > 0 && (
        <div
          className="vote-summary"
          style={{
            position: "absolute",
            bottom: "20px",
            left: "20px",
            background: "rgba(0, 0, 0, 0.9)",
            backdropFilter: "blur(20px)",
            color: "white",
            padding: "18px",
            borderRadius: "12px",
            minWidth: "250px",
            maxWidth: "350px",
            maxHeight: "280px",
            overflowY: "auto",
            zIndex: 100,
            border: "2px solid #1890ff",
            boxShadow: "0 10px 40px rgba(0, 0, 0, 0.7)",
          }}
        >
          <h4
            style={{
              margin: "0 0 15px 0",
              color: "#1890ff",
              fontSize: "1.05rem",
              fontWeight: 700,
            }}
          >
            📊 Vote Summary
          </h4>
          <div style={{ fontSize: "0.9rem" }}>
            {Array.from(voteCounts.entries())
              .sort((a, b) => b[1] - a[1])
              .map(([playerId, count], index) => {
                const player = players.find((p) => p.id === playerId);
                if (!player) return null;

                const alivePlayers = players.filter((p) => p.isAlive).length;
                const majorityNeeded = Math.floor(alivePlayers / 2) + 1;
                const hasMajority = count >= majorityNeeded;

                return (
                  <div
                    key={playerId}
                    style={{
                      marginBottom: "10px",
                      padding: "10px 12px",
                      background: hasMajority
                        ? "rgba(82, 196, 26, 0.2)"
                        : "rgba(255, 255, 255, 0.05)",
                      borderRadius: "8px",
                      border: hasMajority
                        ? "2px solid #52c41a"
                        : "1px solid rgba(255, 255, 255, 0.1)",
                      transition: "all 0.3s ease",
                      animation: `fadeInUp 0.3s ease-out ${index * 0.1}s both`,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <span
                        style={{
                          fontWeight: hasMajority ? "bold" : "600",
                          color: hasMajority ? "#52c41a" : "white",
                          display: "flex",
                          alignItems: "center",
                          gap: "5px",
                        }}
                      >
                        {player.username}
                        {hasMajority && <span>👑</span>}
                      </span>
                      <span
                        style={{
                          color: hasMajority ? "#52c41a" : "#999",
                          fontWeight: "bold",
                          fontSize: "0.85rem",
                        }}
                      >
                        {count} {count === 1 ? "vote" : "votes"}
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
          <div
            style={{
              marginTop: "12px",
              paddingTop: "10px",
              borderTop: "1px solid rgba(255, 255, 255, 0.1)",
              fontSize: "0.75rem",
              color: "#999",
            }}
          >
            Majority needed:{" "}
            <strong>
              {Math.floor(players.filter((p) => p.isAlive).length / 2) + 1}
            </strong>
          </div>
        </div>
      )}

      {/* Turn/Round Counter - Enhanced */}
      {gameState.turn > 0 && (
        <div
          className="info-card"
          style={{
            position: "absolute",
            bottom: "20px",
            right: "20px",
            background: "rgba(0, 0, 0, 0.85)",
            backdropFilter: "blur(10px)",
            color: "white",
            padding: "12px 18px",
            borderRadius: "10px",
            border: "1px solid rgba(255, 255, 255, 0.2)",
            zIndex: 100,
            fontSize: "0.95rem",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <span style={{ fontSize: "1.2rem" }}>🌙</span>
          Night #{gameState.turn}
        </div>
      )}
    </div>
  );
};