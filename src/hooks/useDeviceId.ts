"use client";
// useDeviceId — generates and persists a unique device fingerprint in localStorage
// Used for anti-abuse tracking and order attribution

import { useEffect, useState } from "react";

function generateDeviceId(): string {
  // Combine multiple browser signals for a lightweight fingerprint
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.textBaseline = "top";
    ctx.font = "14px Arial";
    ctx.fillText("yht-fingerprint", 2, 2);
  }
  const canvasData = canvas.toDataURL();

  const fingerprint = [
    navigator.userAgent,
    navigator.language,
    screen.width,
    screen.height,
    screen.colorDepth,
    new Date().getTimezoneOffset(),
    canvasData.slice(-50), // Canvas fingerprint tail
  ].join("|");

  // Hash to a compact ID
  let hash = 0;
  for (let i = 0; i < fingerprint.length; i++) {
    const char = fingerprint.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32-bit integer
  }

  // Add a random suffix to differentiate same-device multiple users
  const random = Math.random().toString(36).slice(2, 8);
  return `${Math.abs(hash).toString(36)}-${random}`;
}

const DEVICE_ID_KEY = "yht-device-id";

export function useDeviceId(): string {
  const [deviceId, setDeviceId] = useState<string>("");

  useEffect(() => {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = generateDeviceId();
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    setDeviceId(id);
  }, []);

  return deviceId;
}

/**
 * Get device ID synchronously (for API calls outside of React)
 */
export function getDeviceId(): string {
  if (typeof window === "undefined") return "server";

  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = generateDeviceId();
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}
