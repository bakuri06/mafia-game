// src/App.tsx - Enhanced Version
import { useState, useEffect } from "react";
import { GameProvider, useGame } from "./context/GameContext";
import { GameView } from "./components/game/GameView";
import {
  Button,
  Input,
  Spin,
  Alert,
  Space,
  Card,
  Typography,
  Divider,
} from "antd";
import {
  UserOutlined,
  KeyOutlined,
  LoadingOutlined,
  CopyOutlined,
  TeamOutlined,
  RocketOutlined,
} from "@ant-design/icons";
import socketService from "./services/socket";
import "./App.css";

const { Title, Text } = Typography;

// --- 1. Main Menu (Login) - Enhanced ---
const MainMenu = () => {
  const { joinRoom, createRoom, error } = useGame();
  const [username, setUsername] = useState("");
  const [roomId, setRoomId] = useState("");
  const [mode, setMode] = useState<"CREATE" | "JOIN">("CREATE");
  const [isLoading, setIsLoading] = useState(false);

  // Check for saved session on mount
  useEffect(() => {
    const savedToken = socketService.getReconnectToken();
    const savedRoomId = socketService.getRoomId();

    if (savedToken && savedRoomId) {
      console.log("Found saved session, attempting reconnect...");
      setIsLoading(true);

      setTimeout(() => {
        setIsLoading(false);
      }, 5000);
    }
  }, []);

  const handleAction = async () => {
    if (!username.trim()) {
      return;
    }

    setIsLoading(true);

    try {
      if (mode === "CREATE") {
        createRoom(username.trim(), {
          maxPlayers: 10,
          includeManiac: true,
          roundDuration: 60,
        });
      } else {
        if (!roomId.trim()) {
          setIsLoading(false);
          return;
        }
        joinRoom(roomId.trim().toUpperCase(), username.trim());
      }
    } catch (err) {
      console.error("Action failed:", err);
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleAction();
    }
  };

  if (isLoading) {
    return (
      <Card
        className="menu-card scale-in"
        style={{
          width: 400,
          textAlign: "center",
        }}
      >
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Spin
            indicator={
              <LoadingOutlined
                style={{ fontSize: 64, color: "#d32f2f" }}
                spin
              />
            }
          />
          <div>
            <Title level={3} style={{ color: "white", margin: 0 }}>
              {socketService.getReconnectToken()
                ? "Reconnecting..."
                : "Connecting..."}
            </Title>
            <Text style={{ color: "#999", fontSize: "0.9rem" }}>
              {socketService.getReconnectToken()
                ? "Restoring your session"
                : "Establishing connection"}
            </Text>
          </div>
        </Space>
      </Card>
    );
  }

  return (
    <Card
      className="menu-card"
      style={{
        width: 480,
      }}
    >
      <Space direction="vertical" size="large" style={{ width: "100%" }}>
        {/* Header with enhanced styling */}
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: "5rem",
              marginBottom: "10px",
              animation: "pulse 3s ease-in-out infinite",
            }}
          >
            🎭
          </div>
          <Title
            level={1}
            className="gradient-text"
            style={{ 
              margin: 0, 
              fontSize: "3.5rem",
              fontWeight: 800,
              letterSpacing: "2px"
            }}
          >
            MAFIA
          </Title>
          <Text style={{ color: "#999", fontSize: "1rem", fontStyle: "italic" }}>
            A game of deception and deduction
          </Text>
        </div>

        {/* Error Alert with animation */}
        {error && (
          <Alert
            message="Error"
            description={error}
            type="error"
            closable
            showIcon
            style={{
              borderRadius: "10px",
              animation: "errorShake 0.5s ease-in-out",
            }}
          />
        )}

        {/* Username Input */}
        <div>
          <Text
            style={{
              color: "#ccc",
              marginBottom: "10px",
              display: "block",
              fontSize: "0.95rem",
              fontWeight: 500,
            }}
          >
            Your Nickname
          </Text>
          <Input
            prefix={<UserOutlined style={{ color: "#999", fontSize: "16px" }} />}
            placeholder="Enter your name"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyPress={handleKeyPress}
            size="large"
            maxLength={20}
            style={{
              borderRadius: "10px",
              padding: "12px 15px",
              fontSize: "1rem",
            }}
          />
        </div>

        {/* Room Code Input (JOIN mode only) */}
        {mode === "JOIN" && (
          <div style={{ animation: "fadeInUp 0.3s ease-out" }}>
            <Text
              style={{
                color: "#ccc",
                marginBottom: "10px",
                display: "block",
                fontSize: "0.95rem",
                fontWeight: 500,
              }}
            >
              Room Code
            </Text>
            <Input
              prefix={<KeyOutlined style={{ color: "#999", fontSize: "16px" }} />}
              placeholder="ABC123"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value.toUpperCase())}
              onKeyPress={handleKeyPress}
              size="large"
              maxLength={6}
              style={{
                textTransform: "uppercase",
                letterSpacing: "4px",
                fontFamily: "monospace",
                fontSize: "1.3rem",
                fontWeight: "bold",
                textAlign: "center",
                borderRadius: "10px",
                padding: "12px 15px",
              }}
            />
          </div>
        )}

        {/* Action Button with enhanced styling */}
        <Button
          type="primary"
          size="large"
          block
          icon={mode === "CREATE" ? <RocketOutlined /> : <TeamOutlined />}
          onClick={handleAction}
          disabled={!username.trim() || (mode === "JOIN" && !roomId.trim())}
          style={{
            height: "56px",
            fontSize: "1.15rem",
            fontWeight: 700,
            borderRadius: "10px",
            letterSpacing: "0.5px",
          }}
        >
          {mode === "CREATE" ? "🎲 Create New Game" : "🚪 Join Game"}
        </Button>

        <Divider style={{ margin: "10px 0" }} />

        {/* Mode Toggle */}
        <div style={{ textAlign: "center" }}>
          <Text style={{ color: "#888", fontSize: "0.95rem" }}>
            {mode === "CREATE" ? "Have a room code? " : "Want to host? "}
          </Text>
          <Button
            type="link"
            onClick={() => {
              setMode(mode === "CREATE" ? "JOIN" : "CREATE");
              setRoomId("");
            }}
            style={{
              color: "#d32f2f",
              padding: 0,
              fontWeight: 600,
              fontSize: "0.95rem",
            }}
          >
            {mode === "CREATE" ? "Join Existing Game" : "Create New Game"}
          </Button>
        </div>

        {/* Clear Session Button (Debug) */}
        {socketService.getReconnectToken() && (
          <Button
            size="small"
            type="text"
            onClick={() => {
              socketService.clearSession();
              window.location.reload();
            }}
            style={{
              color: "#666",
              fontSize: "0.75rem",
              opacity: 0.7,
            }}
          >
            Clear saved session
          </Button>
        )}
      </Space>
    </Card>
  );
};

