import React from "react";
import imgMafia from "../../assets/card-mafia.png";
import imgDoctor from "../../assets/card-doctor.png";
import imgDon from "../../assets/card-don.png";
import imgDetective from "../../assets/card-detective.png";
import imgCitizien from "../../assets/card-citizien.png";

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
    if (role == "CIVILIAN") return imgCitizien;
    return imgCitizien; // Fallback
  };

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        background: "rgba(0,0,0,0.95)",
        zIndex: 999,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        color: "white",
      }}
    >
      <h1 style={{ fontSize: "3rem", color: "#d32f2f", marginBottom: "20px" }}>
        YOU ARE THE {player.role}
      </h1>

      <div
        style={{
          width: "250px",
          height: "350px",
          border: "4px solid gold",
          borderRadius: "15px",
          overflow: "hidden",
          boxShadow: "0 0 50px gold",
        }}
      >
        <img
          src={getCardImg(player.role || "CIVILIAN")}
          style={{ width: "100%", height: "100%" }}
        />
      </div>

      <h2 style={{ marginTop: "30px" }}>Game Starting in: {timer}</h2>
      <p style={{ opacity: 0.7 }}>Team: {player.team}</p>
    </div>
  );
};
