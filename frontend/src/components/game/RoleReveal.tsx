// src/components/game/RoleReveal.tsx - Enhanced Version
import React from "react";
import imgMafia from "../../assets/card-mafia.png";
import imgDoctor from "../../assets/card-doctor.png";
import imgDon from "../../assets/card-don.png";
import imgDetective from "../../assets/card-detective.png";
import imgCitizen from "../../assets/card-citizien.png";

import type { Player, Role } from "../../types";

interface Props {
  player: Player | undefined;
  timer: number;
}

export const RoleReveal: React.FC<Props> = ({ player, timer }) => {
  if (!player) return null;

  // Helper to get image
  const getCardImg = (role: Role) => {
    if (role === "MAFIA") return imgMafia;
    if (role === "DOCTOR") return imgDoctor;
    if (role == "MAFIA_BOSS") return imgDon;
    if (role === "DETECTIVE") return imgDetective;
    if (role == "CIVILIAN") return imgCitizen;
    return imgCitizen; // Fallback
  };

  // Helper to get role colors
  const getRoleColor = (role: Role) => {
    if (role === "MAFIA" || role === "MAFIA_BOSS") return "#ff4d4f";
    if (role === "DOCTOR") return "#52c41a";
    if (role === "DETECTIVE") return "#1890ff";
    if (role === "MANIAC") return "#722ed1";
    return "#ffa940"; // Civilian
  };

  // Helper to get role emoji
  const getRoleEmoji = (role: Role) => {
    if (role === "MAFIA") return "🔫";
    if (role === "MAFIA_BOSS") return "👑";
    if (role === "DOCTOR") return "💉";
    if (role === "DETECTIVE") return "🔍";
    if (role === "MANIAC") return "🔪";
    return "👤"; // Civilian
  };

  const roleColor = getRoleColor(player.role || "CIVILIAN");
  const roleEmoji = getRoleEmoji(player.role || "CIVILIAN");

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        background: "linear-gradient(135deg, rgba(0, 0, 0, 0.98) 0%, rgba(10, 10, 30, 0.98) 100%)",
        backdropFilter: "blur(15px)",
        zIndex: 999,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        color: "white",
        animation: "fadeIn 0.5s ease-out",
      }}
    >
      {/* Background Effect */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          background: `radial-gradient(circle at 50% 50%, ${roleColor}15 0%, transparent 70%)`,
          animation: "pulse 3s ease-in-out infinite",
          pointerEvents: "none",
        }}
      />

      {/* Role Emoji */}
      <div
        style={{
          fontSize: "6rem",
          marginBottom: "20px",
          animation: "scaleIn 0.6s ease-out",
        }}
      >
        {roleEmoji}
      </div>

      {/* Role Title */}
      <h1
        style={{
          fontSize: "4rem",
          color: roleColor,
          marginBottom: "30px",
          fontWeight: 900,
          letterSpacing: "3px",
          textTransform: "uppercase",
          textShadow: `0 0 30px ${roleColor}, 0 0 60px ${roleColor}80`,
          animation: "fadeInUp 0.6s ease-out 0.2s both",
        }}
      >
        YOU ARE THE
      </h1>

      <h2
        style={{
          fontSize: "3.5rem",
          color: roleColor,
          marginBottom: "40px",
          fontWeight: 800,
          letterSpacing: "2px",
          animation: "fadeInUp 0.6s ease-out 0.4s both",
        }}
      >
        {player.role?.replace(/_/g, " ")}
      </h2>

      {/* Card Display */}
      <div
        style={{
          width: "280px",
          height: "390px",
          border: `5px solid ${roleColor}`,
          borderRadius: "20px",
          overflow: "hidden",
          boxShadow: `0 0 60px ${roleColor}80, 0 0 120px ${roleColor}40`,
          animation: "scaleIn 0.6s ease-out 0.6s both",
          position: "relative",
        }}
      >
        <img
          src={getCardImg(player.role || "CIVILIAN")}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
          alt={player.role || "Card"}
        />
        
        {/* Glow Overlay */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            background: `linear-gradient(135deg, ${roleColor}20 0%, transparent 50%)`,
            pointerEvents: "none",
          }}
        />
      </div>

      {/* Team Info */}
      <div
        style={{
          marginTop: "30px",
          padding: "12px 30px",
          background: "rgba(0, 0, 0, 0.6)",
          backdropFilter: "blur(10px)",
          borderRadius: "12px",
          border: `2px solid ${roleColor}40`,
          animation: "fadeInUp 0.6s ease-out 0.8s both",
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: "1.3rem",
            fontWeight: 600,
            color: "#ccc",
          }}
        >
          Team:{" "}
          <span style={{ color: roleColor, fontWeight: "bold" }}>
            {player.team === "RED"
              ? "🏛️ CIVILIANS"
              : player.team === "BLACK"
              ? "🔫 MAFIA"
              : "🔪 MANIAC"}
          </span>
        </p>
      </div>

      {/* Timer */}
      <h2
        style={{
          marginTop: "40px",
          fontSize: "2.5rem",
          fontWeight: "bold",
          animation: timer < 3 ? "timerPulse 1s ease-in-out infinite" : "none",
          color: timer < 3 ? "#ff4d4f" : "white",
        }}
      >
        Game Starting in: <span style={{ color: roleColor }}>{timer}</span>
      </h2>

      {/* Instructions */}
      <p
        style={{
          marginTop: "20px",
          fontSize: "1.1rem",
          opacity: 0.7,
          textAlign: "center",
          maxWidth: "600px",
          lineHeight: "1.6",
          animation: "fadeIn 0.6s ease-out 1s both",
        }}
      >
        {player.team === "BLACK" &&
          "Work with your fellow mafia members to eliminate the civilians."}
        {player.team === "RED" &&
          player.role === "DOCTOR" &&
          "Heal players each night to protect them from attacks."}
        {player.team === "RED" &&
          player.role === "DETECTIVE" &&
          "Investigate players each night to discover their allegiance."}
        {player.team === "RED" &&
          player.role === "CIVILIAN" &&
          "Work with other civilians to identify and eliminate the mafia."}
        {player.team === "GREY" &&
          "Eliminate everyone to be the last one standing."}
      </p>

      {/* CSS for animations */}
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.8);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        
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
        
        @keyframes timerPulse {
          0%, 100% {
            transform: scale(1);
            text-shadow: 0 0 20px #ff4d4f;
          }
          50% {
            transform: scale(1.1);
            text-shadow: 0 0 40px #ff4d4f;
          }
        }
      `}</style>
    </div>
  );
};