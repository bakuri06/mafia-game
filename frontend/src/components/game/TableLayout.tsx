// src/components/game/TableLayout.tsx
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

  // 1. Get my player object
  const me = players.find((p) => p.id === gameState.myId);

  // 2. Rotate players array so "me" is at bottom center
  const sortedPlayers = useMemo(() => {
    if (!gameState.myId) return players;
    const myIndex = players.findIndex((p) => p.id === gameState.myId);
    if (myIndex === -1) return players;

    // Rotate array so I am first (index 0 = bottom center)
    return [...players.slice(myIndex), ...players.slice(0, myIndex)];
  }, [players, gameState.myId]);

  // 3. Math Constants for the Ellipse
  const RADIUS_X = 380;
  const RADIUS_Y = 220;

  // 4. Helper function to determine if a specific player is selectable
  const isPlayerSelectable = (player: any): boolean => {
    // Must be able to interact in general
    if (!canInteract) return false;

    // Can't select dead players
    if (!player.isAlive) return false;

    // During night: Mafia can't target other mafia (if roles are visible)
    if (gameState.phase === "NIGHT") {
      // If I'm mafia and this player is visibly mafia
      if (me?.team === "BLACK" && player.team === "BLACK" && player.role) {
        return false;
      }
    }

    return true;
  };

  // 5. Calculate vote counts for display
  const voteCounts = useMemo(() => {
    const counts = new Map<string, number>();
    currentVotes.forEach((candidateId) => {
      counts.set(candidateId, (counts.get(candidateId) || 0) + 1);
    });
    return counts;
  }, [currentVotes]);

  return (
    <div className={`game-arena ${gameState.phase}`}>
      {/* Night visual effect */}
      {gameState.phase === "NIGHT" && <div className="night-overlay" />}

      <div className="table-container">
        {/* The Table Background */}
        <img src={tableImg} alt="Poker Table" className="poker-table-img" />

        {/* Phase Indicator in Center */}
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            zIndex: 1,
            textAlign: "center",
            color: "rgba(255, 255, 255, 0.8)",
            fontSize: "1.5rem",
            fontWeight: "bold",
            textShadow: "2px 2px 4px rgba(0,0,0,0.8)",
            pointerEvents: "none",
          }}
        >
          {gameState.phase === "DAY_DISCUSSION" && "💬 Discussion"}
          {gameState.phase === "DAY_VOTING" && "🗳️ Voting"}
          {gameState.phase === "NIGHT" && "🌙 Night"}
          {gameState.phase === "ROLE_REVEAL" && "🎭 Role Reveal"}
          {gameState.phase === "LAST_WORDS" && "💀 Last Words"}
          {gameState.phase === "PAUSED" && "⏸️ Paused"}
        </div>

        {/* Render Players */}
        {sortedPlayers.map((player, index) => {
          const total = sortedPlayers.length;

          // Calculate Angle (Start at 90 degrees = bottom)
          // Goes counter-clockwise around the table
          const angleStep = (2 * Math.PI) / total;
          const angle = Math.PI / 2 + index * angleStep;

          // Calculate Position on ellipse
          const x = RADIUS_X * Math.cos(angle);
          const y = RADIUS_Y * Math.sin(angle);

          // Determine if this specific player is selectable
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

      {/* Speaking Order Indicator (for Day Discussion) */}
      {gameState.phase === "DAY_DISCUSSION" && gameState.activeSpeakerId && (
        <div
          style={{
            position: "absolute",
            top: "20px",
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(0, 0, 0, 0.9)",
            color: "white",
            padding: "12px 24px",
            borderRadius: "8px",
            border: "2px solid #1890ff",
            zIndex: 100,
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.5)",
          }}
        >
          <div style={{ fontSize: "1rem", fontWeight: "bold" }}>
            🎤 Speaking:{" "}
            {players.find((p) => p.id === gameState.activeSpeakerId)
              ?.username || "Unknown"}
          </div>
          {gameState.speakingOrder && (
            <div
              style={{ fontSize: "0.75rem", marginTop: "4px", opacity: 0.7 }}
            >
              {gameState.speakingOrder.findIndex(
                (id) => id === gameState.activeSpeakerId
              ) + 1}{" "}
              / {gameState.speakingOrder.length}
            </div>
          )}
        </div>
      )}

      {/* Quick Vote Summary (during voting) */}
      {gameState.phase === "DAY_VOTING" && voteCounts.size > 0 && (
        <div
          style={{
            position: "absolute",
            bottom: "20px",
            left: "20px",
            background: "rgba(0, 0, 0, 0.9)",
            color: "white",
            padding: "15px",
            borderRadius: "8px",
            minWidth: "200px",
            maxWidth: "300px",
            maxHeight: "250px",
            overflowY: "auto",
            zIndex: 100,
            border: "2px solid #1890ff",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.5)",
          }}
        >
          <h4
            style={{ margin: "0 0 12px 0", color: "#1890ff", fontSize: "1rem" }}
          >
            📊 Vote Summary
          </h4>
          <div style={{ fontSize: "0.85rem" }}>
            {Array.from(voteCounts.entries())
              .sort((a, b) => b[1] - a[1]) // Sort by vote count descending
              .map(([playerId, count]) => {
                const player = players.find((p) => p.id === playerId);
                if (!player) return null;

                const alivePlayers = players.filter((p) => p.isAlive).length;
                const majorityNeeded = Math.floor(alivePlayers / 2) + 1;
                const hasMajority = count >= majorityNeeded;

                return (
                  <div
                    key={playerId}
                    style={{
                      marginBottom: "8px",
                      padding: "6px 8px",
                      background: hasMajority
                        ? "rgba(82, 196, 26, 0.2)"
                        : "rgba(255, 255, 255, 0.05)",
                      borderRadius: "4px",
                      border: hasMajority
                        ? "1px solid #52c41a"
                        : "1px solid transparent",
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
                        style={{ fontWeight: hasMajority ? "bold" : "normal" }}
                      >
                        {player.username}
                        {hasMajority && " 👑"}
                      </span>
                      <span
                        style={{
                          color: hasMajority ? "#52c41a" : "#999",
                          fontWeight: "bold",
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
              paddingTop: "8px",
              borderTop: "1px solid #333",
              fontSize: "0.75rem",
              color: "#999",
            }}
          >
            Majority needed:{" "}
            {Math.floor(players.filter((p) => p.isAlive).length / 2) + 1}
          </div>
        </div>
      )}

      {/* Turn/Round Counter */}
      {gameState.turn > 0 && (
        <div
          style={{
            position: "absolute",
            bottom: "20px",
            right: "20px",
            background: "rgba(0, 0, 0, 0.8)",
            color: "white",
            padding: "10px 15px",
            borderRadius: "8px",
            border: "1px solid #333",
            zIndex: 100,
            fontSize: "0.9rem",
            opacity: 0.7,
          }}
        >
          🌙 Night #{gameState.turn}
        </div>
      )}
    </div>
  );
};
