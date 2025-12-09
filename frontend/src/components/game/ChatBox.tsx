import { useState, useEffect, useRef } from "react";
import { useGame } from "../../context/GameContext";
import socketService from "../../services/socket";
import { Input, Button } from "antd";
import { SendOutlined } from "@ant-design/icons";

export const ChatBox = () => {
  const { messages, gameState, players } = useGame();
  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = () => {
    if (!text.trim()) return;
    if (gameState.roomId) {
      socketService.emit("game:chat_send", { roomId: gameState.roomId, text });
      setText("");
    }
  };

  const myPlayer = players.find((p) => p.id === gameState.myId);
  const isNight = gameState.phase === "NIGHT";
  
  const canChat = !isNight || (isNight && myPlayer?.team === "BLACK");

  return (
    <div
      style={{
        width: "25%",
        height: "100vh",
        background: "#222",
        display: "flex",
        flexDirection: "column",
        borderRight: "1px solid #444",
      }}
    >
      <div
        style={{
          padding: "15px",
          borderBottom: "1px solid #444",
          color: "white",
        }}
      >
        <h3>Chat Room</h3>
        {isNight && (
          <span style={{ color: "red", fontSize: "12px" }}>
            Night Phase (Mafia Only)
          </span>
        )}
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "10px" }}>
        {messages.map((msg: any) => (
          <div
            key={msg.id}
            style={{
              marginBottom: "8px",
              textAlign:
                msg.senderName === myPlayer?.username ? "right" : "left",
            }}
          >
            <div
              style={{
                display: "inline-block",
                background:
                  msg.scope === "MAFIA"
                    ? "#d32f2f"
                    : msg.senderName === myPlayer?.username
                    ? "#1890ff"
                    : "#444",
                color: "white",
                padding: "8px 12px",
                borderRadius: "12px",
                maxWidth: "80%",
              }}
            >
              <div
                style={{ fontSize: "10px", opacity: 0.8, marginBottom: "2px" }}
              >
                {msg.senderName}
              </div>
              {msg.text}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div style={{ padding: "10px", background: "#1a1a1a" }}>
        <div style={{ display: "flex", gap: "5px" }}>
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onPressEnter={sendMessage}
            placeholder={canChat ? "Type a message..." : "Silence..."}
            disabled={!canChat}
            style={{ background: "#333", color: "white", border: "none" }}
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={sendMessage}
            disabled={!canChat}
          />
        </div>
      </div>
    </div>
  );
};