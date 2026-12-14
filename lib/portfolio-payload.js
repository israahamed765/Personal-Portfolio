const CASE_STUDY_KEYS = [
  "problem",
  "problem_ar",
  "problem_en",
  "solution",
  "solution_ar",
  "solution_en",
  "impact",
  "impact_ar",
  "impact_en",
  "role",
  "role_ar",
  "role_en",
  "videoUrl",
  "demoAccess_ar",
  "demoAccess_en",
];

const CARD_KEYS = [
  "id",
  "title",
  "title_ar",
  "title_en",
  "description",
  "description_ar",
  "description_en",
  "imageUrl",
  "demoUrl",
  "githubUrl",
  "techTags",
  "institutionUrl",
];

export function slimPortfolio(data) {
  if (!data || typeof data !== "object") return data;
  return {
    personalInfo: data.personalInfo,
    skills: data.skills,
    projects: (Array.isArray(data.projects) ? data.projects : []).map((project) => {
      const card = {};
      for (const key of CARD_KEYS) {
        if (project?.[key] !== undefined) card[key] = project[key];
      }
      return card;
    }),
  };
}

export function findProject(data, id) {
  if (!data || !id) return null;
  return (Array.isArray(data.projects) ? data.projects : []).find((project) => project.id === id) || null;
}

function isBlank(value) {
  return value == null || (typeof value === "string" && !String(value).trim());
}

export function preserveCaseStudies(incoming, existing) {
  if (!incoming || typeof incoming !== "object") return incoming;
  const existingById = new Map(
    (Array.isArray(existing?.projects) ? existing.projects : []).map((project) => [project.id, project])
  );
  return {
    ...incoming,
    projects: (Array.isArray(incoming.projects) ? incoming.projects : []).map((project) => {
      const previous = existingById.get(project?.id);
      if (!previous) return project;
      const merged = { ...project };
      for (const key of CASE_STUDY_KEYS) {
        if (isBlank(merged[key]) && !isBlank(previous[key])) {
          merged[key] = previous[key];
        }
      }
      return merged;
    }),
  };
}

export function projectHasCaseStudy(project) {
  if (!project) return false;
  return Boolean(
    project.problem ||
      project.problem_ar ||
      project.problem_en ||
      project.solution ||
      project.solution_ar ||
      project.solution_en ||
      project.impact ||
      project.impact_ar ||
      project.impact_en
  );
}
