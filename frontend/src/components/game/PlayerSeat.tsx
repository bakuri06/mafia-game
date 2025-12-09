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
  isSelected?: boolean; // New: Is this player currently clicked?
  isSelectable?: boolean; // New: Can I click this player right now?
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
      return imgBack; // Unknown or hidden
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

  // 1. Dynamic Border Styling
  // Gold if selected, Dashed if clickable, Grey if inactive
  const borderStyle = isSelected
    ? "4px solid #ffd700" // Gold
    : isSelectable
    ? "2px dashed #ffffff"
    : "2px solid #555";

  const cursorStyle = isSelectable ? "pointer" : "default";

  // 2. Status Classes for CSS animations
  const statusClasses = [
    "avatar-wrapper",
    player.attributes.isSpeaking ? "speaking" : "",
    !player.isAlive ? "dead" : "",
  ].join(" ");

  return (
    <div
      className="player-seat"
      style={{ ...style, cursor: cursorStyle }}
      onClick={() => isSelectable && onClick()}
    >
      <div
        className={statusClasses}
        style={{
          border: borderStyle,
          transition: "all 0.2s ease-in-out",
          transform: isSelected ? "scale(1.1)" : "scale(1)",
        }}
      >
        <img
          src={roleImage}
          alt={player.role || "Hidden"}
          className="avatar-img"
        />

        {/* Mute Icon Overlay */}
        {player.attributes.isMuted && (
          <div
            style={{
              position: "absolute",
              bottom: 2,
              right: 2,
              background: "rgba(255, 0, 0, 0.8)",
              borderRadius: "50%",
              padding: "2px",
              fontSize: "12px",
              lineHeight: 1,
            }}
          >
            🔇
          </div>
        )}
      </div>

      <span className="player-name">
        {player.username} {player.id === player.username ? "(You)" : ""}
      </span>

      {player.role && (
        <span style={{ fontSize: "10px", color: "#aaa", marginTop: "2px" }}>
          {player.role}
        </span>
      )}
    </div>
  );
};
