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

    // During last words, only the victim can speak (but not select targets)
    if (gameState.phase === "LAST_WORDS") {
      return false; // No targeting during last words
    }

    return gameState.phase === "NIGHT" || gameState.phase === "DAY_VOTING";
  }, [me, gameState.phase]);

  // Determine button label and action type
  const getActionInfo = () => {
    if (gameState.phase === "DAY_VOTING") {
      return { label: "VOTE TO LYNCH", action: "VOTE" };
    }

    if (gameState.phase === "NIGHT" && me?.isAlive) {
      if (me.role === "MAFIA" || me.role === "MAFIA_BOSS") {
        return { label: "KILL TARGET", action: "KILL" };
      }
      if (me.role === "DOCTOR") {
        return { label: "HEAL TARGET", action: "HEAL" };
      }
      if (me.role === "DETECTIVE") {
        return { label: "INVESTIGATE", action: "INVESTIGATE" };
      }
      if (me.role === "MANIAC") {
        return { label: "KILL TARGET", action: "MANIAC_KILL" };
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

    // Detective can't investigate self
    if (actionInfo.action === "INVESTIGATE" && targetId === me?.id) {
      return { allowed: false, reason: "Can't investigate yourself" };
    }

    // Maniac can't target self
    if (actionInfo.action === "MANIAC_KILL" && targetId === me?.id) {
      return { allowed: false, reason: "Can't target yourself" };
    }

    // Can't vote for yourself
    if (actionInfo.action === "VOTE" && targetId === me?.id) {
      return { allowed: false, reason: "Can't vote for yourself" };
    }

    // Mafia can't target mafia (if roles are visible)
    if (
      actionInfo.action === "KILL" &&
      target.team === "BLACK" &&
      target.role
    ) {
      return { allowed: false, reason: "Can't target teammates" };
    }

    // Doctor healing self - server will validate limits
    // We allow selection, server will reject if not allowed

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

    // Don't clear selection - let server confirmation do that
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
      <div style={{ flex: 1, position: "relative", background: "#121212" }}>
        {/* Role Reveal Overlay */}
        {gameState.phase === "ROLE_REVEAL" && (
          <RoleReveal player={me} timer={gameState.timer} />
        )}

        {/* Paused Overlay */}
        {gameState.phase === "PAUSED" && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              background: "rgba(0,0,0,0.8)",
              zIndex: 500,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "white",
              fontSize: "3rem",
            }}
          >
            <div style={{ textAlign: "center" }}>
              <PauseCircleOutlined
                style={{ fontSize: "5rem", marginBottom: "20px" }}
              />
              <div>GAME PAUSED</div>
              {me?.isHost && (
                <Button
                  type="primary"
                  size="large"
                  icon={<PlayCircleOutlined />}
                  onClick={resumeGame}
                  style={{ marginTop: "20px" }}
                >
                  Resume Game
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Last Words Overlay */}
        {gameState.phase === "LAST_WORDS" && gameState.lastVictimId && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "200px",
              background:
                "linear-gradient(to bottom, rgba(211, 47, 47, 0.95), transparent)",
              zIndex: 400,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "white",
              fontSize: "2rem",
              fontWeight: "bold",
              textShadow: "2px 2px 4px rgba(0,0,0,0.8)",
            }}
          >
            {me?.id === gameState.lastVictimId ? (
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: "3rem", marginBottom: "10px" }}>💀</div>
                <div>YOUR LAST WORDS</div>
                <div
                  style={{ fontSize: "1rem", marginTop: "10px", opacity: 0.8 }}
                >
                  Speak in chat before the timer runs out...
                </div>
              </div>
            ) : (
              `${
                players.find((p) => p.id === gameState.lastVictimId)?.username
              }'s Last Words...`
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

        {/* Action Button */}
        {showActionButton && !hasActed && (
          <div
            style={{
              position: "absolute",
              bottom: 100,
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 100,
              display: "flex",
              gap: "10px",
            }}
          >
            <Button
              type="primary"
              danger
              size="large"
              icon={<CheckCircleOutlined />}
              style={{
                height: "60px",
                fontSize: "1.5rem",
                padding: "0 40px",
                boxShadow: "0 0 20px rgba(211, 47, 47, 0.6)",
                fontWeight: "bold",
              }}
              onClick={handleSubmitAction}
            >
              {actionInfo.label}
            </Button>
          </div>
        )}

        {/* Current Action/Vote Indicator */}
        {hasActed && myCurrentTarget && (
          <div
            style={{
              position: "absolute",
              bottom: 100,
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 100,
              background: "rgba(0, 0, 0, 0.9)",
              padding: "15px 25px",
              borderRadius: "8px",
              border: "2px solid #52c41a",
            }}
          >
            <Space>
              <CheckCircleOutlined
                style={{ color: "#52c41a", fontSize: "1.5rem" }}
              />
              <div style={{ color: "white" }}>
                <div style={{ fontSize: "0.8rem", opacity: 0.7 }}>
                  {gameState.phase === "DAY_VOTING"
                    ? "Voted for"
                    : "Action set"}
                </div>
                <div style={{ fontSize: "1.2rem", fontWeight: "bold" }}>
                  {myCurrentTarget.username}
                </div>
              </div>
              <Tooltip title="Change your selection">
                <Button icon={<UndoOutlined />} onClick={handleCancelAction}>
                  Change
                </Button>
              </Tooltip>
            </Space>
          </div>
        )}

        {/* Info Overlay */}
        <div
          style={{
            position: "absolute",
            top: 20,
            right: 20,
            color: "white",
            textAlign: "right",
          }}
        >
          <Space direction="vertical" align="end" size="small">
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
              style={{ fontSize: "1.2rem", padding: "5px 15px" }}
            >
              {gameState.phase.replace(/_/g, " ")}
            </Tag>

            {/* Timer */}
            <h1
              style={{
                margin: 0,
                fontSize: "3rem",
                color: gameState.timer < 10 ? "#ff4d4f" : "white",
                textShadow: "2px 2px 4px rgba(0,0,0,0.8)",
              }}
            >
              {gameState.timer}
            </h1>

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
                style={{ fontSize: "1rem", padding: "3px 10px" }}
              >
                {me.role.replace(/_/g, " ")}
              </Tag>
            )}

            {/* Turn Counter */}
            {gameState.turn > 0 && (
              <div style={{ color: "#999", fontSize: "0.9rem" }}>
                Night #{gameState.turn}
              </div>
            )}

            {/* Status Tags */}
            {!me?.isAlive && (
              <Tag color="red" style={{ fontSize: "1rem" }}>
                💀 SPECTATOR
              </Tag>
            )}

            {!me?.isConnected && (
              <Tag color="orange" icon={<span>⚠️</span>}>
                Reconnecting...
              </Tag>
            )}

            {/* Host Controls */}
            {me?.isHost &&
              !["LOBBY", "PAUSED", "GAME_OVER"].includes(gameState.phase) && (
                <Button
                  size="small"
                  icon={<PauseCircleOutlined />}
                  onClick={pauseGame}
                  style={{ marginTop: "10px" }}
                >
                  Pause
                </Button>
              )}
          </Space>
        </div>

        {/* Instructions Overlay (for new players) */}
        {canInteract && !hasActed && (
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              textAlign: "center",
              color: "white",
              fontSize: "1.5rem",
              textShadow: "2px 2px 4px rgba(0,0,0,0.8)",
              pointerEvents: "none",
              opacity: 0.6,
              animation: "pulse 2s infinite",
            }}
          >
            Click a player to select
          </div>
        )}
      </div>
    </div>
  );
};
