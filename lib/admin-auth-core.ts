// Edge-runtime safe primitives. No Node APIs, no next/headers imports.
// Used by middleware (edge) AND server-side route handlers.

function bytesToBase64Url(bytes: Uint8Array): string {
  let str = "";
  for (let i = 0; i < bytes.length; i += 1) str += String.fromCharCode(bytes[i]);
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const normalized = (s + pad).replace(/-/g, "+").replace(/_/g, "/");
  const str = atob(normalized);
  const bytes = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i += 1) bytes[i] = str.charCodeAt(i);
  return bytes;
}

async function hmacSha256(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return new Uint8Array(sig);
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i += 1) r |= a[i] ^ b[i];
  return r === 0;
}

function constantTimeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i += 1) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export async function mintAdminSession(): Promise<string | null> {
  const secret = process.env.ADMIN_SESSION_TOKEN;
  if (!secret || secret.length < 24) return null;
  const nonce = crypto.getRandomValues(new Uint8Array(18));
  const expiry = String(Date.now() + SESSION_TTL_MS);
  const nonceB = bytesToBase64Url(nonce);
  const data = `${nonceB}.${expiry}`;
  const sig = await hmacSha256(secret, data);
  return `${data}.${bytesToBase64Url(sig)}`;
}

export async function verifyAdminSession(value?: string | null): Promise<boolean> {
  const secret = process.env.ADMIN_SESSION_TOKEN;
  if (!secret || secret.length < 24 || !value) return false;
  const parts = value.split(".");
  if (parts.length !== 3) return false;
  const [nonceB, expiryStr, sigB] = parts;
  const expiry = Number(expiryStr);
  if (!Number.isFinite(expiry) || expiry < Date.now()) return false;
  const data = `${nonceB}.${expiryStr}`;
  const expectedSig = await hmacSha256(secret, data);
  let providedSig: Uint8Array;
  try {
    providedSig = base64UrlToBytes(sigB);
  } catch {
    return false;
  }
  return constantTimeEqual(expectedSig, providedSig);
}

export function isAdminPasswordValid(password: string): boolean {
  const expected = process.env.ADMIN_LOGIN_PASSWORD;
  if (!expected) return false;
  return constantTimeEqualStr(password, expected);
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
