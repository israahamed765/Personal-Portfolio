import crypto from "node:crypto";

const COOKIE_NAME = "portfolio_admin";
const MAX_AGE_SEC = 60 * 60 * 12;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;
const loginAttempts = new Map();

function adminPassword() {
  return String(process.env.ADMIN_PASSWORD || "").trim();
}

function sessionSecret() {
  return String(process.env.ADMIN_SESSION_SECRET || "").trim();
}

export function isAdminConfigured() {
  return Boolean(adminPassword() && sessionSecret());
}

function clientKey(req) {
  const forwarded = req?.headers?.["x-forwarded-for"];
  const ip = typeof forwarded === "string" && forwarded.trim()
    ? forwarded.split(",")[0].trim()
    : req?.socket?.remoteAddress || req?.connection?.remoteAddress || "unknown";
  return ip;
}

export function consumeLoginAttempt(req) {
  const key = clientKey(req);
  const now = Date.now();
  const current = loginAttempts.get(key);
  if (!current || now > current.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return { allowed: true, remaining: LOGIN_MAX_ATTEMPTS - 1 };
  }
  if (current.count >= LOGIN_MAX_ATTEMPTS) {
    return { allowed: false, remaining: 0 };
  }
  current.count += 1;
  loginAttempts.set(key, current);
  return { allowed: true, remaining: LOGIN_MAX_ATTEMPTS - current.count };
}

export function clearLoginAttempts(req) {
  loginAttempts.delete(clientKey(req));
}

function parseCookies(req) {
  const header = req?.headers?.cookie;
  if (!header || typeof header !== "string") return {};
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

function timingSafeEqualString(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  const len = Math.max(a.length, b.length, 1);
  const pa = Buffer.alloc(len);
  const pb = Buffer.alloc(len);
  a.copy(pa);
  b.copy(pb);
  return crypto.timingSafeEqual(pa, pb) && a.length === b.length;
}

export function passwordsMatch(provided) {
  if (!isAdminConfigured() || provided == null) return false;
  return timingSafeEqualString(String(provided), adminPassword());
}

export function createSessionToken() {
  const secret = sessionSecret();
  if (!secret) return "";
  const exp = Date.now() + MAX_AGE_SEC * 1000;
  const payload = Buffer.from(JSON.stringify({ v: 1, exp }), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== "string") return false;
  const secret = sessionSecret();
  if (!secret) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expected = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  if (!timingSafeEqualString(sig, expected)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return Number(data?.exp) > Date.now();
  } catch {
    return false;
  }
}

export function isAdminAuthenticated(req) {
  const token = parseCookies(req)[COOKIE_NAME];
  return verifySessionToken(token);
}

export function requireAdmin(req, res) {
  if (isAdminAuthenticated(req)) return true;
  if (typeof res.status === "function" && typeof res.json === "function") {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  res.statusCode = 401;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify({ error: "Unauthorized" }));
  return false;
}

export function sessionCookieHeader(token, { clear = false } = {}) {
  const secure = process.env.VERCEL === "1" || process.env.NODE_ENV === "production";
  const parts = [
    `${COOKIE_NAME}=${clear ? "" : encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    clear ? "Max-Age=0" : `Max-Age=${MAX_AGE_SEC}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}
