// Shared-password session. The cookie is HMAC-SHA256 over an expiry and a
// fingerprint of the current password. Changing PORTAL_PASSWORD or
// SESSION_SECRET makes old cookies fail. No database and no per-user account.

export const COOKIE_NAME = "opendesignportal_session";
export const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
export const SESSION_MAX_AGE = 30 * 24 * 60 * 60;

const encoder = new TextEncoder();

function bytesToHex(bytes) {
  let hex = "";
  for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
  return hex;
}

function hexToBytes(hex) {
  if (typeof hex !== "string" || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

function equalBytes(left, right) {
  if (!left || !right || left.length !== right.length) return false;
  try {
    if (typeof crypto.subtle?.timingSafeEqual === "function") {
      const result = crypto.subtle.timingSafeEqual(left, right);
      if (typeof result === "boolean") return result;
    }
  } catch {
    // Some runtimes throw on a length or type mismatch. The XOR below is fixed-length.
  }
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left[i] ^ right[i];
  return diff === 0;
}

function equalHex(left, right) {
  return equalBytes(hexToBytes(left), hexToBytes(right));
}

async function hmac(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return bytesToHex(new Uint8Array(signature));
}

export function configured(env) {
  return typeof env?.PORTAL_PASSWORD === "string" && env.PORTAL_PASSWORD.length > 0
    && typeof env?.SESSION_SECRET === "string" && env.SESSION_SECRET.length > 0;
}

export async function passwordTag(env) {
  return hmac(env.SESSION_SECRET, "pw:" + env.PORTAL_PASSWORD);
}

export async function passwordsMatch(env, password) {
  const provided = await hmac(env.SESSION_SECRET, "pw:" + String(password ?? ""));
  const expected = await passwordTag(env);
  return equalHex(provided, expected);
}

export async function createSession(env, now = Date.now()) {
  const exp = now + SESSION_MS;
  const tag = await passwordTag(env);
  const sig = await hmac(env.SESSION_SECRET, "session:" + exp + "." + tag);
  return exp + "." + tag + "." + sig;
}

const SHARE_MS = 24 * 60 * 60 * 1000;

export async function createShareToken(secret, screenUrl, now = Date.now()) {
  const expiresAt = now + SHARE_MS;
  const signature = await hmac(secret, `screen-share:v1\n${screenUrl}\n${expiresAt}`);
  return { token: expiresAt + "." + signature, expiresAt };
}

export async function verifyShareToken(secret, screenUrl, token, now = Date.now()) {
  const match = typeof token === "string" && /^(\d{1,16})\.([a-f0-9]{64})$/.exec(token);
  if (!secret || !match) return false;
  const expiresAt = Number(match[1]);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now || expiresAt > now + SHARE_MS) return false;
  const signature = await hmac(secret, `screen-share:v1\n${screenUrl}\n${expiresAt}`);
  return equalHex(signature, match[2]);
}

export async function verifySession(env, token, now = Date.now()) {
  if (!configured(env) || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [expText, tag, sig] = parts;
  if (!/^\d+$/.test(expText) || !/^[0-9a-f]{64}$/i.test(tag) || !/^[0-9a-f]{64}$/i.test(sig)) return false;
  const expected = await hmac(env.SESSION_SECRET, "session:" + expText + "." + tag);
  if (!equalHex(expected, sig)) return false;
  const exp = Number(expText);
  if (!Number.isSafeInteger(exp) || exp <= now) return false;
  const current = await passwordTag(env);
  return equalHex(current, tag);
}

export function sessionCookie(token) {
  return `${COOKIE_NAME}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE}`;
}

export function clearCookie() {
  return `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

export function readCookie(header, name) {
  if (typeof header !== "string" || !header) return "";
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return "";
}

// Only a same-origin path may be used after login. Reject protocol-relative and absolute URLs.
export function safeNext(value) {
  if (typeof value !== "string") return "/";
  const next = value.trim();
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\") || next.includes("\0")) return "/";
  if (/[\r\n]/.test(next) || next.includes("://") || /%2f%2f|%5c/i.test(next)) return "/";
  return next;
}