// --- 2. Waiting Room (Lobby) - Enhanced ---
const WaitingLobby = () => {
  const { gameState, players, startGame, leaveRoom, config } = useGame();
  const [copied, setCopied] = useState(false);

  const me = players.find((p) => p.id === gameState.myId);
  const isHost = me?.isHost;
  const connectedPlayers = players.filter((p) => p.isConnected);
  const disconnectedPlayers = players.filter((p) => !p.isConnected);

  const copyCode = async () => {
    if (gameState.roomId) {
      try {
        await navigator.clipboard.writeText(gameState.roomId);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        console.error("Failed to copy:", err);
      }
    }
  };

  const handleLeave = () => {
    if (window.confirm("Are you sure you want to leave?")) {
      leaveRoom();
      socketService.clearSession();
    }
  };

  const canStart = connectedPlayers.length >= 5 && isHost;

  return (
    <Card
      className="menu-card"
      style={{
        width: 550,
      }}
    >
      <Space direction="vertical" size="large" style={{ width: "100%" }}>
        {/* Room Header - Enhanced */}
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: "3.5rem",
              marginBottom: "10px",
              animation: "pulse 3s ease-in-out infinite",
            }}
          >
            🏛️
          </div>
          <Title level={2} style={{ color: "white", margin: "0 0 15px 0" }}>
            Lobby
          </Title>
          <div
            className="glass-card"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "15px",
              padding: "12px 24px",
            }}
          >
            <Text style={{ color: "#999", fontSize: "0.9rem" }}>
              Room Code:
            </Text>
            <Text
              style={{
                color: "#1890ff",
                fontFamily: "monospace",
                fontSize: "2.2rem",
                fontWeight: "bold",
                letterSpacing: "5px",
              }}
            >
              {gameState.roomId}
            </Text>
            <Button
              icon={<CopyOutlined />}
              onClick={copyCode}
              type={copied ? "primary" : "default"}
              style={{
                background: copied ? "#52c41a" : undefined,
                borderColor: copied ? "#52c41a" : undefined,
                borderRadius: "8px",
                height: "40px",
                transition: "all 0.3s ease",
              }}
            >
              {copied ? "✓ Copied!" : "Copy"}
            </Button>
          </div>
        </div>

        <Divider style={{ margin: 0 }} />

        {/* Player Count */}
        <div
          className="glass-card"
          style={{
            padding: "12px 20px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Text style={{ color: "#ccc", fontSize: "1.05rem", fontWeight: 500 }}>
            👥 Players: {connectedPlayers.length} / {config?.maxPlayers || 10}
          </Text>
          {disconnectedPlayers.length > 0 && (
            <Text style={{ color: "#ff4d4f", fontSize: "0.9rem" }}>
              ({disconnectedPlayers.length} disconnected)
            </Text>
          )}
        </div>

        {/* Player List - Enhanced */}
        <div
          style={{
            maxHeight: "320px",
            overflowY: "auto",
            background: "rgba(0, 0, 0, 0.3)",
            borderRadius: "12px",
            padding: "12px",
            border: "1px solid rgba(255, 255, 255, 0.1)",
          }}
        >
          <Space direction="vertical" style={{ width: "100%" }} size="small">
            {players.map((p, index) => (
              <div
                key={p.id}
                className="lobby-item"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "12px 16px",
                  background:
                    p.id === gameState.myId
                      ? "rgba(24, 144, 255, 0.15)"
                      : "rgba(255, 255, 255, 0.03)",
                  borderRadius: "8px",
                  border:
                    p.id === gameState.myId
                      ? "2px solid rgba(24, 144, 255, 0.5)"
                      : "1px solid rgba(255, 255, 255, 0.05)",
                  opacity: p.isConnected ? 1 : 0.5,
                  animation: `fadeInUp 0.3s ease-out ${index * 0.05}s both`,
                }}
              >
                <Space>
                  {/* Avatar Circle */}
                  <div
                    style={{
                      width: "40px",
                      height: "40px",
                      borderRadius: "50%",
                      background: p.isConnected
                        ? "linear-gradient(135deg, #52c41a 0%, #389e0d 100%)"
                        : "linear-gradient(135deg, #666 0%, #444 100%)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "white",
                      fontWeight: "bold",
                      fontSize: "1.1rem",
                      boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
                    }}
                  >
                    {p.username[0].toUpperCase()}
                  </div>
                  <div>
                    <Text style={{ color: "white", fontSize: "1rem", fontWeight: 500 }}>
                      {p.username}
                    </Text>
                    <Space size={4} style={{ marginLeft: "8px" }}>
                      {p.id === gameState.myId && (
                        <Text style={{ color: "#1890ff", fontSize: "0.85rem" }}>
                          (You)
                        </Text>
                      )}
                      {!p.isConnected && (
                        <Text style={{ color: "#ff4d4f", fontSize: "0.85rem" }}>
                          [Disconnected]
                        </Text>
                      )}
                    </Space>
                  </div>
                </Space>
                <Space>
                  {p.isHost && (
                    <div
                      style={{
                        fontSize: "1.5rem",
                        animation: "pulse 2s ease-in-out infinite",
                      }}
                      title="Host"
                    >
                      ⭐
                    </div>
                  )}
                </Space>
              </div>
            ))}
          </Space>
        </div>

        {/* Game Settings */}
        {isHost && config && (
          <div
            className="glass-card"
            style={{
              padding: "12px 16px",
            }}
          >
            <Text style={{ color: "#999", fontSize: "0.9rem" }}>
              ⚙️ Settings: Max {config.maxPlayers} players
              {config.includeManiac && ", Maniac enabled"}
            </Text>
          </div>
        )}

        {/* Start Game / Waiting */}
        {isHost ? (
          <Button
            type="primary"
            size="large"
            block
            icon={<RocketOutlined />}
            onClick={startGame}
            disabled={!canStart}
            style={{
              height: "56px",
              fontSize: "1.15rem",
              fontWeight: 700,
              borderRadius: "10px",
              background: canStart
                ? "linear-gradient(135deg, #52c41a 0%, #389e0d 100%)"
                : undefined,
              borderColor: canStart ? "#52c41a" : undefined,
            }}
          >
            {canStart
              ? "🎮 Start Game"
              : `Need ${5 - connectedPlayers.length} more players`}
          </Button>
        ) : (
          <div
            className="glass-card"
            style={{
              textAlign: "center",
              padding: "20px",
            }}
          >
            <Text
              style={{
                color: "#999",
                fontStyle: "italic",
                fontSize: "1rem",
              }}
            >
              ⏳ Waiting for host to start the game...
            </Text>
          </div>
        )}

        {/* Leave Button - Enhanced */}
        <Button
          danger
          block
          onClick={handleLeave}
          style={{
            height: "48px",
            fontSize: "1rem",
            fontWeight: 600,
            borderRadius: "10px",
          }}
        >
          Leave Room
        </Button>
      </Space>
    </Card>
  );
};

