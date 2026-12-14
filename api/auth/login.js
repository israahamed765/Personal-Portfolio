import {
  clearLoginAttempts,
  consumeLoginAttempt,
  createSessionToken,
  isAdminConfigured,
  passwordsMatch,
  sessionCookieHeader,
} from "../../lib/admin-auth.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!isAdminConfigured()) {
    return res.status(503).json({ error: "Admin is not configured" });
  }

  const attempt = consumeLoginAttempt(req);
  if (!attempt.allowed) {
    res.setHeader("Retry-After", "900");
    return res.status(429).json({ error: "Too many login attempts" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body || "{}");
    } catch {
      return res.status(400).json({ error: "Invalid JSON" });
    }
  }
  const password = body?.password;
  if (!passwordsMatch(password)) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const token = createSessionToken();
  if (!token) {
    return res.status(503).json({ error: "Admin is not configured" });
  }

  clearLoginAttempts(req);
  res.setHeader("Set-Cookie", sessionCookieHeader(token));
  return res.status(200).json({ success: true });
}
