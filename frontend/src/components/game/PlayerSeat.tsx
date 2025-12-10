// src/components/game/PlayerSeat.tsx - Enhanced Version
import React from "react";
import type { Player } from "../../types";
import "./Game.css";

import imgBack from "../../assets/card.png";
import imgMafia from "../../assets/card.png";
import imgDoctor from "../../assets/card.png";
import imgCitizen from "../../assets/card.png";

interface Props {
  player: Player;
  style: React.CSSProperties;
  onClick: () => void;
  isSelected?: boolean;
  isSelectable?: boolean;
}

// Helper to map Role string to Image Import
const getRoleImage = (role: string | null) => {
  switch (role) {
    case "MAFIA":
      return imgMafia;
    case "MAFIA_BOSS":
      return imgMafia;
    case "DOCTOR":
      return imgDoctor;
    case "CIVILIAN":
      return imgCitizen;
    default:
      return imgBack;
  }
};

// Helper to get role emoji for better visual representation
const getRoleEmoji = (role: string | null) => {
  switch (role) {
    case "MAFIA":
      return "🔫";
    case "MAFIA_BOSS":
      return "👑";
    case "DOCTOR":
      return "💉";
    case "DETECTIVE":
      return "🔍";
    case "CIVILIAN":
      return "👤";
    case "MANIAC":
      return "🔪";
    default:
      return "❓";
  }
};

export const PlayerSeat: React.FC<Props> = ({
  player,
  style,
  onClick,
  isSelected = false,
  isSelectable = false,
}) => {
  const roleImage = getRoleImage(player.role);
  const roleEmoji = getRoleEmoji(player.role);

  // Dynamic Border Styling - Enhanced
  const getBorderStyle = () => {
    if (isSelected) {
      return "3px solid #ffd700"; // Gold
    }
    if (isSelectable) {
      return "2px dashed rgba(255, 255, 255, 0.6)";
    }
    return "2px solid rgba(85, 85, 85, 0.5)";
  };

  // Dynamic Box Shadow
  const getBoxShadow = () => {
    if (isSelected) {
      return "0 0 30px rgba(255, 215, 0, 0.7), 0 0 60px rgba(255, 215, 0, 0.4)";
    }
    if (player.attributes.isSpeaking) {
      return "0 0 25px rgba(82, 196, 26, 0.7), 0 0 50px rgba(82, 196, 26, 0.4)";
    }
    if (isSelectable) {
      return "0 8px 20px rgba(0, 0, 0, 0.6), 0 0 15px rgba(255, 255, 255, 0.1)";
    }
    return "0 8px 20px rgba(0, 0, 0, 0.6)";
  };

  const cursorStyle = isSelectable ? "pointer" : "default";

  // Status Classes
  const statusClasses = [
    "avatar-wrapper",
    player.attributes.isSpeaking ? "speaking" : "",
    !player.isAlive ? "dead" : "",
    isSelected ? "selected" : "",
    isSelectable ? "selectable" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={`player-seat ${isSelected ? "selected" : ""} ${
        isSelectable ? "selectable" : ""
      }`}
      style={{ ...style, cursor: cursorStyle }}
      onClick={() => isSelectable && onClick()}
    >
      <div
        className={statusClasses}
        style={{
          border: getBorderStyle(),
          boxShadow: getBoxShadow(),
          transform: isSelected ? "scale(1.1)" : "scale(1)",
          transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
          position: "relative",
        }}
      >
        {/* Use emoji instead of/alongside image for better visibility */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "2.5rem",
            zIndex: 2,
          }}
        >
          {roleEmoji}
        </div>

        {/* Background image (optional) */}
        <img
          src={roleImage}
          alt={player.role || "Hidden"}
          className="avatar-img"
          style={{ opacity: 0.3 }}
        />

        {/* Mute Icon Overlay */}
        {player.attributes.isMuted && (
          <div
            className="mute-icon"
            style={{
              position: "absolute",
              bottom: 4,
              right: 4,
              background: "rgba(255, 0, 0, 0.9)",
              borderRadius: "50%",
              padding: "4px",
              fontSize: "12px",
              lineHeight: 1,
              boxShadow: "0 2px 8px rgba(0, 0, 0, 0.5)",
              zIndex: 10,
            }}
          >
            🔇
          </div>
        )}

        {/* Speaking Indicator */}
        {player.attributes.isSpeaking && (
          <div
            style={{
              position: "absolute",
              top: -5,
              left: -5,
              width: "calc(100% + 10px)",
              height: "calc(100% + 10px)",
              border: "3px solid #52c41a",
              borderRadius: "10px",
              animation: "speakingPulse 1.5s ease-in-out infinite",
              pointerEvents: "none",
              zIndex: 1,
            }}
          />
        )}
      </div>

      {/* Player Name - Enhanced */}
      <span className="player-name">
        {player.username}
        {player.id === player.username && (
          <span style={{ color: "#1890ff", marginLeft: "4px" }}>(You)</span>
        )}
      </span>

      {/* Role Display (if visible) */}
      {player.role && (
        <span
          style={{
            fontSize: "10px",
            color: "#aaa",
            marginTop: "2px",
            background: "rgba(0, 0, 0, 0.7)",
            padding: "2px 6px",
            borderRadius: "8px",
            display: "inline-block",
          }}
        >
          {player.role.replace(/_/g, " ")}
        </span>
      )}

      {/* Alive Status Indicator */}
      {!player.isAlive && (
        <span
          style={{
            fontSize: "10px",
            color: "#ff4d4f",
            marginTop: "2px",
            background: "rgba(255, 77, 79, 0.2)",
            padding: "2px 6px",
            borderRadius: "8px",
            display: "inline-block",
            border: "1px solid rgba(255, 77, 79, 0.5)",
          }}
        >
          💀 DEAD
        </span>
      )}
    </div>
  );
};