// --- 3. Connection Status Overlay - Enhanced ---
const ConnectionStatus = () => {
  const { isConnected, isReconnecting } = useGame();

  if (isConnected) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        background: "rgba(0, 0, 0, 0.95)",
        backdropFilter: "blur(10px)",
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Card
        className="glass-card scale-in"
        style={{
          textAlign: "center",
          padding: "40px",
        }}
      >
        <Space direction="vertical" size="large">
          <Spin
            indicator={
              <LoadingOutlined
                style={{ fontSize: 64, color: "#ff4d4f" }}
                spin
              />
            }
          />
          <div>
            <Title level={3} style={{ color: "white", margin: 0 }}>
              {isReconnecting ? "Reconnecting..." : "Connecting..."}
            </Title>
            <Text style={{ color: "#999", fontSize: "1rem" }}>
              {isReconnecting
                ? "Attempting to restore your session"
                : "Establishing connection to server"}
            </Text>
          </div>
        </Space>
      </Card>
    </div>
  );
};

// --- 4. The Router ---
const GameRouter = () => {
  const { gameState, isConnected } = useGame();

  if (!isConnected) {
    return <ConnectionStatus />;
  }

  if (gameState.phase === "LOBBY" && !gameState.roomId) {
    return <MainMenu />;
  }

  if (gameState.phase === "LOBBY" && gameState.roomId) {
    return <WaitingLobby />;
  }

  return <GameView />;
};

// --- 5. Main App Component ---
export default function App() {
  return (
    <GameProvider>
      <div className="app-container">
        <GameRouter />
      </div>
    </GameProvider>
  );
}