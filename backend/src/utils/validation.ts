// src/utils/validation.ts

/**
 * Validation utilities for input sanitization and validation
 */

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export const USERNAME_MIN_LENGTH = 2;
export const USERNAME_MAX_LENGTH = 20;
export const MESSAGE_MAX_LENGTH = 500;
export const ROOM_ID_LENGTH = 6;

/**
 * Validate username
 */
export function validateUsername(username: string): {
  valid: boolean;
  error?: string;
} {
  if (!username || typeof username !== "string") {
    return { valid: false, error: "Username is required" };
  }

  const trimmed = username.trim();

  if (trimmed.length < USERNAME_MIN_LENGTH) {
    return {
      valid: false,
      error: `Username must be at least ${USERNAME_MIN_LENGTH} characters`,
    };
  }

  if (trimmed.length > USERNAME_MAX_LENGTH) {
    return {
      valid: false,
      error: `Username must be at most ${USERNAME_MAX_LENGTH} characters`,
    };
  }

  // Only allow alphanumeric, spaces, and basic punctuation
  const validPattern = /^[a-zA-Z0-9\s._-]+$/;
  if (!validPattern.test(trimmed)) {
    return { valid: false, error: "Username contains invalid characters" };
  }

  // Check for profanity (basic list - you should use a library for production)
  const profanityList = ["fuck", "shit", "damn", "bitch", "ass"]; // Expand this
  const lowerUsername = trimmed.toLowerCase();
  for (const word of profanityList) {
    if (lowerUsername.includes(word)) {
      return {
        valid: false,
        error: "Username contains inappropriate language",
      };
    }
  }

  return { valid: true };
}

/**
 * Validate chat message
 */
export function validateChatMessage(message: string): {
  valid: boolean;
  error?: string;
} {
  if (!message || typeof message !== "string") {
    return { valid: false, error: "Message is required" };
  }

  const trimmed = message.trim();

  if (trimmed.length === 0) {
    return { valid: false, error: "Message cannot be empty" };
  }

  if (trimmed.length > MESSAGE_MAX_LENGTH) {
    return {
      valid: false,
      error: `Message is too long (max ${MESSAGE_MAX_LENGTH} characters)`,
    };
  }

  // Check for spam (repeated characters)
  const spamPattern = /(.)\1{10,}/; // 10+ repeated characters
  if (spamPattern.test(trimmed)) {
    return { valid: false, error: "Message contains spam" };
  }

  return { valid: true };
}

/**
 * Validate room ID format
 */
export function validateRoomId(roomId: string): {
  valid: boolean;
  error?: string;
} {
  if (!roomId || typeof roomId !== "string") {
    return { valid: false, error: "Room ID is required" };
  }

  const upper = roomId.toUpperCase();

  if (upper.length !== ROOM_ID_LENGTH) {
    return {
      valid: false,
      error: `Room ID must be ${ROOM_ID_LENGTH} characters`,
    };
  }

  const validPattern = /^[A-Z0-9]+$/;
  if (!validPattern.test(upper)) {
    return { valid: false, error: "Room ID contains invalid characters" };
  }

  return { valid: true };
}

/**
 * Validate room config
 */
export function validateRoomConfig(config: any): {
  valid: boolean;
  error?: string;
} {
  if (!config || typeof config !== "object") {
    return { valid: false, error: "Config is required" };
  }

  // Max players
  if (!config.maxPlayers || typeof config.maxPlayers !== "number") {
    return { valid: false, error: "maxPlayers is required" };
  }
  if (config.maxPlayers < 5 || config.maxPlayers > 20) {
    return { valid: false, error: "maxPlayers must be between 5 and 20" };
  }

  // Include maniac
  if (typeof config.includeManiac !== "boolean") {
    return { valid: false, error: "includeManiac must be a boolean" };
  }

  // Round duration
  if (config.roundDuration && typeof config.roundDuration !== "number") {
    return { valid: false, error: "roundDuration must be a number" };
  }
  if (
    config.roundDuration &&
    (config.roundDuration < 30 || config.roundDuration > 300)
  ) {
    return {
      valid: false,
      error: "roundDuration must be between 30 and 300 seconds",
    };
  }

  return { valid: true };
}

/**
 * Sanitize string (remove potentially dangerous characters)
 */
export function sanitizeString(input: string): string {
  return input
    .trim()
    .replace(/[<>]/g, "") // Remove angle brackets (XSS prevention)
    .substring(0, 1000); // Hard limit
}

/**
 * Rate limiting helper
 */
export class RateLimiter {
  private requests: Map<string, number[]> = new Map();
  private maxRequests: number;
  private windowMs: number;

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  isAllowed(identifier: string): boolean {
    const now = Date.now();
    const userRequests = this.requests.get(identifier) || [];

    // Filter out old requests
    const recentRequests = userRequests.filter(
      (time) => now - time < this.windowMs
    );

    if (recentRequests.length >= this.maxRequests) {
      this.requests.set(identifier, recentRequests);
      return false;
    }

    recentRequests.push(now);
    this.requests.set(identifier, recentRequests);
    return true;
  }

  cleanup(): void {
    const now = Date.now();
    this.requests.forEach((times, identifier) => {
      const recent = times.filter((time) => now - time < this.windowMs);
      if (recent.length === 0) {
        this.requests.delete(identifier);
      } else {
        this.requests.set(identifier, recent);
      }
    });
  }
}
