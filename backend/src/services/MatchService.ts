import { prisma } from '../db/prisma';
import { Room } from '../engine/Room';
import { Team } from '../types/game';

export class MatchService {
  
  static async saveMatchRecord(room: Room, winner: Team) {
    const startTime = new Date(Date.now() - (room.state.turn * 60000)); // Approx start time
    const endTime = new Date();

    try {
      // We use a transaction to ensure atomicity
      const match = await prisma.$transaction(async (tx: any) => {
        
        // 1. Create the Match Record
        const newMatch = await tx.match.create({
          data: {
            startTime: startTime,
            endTime: endTime,
            winner: winner
          }
        });

        // 2. Prepare Player Records
        const playerRecords = [];
        
        for (const player of room.players.values()) {
          // Skip guests who don't have a DB account
          if (!player.dbUserId) continue;

          // Determine Result (WON/LOST)
          const hasWon = player.team === winner;
          
          playerRecords.push({
            matchId: newMatch.id,
            userId: player.dbUserId,
            role: player.role || 'SPECTATOR',
            result: hasWon ? 'WON' : 'LOST'
          });
        }

        // 3. Bulk Insert Players
        if (playerRecords.length > 0) {
          await tx.matchPlayer.createMany({
            data: playerRecords
          });
        }

        return newMatch;
      });

      console.log(`✅ Match ${match.id} saved successfully.`);
      return match;

    } catch (error) {
      console.error("❌ Failed to save match history:", error);
      // We do not throw here to prevent crashing the game server 
      // just because stats failed to save.
    }
  }
}