// src/App.tsx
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

// --- 1. Main Menu (Login) ---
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

      // Give reconnection attempt some time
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
        className="menu-card"
        style={{
          width: 400,
          textAlign: "center",
          background: "rgba(0, 0, 0, 0.8)",
          border: "1px solid #333",
        }}
      >
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Spin
            indicator={
              <LoadingOutlined
                style={{ fontSize: 48, color: "#d32f2f" }}
                spin
              />
            }
          />
          <Text style={{ color: "#999" }}>
            {socketService.getReconnectToken()
              ? "Reconnecting to game..."
              : "Connecting..."}
          </Text>
        </Space>
      </Card>
    );
  }

  return (
    <Card
      className="menu-card"
      style={{
        width: 450,
        background: "rgba(0, 0, 0, 0.85)",
        border: "2px solid #d32f2f",
        borderRadius: "12px",
      }}
    >
      <Space direction="vertical" size="large" style={{ width: "100%" }}>
        <div style={{ textAlign: "center" }}>
          <Title
            level={1}
            style={{ color: "#d32f2f", margin: 0, fontSize: "3rem" }}
          >
            🎭 MAFIA
          </Title>
          <Text style={{ color: "#999" }}>
            A game of deception and deduction
          </Text>
        </div>

        {error && (
          <Alert
            message="Error"
            description={error}
            type="error"
            closable
            showIcon
          />
        )}

        <div>
          <Text
            style={{ color: "#ccc", marginBottom: "8px", display: "block" }}
          >
            Your Nickname
          </Text>
          <Input
            prefix={<UserOutlined style={{ color: "#999" }} />}
            placeholder="Enter your name"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyPress={handleKeyPress}
            size="large"
            maxLength={20}
            style={{
              background: "#1a1a1a",
              border: "1px solid #333",
              color: "white",
            }}
          />
        </div>

        {mode === "JOIN" && (
          <div>
            <Text
              style={{ color: "#ccc", marginBottom: "8px", display: "block" }}
            >
              Room Code
            </Text>
            <Input
              prefix={<KeyOutlined style={{ color: "#999" }} />}
              placeholder="Enter 6-character code (e.g., ABC123)"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value.toUpperCase())}
              onKeyPress={handleKeyPress}
              size="large"
              maxLength={6}
              style={{
                background: "#1a1a1a",
                border: "1px solid #333",
                color: "white",
                textTransform: "uppercase",
                letterSpacing: "2px",
                fontFamily: "monospace",
              }}
            />
          </div>
        )}

        <Button
          type="primary"
          size="large"
          block
          icon={mode === "CREATE" ? <RocketOutlined /> : <TeamOutlined />}
          onClick={handleAction}
          disabled={!username.trim() || (mode === "JOIN" && !roomId.trim())}
          style={{
            height: "50px",
            fontSize: "1.1rem",
            fontWeight: "bold",
            background: "#d32f2f",
            borderColor: "#d32f2f",
          }}
        >
          {mode === "CREATE" ? "🎲 Create New Game" : "🚪 Join Game"}
        </Button>

        <Divider style={{ borderColor: "#333", margin: "8px 0" }} />

        <div style={{ textAlign: "center" }}>
          <Text style={{ color: "#888" }}>
            {mode === "CREATE" ? "Have a room code? " : "Want to host? "}
          </Text>
          <Button
            type="link"
            onClick={() => {
              setMode(mode === "CREATE" ? "JOIN" : "CREATE");
              setRoomId("");
            }}
            style={{ color: "#d32f2f", padding: 0 }}
          >
            {mode === "CREATE" ? "Join Existing Game" : "Create New Game"}
          </Button>
        </div>

        {/* Clear saved session button (debug) */}
        {socketService.getReconnectToken() && (
          <Button
            size="small"
            type="text"
            onClick={() => {
              socketService.clearSession();
              window.location.reload();
            }}
            style={{ color: "#666", fontSize: "0.75rem" }}
          >
            Clear saved session
          </Button>
        )}
      </Space>
    </Card>
  );
};

