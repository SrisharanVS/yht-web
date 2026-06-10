// JWT authentication utilities
// Uses HS256 signing with a server-side secret

import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import type { JWTPayload } from "@/types";

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = "8h";

function getSecret(): string {
  if (!JWT_SECRET) {
    throw new Error("JWT_SECRET environment variable is not set");
  }
  return JWT_SECRET;
}

/**
 * Sign a JWT token for a user session
 */
export function signToken(payload: Omit<JWTPayload, "iat" | "exp">): string {
  return jwt.sign(payload, getSecret(), { expiresIn: JWT_EXPIRES_IN });
}

/**
 * Verify and decode a JWT token
 * Returns null if invalid or expired
 */
export function verifyToken(token: string): JWTPayload | null {
  try {
    const decoded = jwt.verify(token, getSecret()) as JWTPayload;
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Extract JWT from Authorization header or cookie string
 */
export function extractToken(
  authHeader?: string | null,
  cookieString?: string | null
): string | null {
  // Try Bearer token in Authorization header
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  // Try auth_token cookie
  if (cookieString) {
    const match = cookieString.match(/(?:^|;\s*)auth_token=([^;]+)/);
    if (match) return match[1];
  }

  return null;
}

/**
 * Hash a password using bcrypt
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

/**
 * Compare a plaintext password against a bcrypt hash
 */
export async function comparePassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
