import { createRequire } from "node:module";
import { requireAdmin } from "../lib/admin-auth.js";
import { preserveCaseStudies, slimPortfolio } from "../lib/portfolio-payload.js";
import { getDocument, setDocument } from "../lib/firestore.js";

const require = createRequire(import.meta.url);
const localBackup = require("../src/data/portfolio-active.json");

function isPlaceholderPortfolio(data) {
  const email = String(data?.personalInfo?.email || "");
  const ids = (Array.isArray(data?.projects) ? data.projects : []).map((project) => project.id).join(",");
  return email.includes("example.com") || ids === "proj1,proj2,proj3";
}

function projectIds(data) {
  return (Array.isArray(data?.projects) ? data.projects : []).map((project) => project.id).filter(Boolean);
}

function pickSafePayload(firestoreData) {
  const live = firestoreData?.personalInfo && !isPlaceholderPortfolio(firestoreData) ? firestoreData : null;
  const backup = localBackup?.personalInfo && !isPlaceholderPortfolio(localBackup) ? localBackup : null;

  if (live && backup) {
    const liveIds = new Set(projectIds(live));
    const backupHasProjectsMissingFromLive = projectIds(backup).some((id) => !liveIds.has(id));
    if (backupHasProjectsMissingFromLive && projectIds(backup).length >= projectIds(live).length) {
      return backup;
    }
    return live;
  }

  return live || backup || firestoreData || localBackup || null;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  try {
    if (req.method === "GET") {
      const wantFull = req.query.full === "1" || req.query.full === "true";
      const respond = (payload) => res.status(200).json(wantFull ? payload : slimPortfolio(payload));
      if (localBackup?.personalInfo && !isPlaceholderPortfolio(localBackup)) {
        return respond(localBackup);
      }
      try {
        const data = await getDocument("portfolio/active");
        const payload = pickSafePayload(data);
        if (!payload) {
          return res.status(404).json({ error: "Portfolio data not found" });
        }
        return respond(payload);
      } catch (error) {
        console.error("[api/portfolio] Firestore GET failed:", error);
        return res.status(503).json({ error: "Portfolio unavailable" });
      }
    }

    if (req.method === "POST") {
      if (!requireAdmin(req, res)) return;
      const data = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      if (!data || typeof data !== "object") {
        return res.status(400).json({ error: "Invalid portfolio payload" });
      }
      if (isPlaceholderPortfolio(data)) {
        return res.status(400).json({ error: "Refusing to save placeholder portfolio data" });
      }
      const dataToSave = preserveCaseStudies(data, localBackup);
      await setDocument("portfolio/active", dataToSave);
      return res.status(200).json({ success: true, message: "Portfolio updated successfully" });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (error) {
    console.error("[api/portfolio]", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}
