// src/components/game/GameView.tsx - Enhanced Version
import { useState, useMemo } from "react";
import { TableLayout } from "./TableLayout";
import { ChatBox } from "./ChatBox";
import { RoleReveal } from "./RoleReveal";
import { GameOverScreen } from "./GameOverScreen";
import { VoteDisplay } from "./VoteDisplay";
import { useGame } from "../../context/GameContext";
import { Button, Tag, Space, Tooltip } from "antd";
import {
  PauseCircleOutlined,
  PlayCircleOutlined,
  UndoOutlined,
  CheckCircleOutlined,
} from "@ant-design/icons";

export const GameView = () => {
  const {
    gameState,
    players,
    sendAction,
    sendVote,
    cancelAction,
    cancelVote,
    myCurrentAction,
    currentVotes,
    pauseGame,
    resumeGame,
  } = useGame();

  const [selectedTarget, setSelectedTarget] = useState<string | null>(null);

  const me = players.find((p) => p.id === gameState.myId);

  // Can I interact right now?
  const canInteract = useMemo(() => {
    if (!me?.isAlive) return false;
    if (gameState.phase === "PAUSED") return false;
    if (gameState.phase === "LAST_WORDS") return false;

    return gameState.phase === "NIGHT" || gameState.phase === "DAY_VOTING";
  }, [me, gameState.phase]);

  // Determine button label and action type
  const getActionInfo = () => {
    if (gameState.phase === "DAY_VOTING") {
      return { label: "🗳️ VOTE TO LYNCH", action: "VOTE" };
    }

    if (gameState.phase === "NIGHT" && me?.isAlive) {
      if (me.role === "MAFIA" || me.role === "MAFIA_BOSS") {
        return { label: "⚔️ KILL TARGET", action: "KILL" };
      }
      if (me.role === "DOCTOR") {
        return { label: "💉 HEAL TARGET", action: "HEAL" };
      }
      if (me.role === "DETECTIVE") {
        return { label: "🔍 INVESTIGATE", action: "INVESTIGATE" };
      }
      if (me.role === "MANIAC") {
        return { label: "🔪 KILL TARGET", action: "MANIAC_KILL" };
      }
    }
    return null;
  };

  // Validation: Can I target this specific player?
  const canTargetPlayer = (
    targetId: string
  ): { allowed: boolean; reason?: string } => {
    const target = players.find((p) => p.id === targetId);
    if (!target) return { allowed: false, reason: "Player not found" };
    if (!target.isAlive) return { allowed: false, reason: "Target is dead" };

    const actionInfo = getActionInfo();
    if (!actionInfo) return { allowed: false };

    if (actionInfo.action === "INVESTIGATE" && targetId === me?.id) {
      return { allowed: false, reason: "Can't investigate yourself" };
    }

    if (actionInfo.action === "MANIAC_KILL" && targetId === me?.id) {
      return { allowed: false, reason: "Can't target yourself" };
    }

    if (actionInfo.action === "VOTE" && targetId === me?.id) {
      return { allowed: false, reason: "Can't vote for yourself" };
    }

    if (
      actionInfo.action === "KILL" &&
      target.team === "BLACK" &&
      target.role
    ) {
      return { allowed: false, reason: "Can't target teammates" };
    }

    return { allowed: true };
  };

  // Submit action
  const handleSubmitAction = () => {
    if (!selectedTarget || !gameState.roomId) return;

    const validation = canTargetPlayer(selectedTarget);
    if (!validation.allowed) {
      console.log("Invalid target:", validation.reason);
      return;
    }

    const actionInfo = getActionInfo();
    if (!actionInfo) return;

    if (actionInfo.action === "VOTE") {
      sendVote(selectedTarget);
    } else {
      sendAction(actionInfo.action, selectedTarget);
    }
  };

  // Cancel current action/vote
  const handleCancelAction = () => {
    setSelectedTarget(null);

    if (myCurrentAction) {
      cancelAction();
    } else if (gameState.phase === "DAY_VOTING") {
      cancelVote();
    }
  };

  const actionInfo = getActionInfo();
  const showActionButton = selectedTarget && actionInfo && canInteract;

  // Check if I've already voted/acted
  const hasActed = useMemo(() => {
    if (gameState.phase === "DAY_VOTING") {
      return currentVotes.has(gameState.myId || "");
    }
    return myCurrentAction !== null;
  }, [gameState.phase, currentVotes, myCurrentAction, gameState.myId]);

  // Get my current vote/action target
  const myCurrentTarget = useMemo(() => {
    if (gameState.phase === "DAY_VOTING" && gameState.myId) {
      const targetId = currentVotes.get(gameState.myId);
      if (targetId) {
        return players.find((p) => p.id === targetId);
      }
    }
    if (myCurrentAction) {
      return players.find((p) => p.id === myCurrentAction.targetId);
    }
    return null;
  }, [gameState.phase, gameState.myId, currentVotes, myCurrentAction, players]);

  // Game over screen
  if (gameState.phase === "GAME_OVER") {
    return <GameOverScreen />;
  }

  return (
    <div
      style={{
        display: "flex",
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
      }}
    >
      {/* Chat Sidebar */}
      <ChatBox />

      {/* Main Game Stage */}
      <div
        style={{
          flex: 1,
          position: "relative",
          background: "linear-gradient(135deg, #0a0a0a 0%, #1a1a1a 100%)",
        }}
      >
        {/* Role Reveal Overlay */}
        {gameState.phase === "ROLE_REVEAL" && (
          <RoleReveal player={me} timer={gameState.timer} />
        )}

        {/* Paused Overlay - Enhanced */}
        {gameState.phase === "PAUSED" && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              background: "rgba(0,0,0,0.92)",
              backdropFilter: "blur(15px)",
              zIndex: 500,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "white",
            }}
          >
            <div style={{ textAlign: "center", animation: "scaleIn 0.5s ease-out" }}>
              <PauseCircleOutlined
                style={{
                  fontSize: "6rem",
                  marginBottom: "30px",
                  color: "#ffa940",
                  animation: "pulse 2s ease-in-out infinite",
                }}
              />
              <div style={{ fontSize: "3rem", fontWeight: "bold", marginBottom: "20px" }}>
                GAME PAUSED
              </div>
              <p style={{ fontSize: "1.2rem", opacity: 0.7 }}>
                Waiting for host to resume...
              </p>
              {me?.isHost && (
                <Button
                  type="primary"
                  size="large"
                  icon={<PlayCircleOutlined />}
                  onClick={resumeGame}
                  style={{
                    marginTop: "30px",
                    height: "56px",
                    fontSize: "1.2rem",
                    padding: "0 40px",
                    borderRadius: "10px",
                  }}
                >
                  Resume Game
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Last Words Overlay - Enhanced */}
        {gameState.phase === "LAST_WORDS" && gameState.lastVictimId && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "250px",
              background:
                "linear-gradient(to bottom, rgba(211, 47, 47, 0.95) 0%, transparent 100%)",
              zIndex: 400,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "white",
              animation: "slideInDown 0.5s ease-out",
            }}
          >
            {me?.id === gameState.lastVictimId ? (
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: "4rem", marginBottom: "15px" }}>💀</div>
                <div style={{ fontSize: "3rem", fontWeight: "bold", marginBottom: "15px" }}>
                  YOUR LAST WORDS
                </div>
                <div style={{ fontSize: "1.2rem", opacity: 0.8 }}>
                  Speak in chat before the timer runs out...
                </div>
              </div>
            ) : (
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: "3rem", marginBottom: "10px" }}>🎤</div>
                <div style={{ fontSize: "2rem", fontWeight: "bold" }}>
                  {
                    players.find((p) => p.id === gameState.lastVictimId)
                      ?.username
                  }
                  's Last Words...
                </div>
              </div>
            )}
          </div>
        )}

        {/* Game Table */}
        <TableLayout
          onSeatClick={(id) => {
            if (canInteract) {
              setSelectedTarget(id);
            }
          }}
          selectedId={selectedTarget}
          canInteract={canInteract}
        />

        {/* Vote Display (during voting phase) */}
        {gameState.phase === "DAY_VOTING" && (
          <VoteDisplay players={players} currentVotes={currentVotes} />
        )}

        {/* Action Button - Enhanced */}
        {showActionButton && !hasActed && (
          <div
            className="action-button"
            style={{
              position: "absolute",
              bottom: 120,
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 100,
            }}
          >
            <Button
              type="primary"
              size="large"
              icon={<CheckCircleOutlined />}
              style={{
                height: "70px",
                fontSize: "1.6rem",
                padding: "0 50px",
                background: "linear-gradient(135deg, #d32f2f 0%, #b71c1c 100%)",
                border: "none",
                boxShadow: "0 0 40px rgba(211, 47, 47, 0.7)",
                fontWeight: "bold",
                borderRadius: "12px",
              }}
              onClick={handleSubmitAction}
            >
              {actionInfo.label}
            </Button>
          </div>
        )}

        {/* Current Action/Vote Indicator - Enhanced */}
        {hasActed && myCurrentTarget && (
          <div
            style={{
              position: "absolute",
              bottom: 120,
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 100,
              background: "rgba(0, 0, 0, 0.9)",
              backdropFilter: "blur(20px)",
              padding: "20px 35px",
              borderRadius: "12px",
              border: "2px solid #52c41a",
              boxShadow: "0 10px 40px rgba(0, 0, 0, 0.7)",
              animation: "fadeInUp 0.4s ease-out",
            }}
          >
            <Space align="center" size="middle">
              <CheckCircleOutlined
                style={{
                  color: "#52c41a",
                  fontSize: "2rem",
                }}
              />
              <div style={{ color: "white" }}>
                <div
                  style={{
                    fontSize: "0.9rem",
                    opacity: 0.7,
                    marginBottom: "4px",
                  }}
                >
                  {gameState.phase === "DAY_VOTING"
                    ? "✓ Voted for"
                    : "✓ Action set"}
                </div>
                <div style={{ fontSize: "1.4rem", fontWeight: "bold" }}>
                  {myCurrentTarget.username}
                </div>
              </div>
              <Tooltip title="Change your selection">
                <Button
                  icon={<UndoOutlined />}
                  onClick={handleCancelAction}
                  style={{
                    height: "44px",
                    borderRadius: "8px",
                  }}
                >
                  Change
                </Button>
              </Tooltip>
            </Space>
          </div>
        )}

        {/* Info Overlay - Enhanced */}
        <div
          style={{
            position: "absolute",
            top: 25,
            right: 25,
            color: "white",
            textAlign: "right",
            zIndex: 50,
          }}
        >
          <Space direction="vertical" align="end" size="middle">
            {/* Phase Tag */}
            <Tag
              color={
                gameState.phase === "NIGHT"
                  ? "blue"
                  : gameState.phase === "DAY_VOTING"
                  ? "red"
                  : gameState.phase === "PAUSED"
                  ? "default"
                  : "orange"
              }
              style={{
                fontSize: "1.1rem",
                padding: "8px 20px",
                borderRadius: "8px",
                fontWeight: "600",
              }}
            >
              {gameState.phase.replace(/_/g, " ")}
            </Tag>

            {/* Timer - Enhanced */}
            <div
              className={`timer-display ${
                gameState.timer < 10 ? "critical" : ""
              }`}
              style={{
                fontSize: "4rem",
                fontWeight: "900",
                color: gameState.timer < 10 ? "#ff4d4f" : "white",
                textShadow:
                  gameState.timer < 10
                    ? "0 0 30px #ff4d4f"
                    : "0 4px 20px rgba(0, 0, 0, 0.8)",
                padding: "10px 20px",
                background: "rgba(0, 0, 0, 0.6)",
                backdropFilter: "blur(10px)",
                borderRadius: "12px",
                border: gameState.timer < 10 ? "2px solid #ff4d4f" : "none",
              }}
            >
              {gameState.timer}
            </div>

            {/* Role Badge */}
            {me?.role && (
              <Tag
                color={
                  me.team === "BLACK"
                    ? "red"
                    : me.team === "GREY"
                    ? "purple"
                    : "green"
                }
                style={{
                  fontSize: "1rem",
                  padding: "6px 16px",
                  borderRadius: "8px",
                  fontWeight: "600",
                }}
              >
                {me.role.replace(/_/g, " ")}
              </Tag>
            )}

            {/* Turn Counter */}
            {gameState.turn > 0 && (
              <div
                style={{
                  color: "#999",
                  fontSize: "0.95rem",
                  background: "rgba(0, 0, 0, 0.6)",
                  padding: "6px 14px",
                  borderRadius: "8px",
                  backdropFilter: "blur(10px)",
                }}
              >
                Night #{gameState.turn}
              </div>
            )}

            {/* Status Tags */}
            {!me?.isAlive && (
              <Tag
                color="red"
                style={{
                  fontSize: "1rem",
                  padding: "6px 16px",
                  borderRadius: "8px",
                }}
              >
                💀 SPECTATOR
              </Tag>
            )}

            {!me?.isConnected && (
              <Tag color="orange" style={{ fontSize: "1rem" }}>
                ⚠️ Reconnecting...
              </Tag>
            )}

            {/* Host Controls */}
            {me?.isHost &&
              !["LOBBY", "PAUSED", "GAME_OVER"].includes(gameState.phase) && (
                <Button
                  size="small"
                  icon={<PauseCircleOutlined />}
                  onClick={pauseGame}
                  style={{
                    marginTop: "10px",
                    height: "36px",
                    borderRadius: "8px",
                  }}
                >
                  Pause
                </Button>
              )}
          </Space>
        </div>

        {/* Instructions Overlay - Enhanced */}
        {canInteract && !hasActed && !selectedTarget && (
          <div className="instruction-text">
            👆 Click a player to select
          </div>
        )}
      </div>
    </div>
  );
};