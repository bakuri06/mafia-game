// src/components/game/VoteDisplay.tsx
import React from "react";
import { Progress } from "antd";
import type { Player } from "../../types";

interface Props {
  players: Player[];
  currentVotes: Map<string, string>; // voterId -> candidateId
}

export const VoteDisplay: React.FC<Props> = ({ players, currentVotes }) => {
  // Count votes for each candidate
  const voteCounts = new Map<string, { count: number; voters: string[] }>();

  currentVotes.forEach((candidateId, voterId) => {
    if (!voteCounts.has(candidateId)) {
      voteCounts.set(candidateId, { count: 0, voters: [] });
    }
    const data = voteCounts.get(candidateId)!;
    data.count++;
    data.voters.push(voterId);
  });

  // Get alive players
  const alivePlayers = players.filter((p) => p.isAlive);
  const totalVotes = alivePlayers.length;

  // Sort candidates by vote count (descending)
  const sortedCandidates = Array.from(voteCounts.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .map(([candidateId, data]) => ({
      candidateId,
      ...data,
      candidate: players.find((p) => p.id === candidateId),
    }))
    .filter((c) => c.candidate); // Only show valid candidates

  if (sortedCandidates.length === 0) {
    return (
      <div
        style={{
          position: "absolute",
          bottom: "20px",
          left: "20px",
          background: "rgba(0, 0, 0, 0.9)",
          color: "white",
          padding: "15px",
          borderRadius: "8px",
          border: "2px solid #555",
          minWidth: "250px",
          zIndex: 100,
        }}
      >
        <h4 style={{ margin: "0 0 10px 0", color: "#1890ff" }}>
          📊 Vote Tracker
        </h4>
        <p style={{ margin: 0, opacity: 0.6 }}>No votes cast yet...</p>
      </div>
    );
  }

  return (
    <div
      style={{
        position: "absolute",
        bottom: "20px",
        left: "20px",
        background: "rgba(0, 0, 0, 0.9)",
        color: "white",
        padding: "15px",
        borderRadius: "8px",
        border: "2px solid #1890ff",
        minWidth: "300px",
        maxWidth: "400px",
        maxHeight: "300px",
        overflowY: "auto",
        zIndex: 100,
      }}
    >
      <h4 style={{ margin: "0 0 15px 0", color: "#1890ff" }}>
        📊 Vote Tracker ({currentVotes.size}/{totalVotes})
      </h4>

      {sortedCandidates.map(({ candidateId, count, voters, candidate }) => {
        const percentage = (count / totalVotes) * 100;
        const majorityNeeded = Math.floor(totalVotes / 2) + 1;
        const isMajority = count >= majorityNeeded;

        return (
          <div
            key={candidateId}
            style={{
              marginBottom: "15px",
              padding: "10px",
              background: isMajority
                ? "rgba(82, 196, 26, 0.1)"
                : "rgba(255, 255, 255, 0.05)",
              borderRadius: "6px",
              border: isMajority ? "1px solid #52c41a" : "1px solid #333",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: "8px",
              }}
            >
              <span style={{ fontWeight: "bold" }}>
                {candidate?.username}
                {isMajority && " 👑"}
              </span>
              <span>
                {count} vote{count !== 1 ? "s" : ""}
              </span>
            </div>

            <Progress
              percent={percentage}
              strokeColor={isMajority ? "#52c41a" : "#1890ff"}
              showInfo={false}
              size="small"
            />

            {/* Show who voted */}
            <div
              style={{
                marginTop: "5px",
                fontSize: "0.75rem",
                opacity: 0.7,
              }}
            >
              {voters
                .map((voterId) => {
                  const voter = players.find((p) => p.id === voterId);
                  return voter?.username;
                })
                .join(", ")}
            </div>
          </div>
        );
      })}

      {/* Majority indicator */}
      <div
        style={{
          marginTop: "10px",
          paddingTop: "10px",
          borderTop: "1px solid #333",
          fontSize: "0.85rem",
          opacity: 0.8,
        }}
      >
        Majority needed: {Math.floor(totalVotes / 2) + 1} votes
      </div>
    </div>
  );
};
