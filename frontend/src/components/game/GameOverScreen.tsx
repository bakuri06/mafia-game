import React, { useMemo } from "react";
import { useGame } from "../../context/GameContext";
import { Button, Card, Space, Typography, Divider, Tag } from "antd";
import { HomeOutlined, TeamOutlined } from "@ant-design/icons";
import socketService from "../../services/socket";
import type { Team } from "../../types";

const { Title, Text } = Typography;

export const GameOverScreen: React.FC = () => {
  const { players, gameState, gameLog } = useGame();

  const winner = useMemo(() => {
    const gameOverLog = gameLog.find((log) => log.phase === "GAME_OVER");
    if (gameOverLog && gameOverLog.events.length > 0) {
      const winnerText = gameOverLog.events[0];
      if (winnerText.includes("RED")) return "RED" as Team;
      if (winnerText.includes("BLACK")) return "BLACK" as Team;
      if (winnerText.includes("GREY")) return "GREY" as Team;
    }

    const alivePlayers = players.filter((p) => p.isAlive);
    const mafiaAlive = alivePlayers.some((p) => p.team === "BLACK");
    const civilianAlive = alivePlayers.some((p) => p.team === "RED");
    const maniacAlive = alivePlayers.some((p) => p.team === "GREY");

    if (mafiaAlive && !civilianAlive && !maniacAlive) return "BLACK" as Team;
    if (civilianAlive && !mafiaAlive && !maniacAlive) return "RED" as Team;
    if (maniacAlive && !mafiaAlive) return "GREY" as Team;

    return "RED" as Team; // Default
  }, [players, gameLog]);

  const me = players.find((p) => p.id === gameState.myId);
  const didIWin = me?.team === winner;

  // Team information
  const teamInfo = useMemo(() => {
    switch (winner) {
      case "RED":
        return {
          name: "Civilians",
          icon: "🏛️",
          color: "#52c41a",
          description: "Justice prevails! The town has eliminated all threats.",
        };
      case "BLACK":
        return {
          name: "Mafia",
          icon: "🔫",
          color: "#ff4d4f",
          description:
            "Darkness reigns! The Mafia has taken control of the city.",
        };
      case "GREY":
        return {
          name: "Maniac",
          icon: "🔪",
          color: "#722ed1",
          description: "Chaos wins! The Maniac stands alone.",
        };
      default:
        return {
          name: "Unknown",
          icon: "❓",
          color: "#999",
          description: "Game ended.",
        };
    }
  }, [winner]);

  // Group players by team
  const playersByTeam = useMemo(() => {
    return {
      RED: players.filter((p) => p.team === "RED"),
      BLACK: players.filter((p) => p.team === "BLACK"),
      GREY: players.filter((p) => p.team === "GREY"),
    };
  }, [players]);

  // Calculate stats
  const stats = useMemo(() => {
    return {
      totalPlayers: players.length,
      survivors: players.filter((p) => p.isAlive).length,
      casualties: players.filter((p) => !p.isAlive).length,
      rounds: gameState.turn,
    };
  }, [players, gameState.turn]);

  const handleReturnToLobby = () => {
    socketService.clearSession();
    window.location.reload();
  };

  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background:
          "linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%)",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Animated Background */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          background: `radial-gradient(circle at 50% 50%, ${teamInfo.color}33 0%, transparent 70%)`,
          animation: "pulse 3s ease-in-out infinite",
        }}
      />

      {/* Main Card */}
      <Card
        style={{
          width: "90%",
          maxWidth: "800px",
          background: "rgba(0, 0, 0, 0.9)",
          border: `3px solid ${teamInfo.color}`,
          borderRadius: "16px",
          boxShadow: `0 0 50px ${teamInfo.color}80`,
          zIndex: 1,
        }}
      >
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          {/* Winner Announcement */}
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: "4rem", marginBottom: "10px" }}>
              {teamInfo.icon}
            </div>
            <Title
              level={1}
              style={{ color: teamInfo.color, margin: 0, fontSize: "3rem" }}
            >
              {teamInfo.name} WIN!
            </Title>
            <Text style={{ color: "#ccc", fontSize: "1.2rem" }}>
              {teamInfo.description}
            </Text>
          </div>

          <Divider style={{ borderColor: "#333" }} />

          {/* Personal Result */}
          <div
            style={{
              textAlign: "center",
              padding: "20px",
              background: didIWin
                ? "rgba(82, 196, 26, 0.1)"
                : "rgba(255, 77, 79, 0.1)",
              borderRadius: "8px",
              border: didIWin ? "2px solid #52c41a" : "2px solid #ff4d4f",
            }}
          >
            <Title
              level={3}
              style={{ color: didIWin ? "#52c41a" : "#ff4d4f", margin: 0 }}
            >
              {didIWin ? "🎉 VICTORY!" : "💔 DEFEAT"}
            </Title>
            <Text style={{ color: "#ccc", fontSize: "1rem" }}>
              You were:{" "}
              <Tag
                color={
                  me?.team === "BLACK"
                    ? "red"
                    : me?.team === "GREY"
                    ? "purple"
                    : "green"
                }
              >
                {me?.role}
              </Tag>
            </Text>
            <br />
            <Text style={{ color: "#999", fontSize: "0.9rem" }}>
              Status: {me?.isAlive ? "✅ Survived" : "💀 Eliminated"}
            </Text>
          </div>

          {/* Game Stats */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: "15px",
              padding: "15px",
              background: "#1a1a1a",
              borderRadius: "8px",
            }}
          >
            <div style={{ textAlign: "center" }}>
              <div
                style={{
                  fontSize: "1.5rem",
                  color: "#1890ff",
                  marginBottom: "5px",
                }}
              >
                <TeamOutlined />
              </div>
              <div
                style={{
                  fontSize: "1.5rem",
                  fontWeight: "bold",
                  color: "white",
                }}
              >
                {stats.totalPlayers}
              </div>
              <Text style={{ color: "#999", fontSize: "0.8rem" }}>Players</Text>
            </div>
            <div style={{ textAlign: "center" }}>
              <div
                style={{
                  fontSize: "1.5rem",
                  color: "#52c41a",
                  marginBottom: "5px",
                }}
              >
                ✅
              </div>
              <div
                style={{
                  fontSize: "1.5rem",
                  fontWeight: "bold",
                  color: "white",
                }}
              >
                {stats.survivors}
              </div>
              <Text style={{ color: "#999", fontSize: "0.8rem" }}>
                Survived
              </Text>
            </div>
            <div style={{ textAlign: "center" }}>
              <div
                style={{
                  fontSize: "1.5rem",
                  color: "#ff4d4f",
                  marginBottom: "5px",
                }}
              >
                💀
              </div>
              <div
                style={{
                  fontSize: "1.5rem",
                  fontWeight: "bold",
                  color: "white",
                }}
              >
                {stats.casualties}
              </div>
              <Text style={{ color: "#999", fontSize: "0.8rem" }}>
                Casualties
              </Text>
            </div>
            <div style={{ textAlign: "center" }}>
              <div
                style={{
                  fontSize: "1.5rem",
                  color: "#ffa940",
                  marginBottom: "5px",
                }}
              >
                🌙
              </div>
              <div
                style={{
                  fontSize: "1.5rem",
                  fontWeight: "bold",
                  color: "white",
                }}
              >
                {stats.rounds}
              </div>
              <Text style={{ color: "#999", fontSize: "0.8rem" }}>Rounds</Text>
            </div>
          </div>

          {/* Player List by Team */}
          <div>
            <Title level={4} style={{ color: "white", marginBottom: "15px" }}>
              👥 Final Roster
            </Title>
            <div
              style={{ display: "flex", flexDirection: "column", gap: "15px" }}
            >
              {/* Civilians */}
              {playersByTeam.RED.length > 0 && (
                <div
                  style={{
                    background: "#1a1a1a",
                    padding: "15px",
                    borderRadius: "8px",
                    border: "1px solid #52c41a",
                  }}
                >
                  <div
                    style={{
                      marginBottom: "10px",
                      color: "#52c41a",
                      fontWeight: "bold",
                    }}
                  >
                    🏛️ CIVILIANS ({playersByTeam.RED.length})
                  </div>
                  <div
                    style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}
                  >
                    {playersByTeam.RED.map((player) => (
                      <Tag
                        key={player.id}
                        color={player.isAlive ? "green" : "default"}
                        style={{
                          fontSize: "0.9rem",
                          padding: "4px 10px",
                          opacity: player.isAlive ? 1 : 0.5,
                        }}
                      >
                        {player.isAlive ? "" : "💀 "}
                        {player.username} ({player.role})
                        {player.id === me?.id && " (You)"}
                      </Tag>
                    ))}
                  </div>
                </div>
              )}

              {/* Mafia */}
              {playersByTeam.BLACK.length > 0 && (
                <div
                  style={{
                    background: "#1a1a1a",
                    padding: "15px",
                    borderRadius: "8px",
                    border: "1px solid #ff4d4f",
                  }}
                >
                  <div
                    style={{
                      marginBottom: "10px",
                      color: "#ff4d4f",
                      fontWeight: "bold",
                    }}
                  >
                    🔫 MAFIA ({playersByTeam.BLACK.length})
                  </div>
                  <div
                    style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}
                  >
                    {playersByTeam.BLACK.map((player) => (
                      <Tag
                        key={player.id}
                        color={player.isAlive ? "red" : "default"}
                        style={{
                          fontSize: "0.9rem",
                          padding: "4px 10px",
                          opacity: player.isAlive ? 1 : 0.5,
                        }}
                      >
                        {player.isAlive ? "" : "💀 "}
                        {player.username} ({player.role})
                        {player.id === me?.id && " (You)"}
                      </Tag>
                    ))}
                  </div>
                </div>
              )}

              {/* Maniac */}
              {playersByTeam.GREY.length > 0 && (
                <div
                  style={{
                    background: "#1a1a1a",
                    padding: "15px",
                    borderRadius: "8px",
                    border: "1px solid #722ed1",
                  }}
                >
                  <div
                    style={{
                      marginBottom: "10px",
                      color: "#722ed1",
                      fontWeight: "bold",
                    }}
                  >
                    🔪 MANIAC ({playersByTeam.GREY.length})
                  </div>
                  <div
                    style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}
                  >
                    {playersByTeam.GREY.map((player) => (
                      <Tag
                        key={player.id}
                        color={player.isAlive ? "purple" : "default"}
                        style={{
                          fontSize: "0.9rem",
                          padding: "4px 10px",
                          opacity: player.isAlive ? 1 : 0.5,
                        }}
                      >
                        {player.isAlive ? "" : "💀 "}
                        {player.username} ({player.role})
                        {player.id === me?.id && " (You)"}
                      </Tag>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <Divider style={{ borderColor: "#333" }} />

          {/* Action Buttons */}
          <div style={{ display: "flex", gap: "15px" }}>
            <Button
              type="primary"
              size="large"
              block
              icon={<HomeOutlined />}
              onClick={handleReturnToLobby}
              style={{
                height: "50px",
                fontSize: "1.1rem",
                fontWeight: "bold",
              }}
            >
              Return to Main Menu
            </Button>
          </div>

          {/* Room Code (for reference) */}
          {gameState.roomId && (
            <div style={{ textAlign: "center", opacity: 0.5 }}>
              <Text style={{ color: "#666", fontSize: "0.75rem" }}>
                Room: {gameState.roomId}
              </Text>
            </div>
          )}
        </Space>
      </Card>

      {/* CSS Animation */}
      <style>
        {`
          @keyframes pulse {
            0%, 100% {
              opacity: 0.3;
              transform: scale(1);
            }
            50% {
              opacity: 0.6;
              transform: scale(1.1);
            }
          }
        `}
      </style>
    </div>
  );
};
