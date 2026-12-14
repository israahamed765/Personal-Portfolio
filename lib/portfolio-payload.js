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
