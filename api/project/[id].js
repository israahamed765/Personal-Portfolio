import { createRequire } from "node:module";
import { findProject } from "../../lib/portfolio-payload.js";
import { getDocument } from "../../lib/firestore.js";

const require = createRequire(import.meta.url);
const localBackup = require("../../src/data/portfolio-active.json");

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const id = Array.isArray(req.query.id) ? req.query.id[0] : req.query.id;
  if (!id) {
    return res.status(400).json({ error: "Project id is required" });
  }

  const localProject = findProject(localBackup, id);
  if (localProject) {
    return res.status(200).json(localProject);
  }

  try {
    const data = await getDocument("portfolio/active");
    const project = findProject(data, id);
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }
    return res.status(200).json(project);
  } catch (error) {
    console.error("[api/project/:id]", error);
    return res.status(503).json({ error: "Project unavailable" });
  }
}