// --- 2. Waiting Room (Lobby) ---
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
        width: 500,
        background: "rgba(0, 0, 0, 0.85)",
        border: "2px solid #1890ff",
        borderRadius: "12px",
      }}
    >
      <Space direction="vertical" size="large" style={{ width: "100%" }}>
        {/* Room Header */}
        <div style={{ textAlign: "center" }}>
          <Title level={2} style={{ color: "white", margin: 0 }}>
            🏛️ Lobby
          </Title>
          <div style={{ marginTop: "12px" }}>
            <Text style={{ color: "#999", fontSize: "0.9rem" }}>
              Room Code:
            </Text>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "10px",
                marginTop: "8px",
              }}
            >
              <Text
                style={{
                  color: "#1890ff",
                  fontFamily: "monospace",
                  fontSize: "2rem",
                  fontWeight: "bold",
                  letterSpacing: "4px",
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
                }}
              >
                {copied ? "Copied!" : "Copy"}
              </Button>
            </div>
          </div>
        </div>

        <Divider style={{ borderColor: "#333", margin: 0 }} />

        {/* Player Count */}
        <div>
          <Text style={{ color: "#ccc", fontSize: "1rem" }}>
            👥 Players: {connectedPlayers.length} / {config?.maxPlayers || 10}
            {disconnectedPlayers.length > 0 && (
              <span style={{ color: "#ff4d4f", marginLeft: "10px" }}>
                ({disconnectedPlayers.length} disconnected)
              </span>
            )}
          </Text>
        </div>

        {/* Player List */}
        <div
          style={{
            maxHeight: "300px",
            overflowY: "auto",
            background: "#1a1a1a",
            borderRadius: "8px",
            padding: "12px",
          }}
        >
          <Space direction="vertical" style={{ width: "100%" }} size="small">
            {players.map((p) => (
              <div
                key={p.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "8px 12px",
                  background:
                    p.id === gameState.myId
                      ? "rgba(24, 144, 255, 0.1)"
                      : "transparent",
                  borderRadius: "6px",
                  border:
                    p.id === gameState.myId
                      ? "1px solid #1890ff"
                      : "1px solid transparent",
                  opacity: p.isConnected ? 1 : 0.5,
                }}
              >
                <Space>
                  <Text style={{ color: "white", fontSize: "1rem" }}>
                    {p.username}
                  </Text>
                  {p.id === gameState.myId && (
                    <Text style={{ color: "#1890ff", fontSize: "0.8rem" }}>
                      (You)
                    </Text>
                  )}
                  {!p.isConnected && (
                    <Text style={{ color: "#ff4d4f", fontSize: "0.8rem" }}>
                      [Disconnected]
                    </Text>
                  )}
                </Space>
                <Space>
                  {p.isHost && (
                    <Text style={{ color: "#ffd700", fontSize: "1.2rem" }}>
                      ★
                    </Text>
                  )}
                </Space>
              </div>
            ))}
          </Space>
        </div>

        {/* Game Settings (if host) */}
        {isHost && config && (
          <div
            style={{
              background: "#1a1a1a",
              padding: "12px",
              borderRadius: "8px",
              border: "1px solid #333",
            }}
          >
            <Text style={{ color: "#999", fontSize: "0.85rem" }}>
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
              height: "50px",
              fontSize: "1.1rem",
              fontWeight: "bold",
              background: canStart ? "#52c41a" : undefined,
              borderColor: canStart ? "#52c41a" : undefined,
            }}
          >
            {canStart
              ? "🎮 Start Game"
              : `Need ${5 - connectedPlayers.length} more players`}
          </Button>
        ) : (
          <div
            style={{
              textAlign: "center",
              padding: "15px",
              background: "#1a1a1a",
              borderRadius: "8px",
            }}
          >
            <Text style={{ color: "#999", fontStyle: "italic" }}>
              ⏳ Waiting for host to start the game...
            </Text>
          </div>
        )}

        {/* Leave Button */}
        <Button danger block onClick={handleLeave}>
          Leave Room
        </Button>
      </Space>
    </Card>
  );
};

// --- 3. Connection Status Overlay ---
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
        background: "rgba(0, 0, 0, 0.9)",
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Card
        style={{
          background: "#1a1a1a",
          border: "2px solid #ff4d4f",
          borderRadius: "12px",
          textAlign: "center",
        }}
      >
        <Space direction="vertical" size="large">
          <Spin
            indicator={
              <LoadingOutlined
                style={{ fontSize: 48, color: "#ff4d4f" }}
                spin
              />
            }
          />
          <div>
            <Title level={3} style={{ color: "white", margin: 0 }}>
              {isReconnecting ? "Reconnecting..." : "Connecting to server..."}
            </Title>
            <Text style={{ color: "#999" }}>
              {isReconnecting
                ? "Attempting to restore your session"
                : "Establishing connection"}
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

  // Show connection overlay if not connected
  if (!isConnected) {
    return <ConnectionStatus />;
  }

  // Phase A: Main Menu (No Room yet)
  if (gameState.phase === "LOBBY" && !gameState.roomId) {
    return <MainMenu />;
  }

  // Phase B: Inside Room, Waiting for Start
  if (gameState.phase === "LOBBY" && gameState.roomId) {
    return <WaitingLobby />;
  }

  // Phase C: Game Active (Night, Day, Voting, etc)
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
