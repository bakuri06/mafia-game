import { Role } from "../types/game";

export function distributeRoles(
  playerCount: number,
  includeManiac: boolean
): Role[] {
  const roles: Role[] = [];

  // 1. Mandatory Special Roles
  roles.push("MAFIA_BOSS");
  roles.push("DOCTOR");
  roles.push("DETECTIVE");

  if (includeManiac && playerCount >= 6) {
    roles.push("MANIAC");
  }

  // 2. Calculate Mafia minions (Approx 25-30% of total population)
  // We subtract 1 because the Boss is already added.
  const mafiaCount = Math.floor(playerCount / 3.5) - 1;

  for (let i = 0; i < Math.max(0, mafiaCount); i++) {
    roles.push("MAFIA");
  }

  // 3. Fill the rest with Civilians
  while (roles.length < playerCount) {
    roles.push("CIVILIAN");
  }

  // 4. Fisher-Yates Shuffle (The standard for unbiased shuffling)
  for (let i = roles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [roles[i], roles[j]] = [roles[j], roles[i]];
  }

  return roles;
}
