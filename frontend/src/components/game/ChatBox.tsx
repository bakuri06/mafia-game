// src/components/game/ChatBox.tsx - Enhanced Version
import { useState, useEffect, useRef } from "react";
import { useGame } from "../../context/GameContext";
import socketService from "../../services/socket";
import { Input, Button, Badge } from "antd";
import { SendOutlined } from "@ant-design/icons";

export const ChatBox = () => {
  const { messages, gameState, players } = useGame();
  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom with smooth animation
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

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const myPlayer = players.find((p) => p.id === gameState.myId);
  const isNight = gameState.phase === "NIGHT";

  const canChat = !isNight || (isNight && myPlayer?.team === "BLACK");

  return (
    <div
      style={{
        width: "320px",
        height: "100vh",
        background: "linear-gradient(135deg, #1a1a1a 0%, #0d0d0d 100%)",
        display: "flex",
        flexDirection: "column",
        borderRight: "1px solid rgba(255, 255, 255, 0.1)",
        boxShadow: "4px 0 20px rgba(0, 0, 0, 0.5)",
      }}
    >
      {/* Chat Header - Enhanced */}
      <div
        style={{
          padding: "20px",
          borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
          background: "rgba(0, 0, 0, 0.5)",
          backdropFilter: "blur(10px)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "8px",
          }}
        >
          <h3
            style={{
              margin: 0,
              color: "white",
              fontSize: "1.2rem",
              fontWeight: "bold",
              display: "flex",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <span style={{ fontSize: "1.4rem" }}>💬</span>
            Chat Room
          </h3>
          <Badge
            count={messages.length}
            style={{
              backgroundColor: "#1890ff",
              boxShadow: "0 0 10px rgba(24, 144, 255, 0.5)",
            }}
          />
        </div>
        {isNight && (
          <div
            style={{
              padding: "6px 12px",
              background: "rgba(211, 47, 47, 0.2)",
              border: "1px solid rgba(211, 47, 47, 0.5)",
              borderRadius: "6px",
              fontSize: "0.8rem",
              color: "#ff4d4f",
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span>🌙</span>
            Night Phase (Mafia Only)
          </div>
        )}
      </div>

      {/* Messages Container - Enhanced */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "15px",
          background: "rgba(0, 0, 0, 0.3)",
        }}
      >
        {messages.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              color: "#666",
              fontSize: "0.9rem",
              marginTop: "40px",
              fontStyle: "italic",
            }}
          >
            No messages yet... Be the first to say something!
          </div>
        ) : (
          messages.map((msg: any, index: number) => {
            const isMyMessage = msg.senderName === myPlayer?.username;
            const isMafiaChat = msg.scope === "MAFIA";

            return (
              <div
                key={msg.id}
                style={{
                  marginBottom: "12px",
                  textAlign: isMyMessage ? "right" : "left",
                  animation: `slideInRight 0.3s ease-out ${index * 0.02}s both`,
                }}
              >
                <div
                  style={{
                    display: "inline-block",
                    background: isMafiaChat
                      ? "linear-gradient(135deg, #d32f2f 0%, #b71c1c 100%)"
                      : isMyMessage
                      ? "linear-gradient(135deg, #1890ff 0%, #096dd9 100%)"
                      : "rgba(68, 68, 68, 0.8)",
                    color: "white",
                    padding: "10px 14px",
                    borderRadius: isMyMessage
                      ? "12px 12px 0 12px"
                      : "12px 12px 12px 0",
                    maxWidth: "80%",
                    wordWrap: "break-word",
                    boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
                    backdropFilter: "blur(10px)",
                    border: isMafiaChat
                      ? "1px solid rgba(255, 255, 255, 0.2)"
                      : "none",
                  }}
                >
                  <div
                    style={{
                      fontSize: "10px",
                      opacity: 0.8,
                      marginBottom: "4px",
                      fontWeight: 600,
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                      justifyContent: isMyMessage ? "flex-end" : "flex-start",
                    }}
                  >
                    {isMafiaChat && <span>🔫</span>}
                    {msg.senderName}
                  </div>
                  <div style={{ fontSize: "14px", lineHeight: "1.4" }}>
                    {msg.text}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Area - Enhanced */}
      <div
        style={{
          padding: "15px",
          background: "rgba(0, 0, 0, 0.6)",
          backdropFilter: "blur(10px)",
          borderTop: "1px solid rgba(255, 255, 255, 0.1)",
        }}
      >
        {!canChat && (
          <div
            style={{
              marginBottom: "10px",
              padding: "10px",
              background: "rgba(255, 77, 79, 0.15)",
              border: "1px solid rgba(255, 77, 79, 0.4)",
              borderRadius: "8px",
              fontSize: "0.85rem",
              color: "#ff4d4f",
              textAlign: "center",
              fontWeight: 600,
            }}
          >
            🔇 Chat is silenced during the night
          </div>
        )}
        <div style={{ display: "flex", gap: "8px" }}>
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={
              canChat ? "Type a message..." : "Waiting for daylight..."
            }
            disabled={!canChat}
            size="large"
            style={{
              background: canChat ? "rgba(26, 26, 26, 0.8)" : "rgba(26, 26, 26, 0.4)",
              color: "white",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              borderRadius: "8px",
              fontSize: "0.95rem",
            }}
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={sendMessage}
            disabled={!canChat || !text.trim()}
            size="large"
            style={{
              borderRadius: "8px",
              height: "40px",
              width: "50px",
              background: canChat
                ? "linear-gradient(135deg, #1890ff 0%, #096dd9 100%)"
                : undefined,
              border: "none",
            }}
          />
        </div>
      </div>
    </div>
  );
};