import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import {
  clearLoginAttempts,
  consumeLoginAttempt,
  createSessionToken,
  isAdminAuthenticated,
  isAdminConfigured,
  passwordsMatch,
  requireAdmin,
  sessionCookieHeader,
} from "./lib/admin-auth.js";
import { deleteDocument, getDocument, listDocuments, setDocument } from "./lib/firestore.js";
import {
  isFirestoreCoolingDown,
  isQuotaError,
  markFirestoreCooldown,
} from "./lib/firestore-guard.js";
import { findProject, preserveCaseStudies, slimPortfolio } from "./lib/portfolio-payload.js";

function handleFirestoreError(error: unknown, operationType: string, path: string | null) {
  const errMsg = error instanceof Error ? error.message : String(error);
  console.error("Firestore Error logged for diagnostics:", JSON.stringify({
    error: errMsg,
    operationType,
    path,
  }));
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

  // Payload body parsers (large size for Base64 image transfers)
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // Database files structure
  const dataDir = path.join(process.cwd(), "src", "data");
  const activePath = path.join(dataDir, "portfolio-active.json");
  const defaultPath = path.join(dataDir, "portfolio-default.json");
  const messagesPath = path.join(dataDir, "messages-active.json");

  // Ensure directories exist
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const isPlaceholderPortfolio = (data: any) => {
    const email = String(data?.personalInfo?.email || "");
    const ids = (Array.isArray(data?.projects) ? data.projects : []).map((p: any) => p.id).join(",");
    return email.includes("example.com") || ids === "proj1,proj2,proj3";
  };

  let firestoreReadCooldownUntil = 0;

  // --- API Routes ---

  app.post("/api/auth/login", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!isAdminConfigured()) {
      return res.status(503).json({ error: "Admin is not configured" });
    }
    const attempt = consumeLoginAttempt(req);
    if (!attempt.allowed) {
      res.setHeader("Retry-After", "900");
      return res.status(429).json({ error: "Too many login attempts" });
    }
    if (!passwordsMatch(req.body?.password)) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const token = createSessionToken();
    if (!token) {
      return res.status(503).json({ error: "Admin is not configured" });
    }
    clearLoginAttempts(req);
    res.setHeader("Set-Cookie", sessionCookieHeader(token));
    return res.json({ success: true });
  });

  app.post("/api/auth/logout", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Set-Cookie", sessionCookieHeader("", { clear: true }));
    return res.json({ success: true });
  });

  app.get("/api/auth/session", (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    return res.json({ authenticated: isAdminAuthenticated(req) });
  });

  // 1. Get Portfolio Data (read-only: never write sample/local data back to Firestore)
  app.get("/api/portfolio", async (req, res) => {
    try {
      let localData: any = null;
      if (fs.existsSync(activePath)) {
        try {
          localData = JSON.parse(fs.readFileSync(activePath, "utf8"));
        } catch (e) {
          console.error("Error reading local active data:", e);
        }
      }

      const wantFull = req.query.full === "1" || req.query.full === "true";
      const respond = (payload: unknown) => res.json(wantFull ? payload : slimPortfolio(payload));

      if (localData && !isPlaceholderPortfolio(localData)) {
        return respond(localData);
      }

      const now = Date.now();
      if (now < firestoreReadCooldownUntil) {
        return res.status(503).json({ error: "Firestore quota cooldown; keeping client cache" });
      }

      try {
        const firestoreData: any = await getDocument("portfolio/active");
        if (firestoreData && firestoreData.personalInfo) {
          return respond(firestoreData);
        }
      } catch (dbErr) {
        const errMsg = dbErr instanceof Error ? dbErr.message : String(dbErr);
        handleFirestoreError(dbErr, "get", "portfolio/active");
        if (isQuotaError(errMsg) || /fetch failed|timeout|UND_ERR_CONNECT_TIMEOUT/i.test(errMsg)) {
          firestoreReadCooldownUntil = now + 2 * 60 * 60 * 1000;
          markFirestoreCooldown();
          console.warn("[Firebase] Pausing Firestore reads for 2 hours after quota or connect failure.");
        }
        console.warn("[Firebase] Firestore load failed, using local backup only:", dbErr);
      }

      if (localData && !isPlaceholderPortfolio(localData)) {
        return respond(localData);
      }
      return res.status(503).json({ error: "Portfolio unavailable; refusing to serve sample fallback" });
    } catch (error) {
      console.error("Error loading portfolio data:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/project/:id", async (req, res) => {
    try {
      let localData: any = null;
      if (fs.existsSync(activePath)) {
        try {
          localData = JSON.parse(fs.readFileSync(activePath, "utf8"));
        } catch (e) {
          console.error("Error reading local active data:", e);
        }
      }
      const localProject = findProject(localData, req.params.id);
      if (localProject) {
        return res.json(localProject);
      }
      return res.status(404).json({ error: "Project not found" });
    } catch (error) {
      console.error("Error loading project:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // 2. Save/Update Portfolio Data
  app.post("/api/portfolio", async (req, res) => {
    if (!requireAdmin(req, res)) return;
    try {
      const data = req.body;
      if (isPlaceholderPortfolio(data)) {
        return res.status(400).json({ error: "Refusing to save placeholder portfolio data" });
      }

      let existingLocal = null;
      if (fs.existsSync(activePath)) {
        try {
          existingLocal = JSON.parse(fs.readFileSync(activePath, "utf8"));
        } catch {
          existingLocal = null;
        }
      }
      const dataToSave = preserveCaseStudies(data, existingLocal);

      // 1. Always save locally as a backup
      fs.writeFileSync(activePath, JSON.stringify(dataToSave, null, 2), "utf8");

      try {
        await setDocument("portfolio/active", dataToSave);
        console.log("[Firebase] Successfully saved update to Firestore!");
      } catch (dbErr) {
        handleFirestoreError(dbErr, "write", "portfolio/active");
        console.error("[Firebase] Firestore save failed:", dbErr);
      }

      return res.json({ success: true, message: "Portfolio updated successfully" });
    } catch (error) {
      console.error("Error saving portfolio data:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // 3. Get Contact Messages
  app.get("/api/messages", async (req, res) => {
    if (!requireAdmin(req, res)) return;
    try {
      const readLocalMessages = () => {
        if (!fs.existsSync(messagesPath)) return null;
        try {
          const parsed = JSON.parse(fs.readFileSync(messagesPath, "utf8"));
          return Array.isArray(parsed) ? parsed : null;
        } catch {
          return null;
        }
      };

      if (isFirestoreCoolingDown()) {
        const localMessages = readLocalMessages();
        if (localMessages) return res.json(localMessages);
        return res.status(503).json({ error: "Inbox temporarily unavailable" });
      }

      try {
        const messages = await listDocuments("messages");
        messages.sort(
          (a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
        );
        return res.json(messages);
      } catch (dbErr) {
        handleFirestoreError(dbErr, "list", "messages");
        if (isQuotaError(dbErr)) markFirestoreCooldown();
        console.warn("[Firebase] Firestore messages fetch failed, falling back:", dbErr);
      }

      const localMessages = readLocalMessages();
      if (localMessages) return res.json(localMessages);
      return res.status(503).json({ error: "Inbox temporarily unavailable" });
    } catch (error) {
      console.error("Error loading messages:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // 4. Save/Post Contact Message
  app.post("/api/messages", async (req, res) => {
    try {
      const { senderName, senderEmail, subject, content } = req.body;
      if (!senderName || !senderEmail || !content) {
        return res.status(400).json({ error: "Please fill out all required fields" });
      }

      const mId = "msg_" + Date.now().toString() + "_" + Math.random().toString(36).substr(2, 5);
      const newMessage = {
        id: mId,
        senderName,
        senderEmail,
        subject: subject || "بدون موضوع",
        content,
        timestamp: new Date().toISOString()
      };

      try {
        await setDocument("messages/" + mId, newMessage);
      } catch (dbErr) {
        handleFirestoreError(dbErr, "write", "messages/" + mId);
        console.error("[Firebase] Firestore message save failed:", dbErr);
      }

      // 2. Submit to local sync list
      let messages: any[] = [];
      if (fs.existsSync(messagesPath)) {
        try {
          const raw = fs.readFileSync(messagesPath, "utf8");
          messages = JSON.parse(raw);
        } catch (e) {
          messages = [];
        }
      }
      messages.unshift(newMessage);
      fs.writeFileSync(messagesPath, JSON.stringify(messages, null, 2), "utf8");

      return res.json({ success: true, message: "Message sent successfully" });
    } catch (error) {
      console.error("Error adding message:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // 5. Delete Contact Message
  app.delete("/api/messages/:id", async (req, res) => {
    if (!requireAdmin(req, res)) return;
    try {
      const { id } = req.params;

      try {
        await deleteDocument("messages/" + id);
      } catch (dbErr) {
        handleFirestoreError(dbErr, "delete", "messages/" + id);
        console.error("[Firebase] Firestore message delete failed:", dbErr);
      }

      // 2. Terminate from local backup
      if (fs.existsSync(messagesPath)) {
        const data = fs.readFileSync(messagesPath, "utf8");
        let messages = JSON.parse(data);
        messages = messages.filter((msg: any) => msg.id !== id);
        fs.writeFileSync(messagesPath, JSON.stringify(messages, null, 2), "utf8");
      }

      return res.json({ success: true, message: "Message deleted successfully" });
    } catch (error) {
      console.error("Error deleting message:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  // --- Vite & Production Client Static Serving ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Server] Portfolio running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
