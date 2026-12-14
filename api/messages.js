import { requireAdmin } from "../lib/admin-auth.js";
import { listDocuments, setDocument } from "../lib/firestore.js";
import {
  isFirestoreCoolingDown,
  isQuotaError,
  markFirestoreCooldown,
} from "../lib/firestore-guard.js";

function sortByTimestamp(messages) {
  return messages.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  try {
    if (req.method === "GET") {
      if (!requireAdmin(req, res)) return;
      if (isFirestoreCoolingDown()) {
        return res.status(503).json({ error: "Inbox temporarily unavailable" });
      }
      try {
        const messages = await listDocuments("messages");
        return res.status(200).json(sortByTimestamp(messages));
      } catch (error) {
        if (isQuotaError(error)) {
          markFirestoreCooldown();
          return res.status(503).json({ error: "Inbox temporarily unavailable" });
        }
        throw error;
      }
    }

    if (req.method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      const { senderName, senderEmail, subject, content } = body;

      if (!senderName || !senderEmail || !content) {
        return res.status(400).json({ error: "Please fill out all required fields" });
      }

      const id = "msg_" + Date.now().toString() + "_" + Math.random().toString(36).substr(2, 5);
      const newMessage = {
        id,
        senderName,
        senderEmail,
        subject: subject || "بدون موضوع",
        content,
        timestamp: new Date().toISOString(),
      };

      await setDocument(`messages/${id}`, newMessage);
      return res.status(200).json({ success: true, message: "Message sent successfully" });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (error) {
    console.error("[api/messages]", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}
