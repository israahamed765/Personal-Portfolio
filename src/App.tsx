import { useState, useEffect } from "react";
import defaultPortfolio from "./data/portfolio-default.json";
import { PortfolioData } from "./types";

// Static eager imports for rock-solid production compatibility and zero chunk load latency
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import About from "./components/About";
import Skills from "./components/Skills";
import Projects from "./components/Projects";
import ProjectDetails from "./components/ProjectDetails";
import Contact from "./components/Contact";
import AdminPanel from "./components/AdminPanel";
import { applyDocumentSeo } from "./lib/seo";
import { preserveCaseStudies } from "../lib/portfolio-payload.js";

function isPlaceholderPortfolio(data: PortfolioData | null | undefined) {
  if (!data?.personalInfo) return true;
  const email = String(data.personalInfo.email || "");
  const ids = (data.projects || []).map((project) => project.id).join(",");
  return email.includes("example.com") || ids === "proj1,proj2,proj3";
}

function hasInlineMedia(data: PortfolioData) {
  const blob = JSON.stringify(data);
  return blob.includes("data:image") || blob.includes("data:application");
}

function readCachedPortfolio(): PortfolioData | null {
  try {
    const raw = localStorage.getItem("portfolio_local_data");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PortfolioData;
    if (isPlaceholderPortfolio(parsed) || hasInlineMedia(parsed)) {
      localStorage.removeItem("portfolio_local_data");
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function projectHasCaseStudy(project: PortfolioData["projects"][number] | undefined) {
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

export default function App() {
  const [portfolioData, setPortfolioData] = useState<PortfolioData>(
    () => readCachedPortfolio() || (defaultPortfolio as PortfolioData)
  );
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [loading, setLoading] = useState(() => !readCachedPortfolio());

  const [lang, setLang] = useState<"ar" | "en">(encodeURI(localStorage.getItem("portfolio_lang") || "ar") as "ar" | "en");
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

  // Sync language attribute to document roots
  useEffect(() => {
    localStorage.setItem("portfolio_lang", lang);
    const root = window.document.documentElement;
    root.setAttribute("lang", lang);
    root.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");
  }, [lang]);

  // Sync light mode to document roots
  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove("dark");
  }, []);

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash;
      if (hash === "#admin") {
        setIsAdminOpen(true);
        setActiveProjectId(null);
        return;
      }
      const match = hash.match(/^#project\/(.+)$/);
      setActiveProjectId(match ? decodeURIComponent(match[1]) : null);
      if (hash !== "#admin") setIsAdminOpen(false);
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  useEffect(() => {
    if (isPlaceholderPortfolio(portfolioData)) return;
    applyDocumentSeo({
      lang,
      personalInfo: portfolioData.personalInfo,
      project: portfolioData.projects.find((project) => project.id === activeProjectId) || null,
    });
  }, [lang, portfolioData, activeProjectId]);

  // Initialize and load active data
  useEffect(() => {
    fetch("/api/auth/session", { cache: "no-store", credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : { authenticated: false }))
      .then((data) => setIsAdminLoggedIn(Boolean(data?.authenticated)))
      .catch(() => setIsAdminLoggedIn(false));

    const cached = readCachedPortfolio();
    if (cached) {
      setPortfolioData(cached);
      setLoading(false);
    }

    fetchLatestPortfolio();
  }, []);

  useEffect(() => {
    if (!activeProjectId) return;
    const current = portfolioData.projects.find((project) => project.id === activeProjectId);
    if (projectHasCaseStudy(current)) return;
    const controller = new AbortController();
    fetch(`/api/project/${encodeURIComponent(activeProjectId)}`, {
      cache: "no-store",
      credentials: "same-origin",
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((project) => {
        if (!project?.id) return;
        setPortfolioData((prev) => ({
          ...prev,
          projects: prev.projects.map((item) => (item.id === project.id ? { ...item, ...project } : item)),
        }));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [activeProjectId, portfolioData.projects]);

  useEffect(() => {
    if (!isAdminOpen) return;
    const needsFull = portfolioData.projects.some((project) => !projectHasCaseStudy(project));
    if (!needsFull) return;
    fetch("/api/portfolio?full=1", { cache: "no-store", credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((full) => {
        if (full?.personalInfo && !isPlaceholderPortfolio(full)) {
          setPortfolioData(full);
        }
      })
      .catch(() => {});
  }, [isAdminOpen, portfolioData.projects]);

  // Do not poll Firestore on an interval — it burns the free daily read quota
  // and can replace a good local cache with empty/default data.

  const fetchLatestPortfolio = async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch("/api/portfolio", {
        cache: "no-store",
        credentials: "same-origin",
        signal: controller.signal,
      });
      const contentType = response.headers.get("content-type") || "";
      if (response.ok && contentType.includes("application/json")) {
        const latestData = await response.json();
        if (latestData && latestData.personalInfo) {
          const cachedRaw = localStorage.getItem("portfolio_local_data");
          let cached: PortfolioData | null = null;
          try {
            cached = cachedRaw ? JSON.parse(cachedRaw) : null;
          } catch {
            cached = null;
          }
          const incomingIsSample = isPlaceholderPortfolio(latestData);
          const cachedIsReal = cached && !isPlaceholderPortfolio(cached);
          if (incomingIsSample && cachedIsReal) {
            setPortfolioData(cached);
          } else {
            const merged = cachedIsReal
              ? (preserveCaseStudies(latestData, cached) as PortfolioData)
              : latestData;
            setPortfolioData(merged);
            if (!hasInlineMedia(merged)) {
              localStorage.setItem("portfolio_local_data", JSON.stringify(merged));
            }
          }
        }
      }
    } catch (error) {
      console.warn("[Client] Live server offline/rebooting; using local storage/default cache.", error);
    } finally {
      window.clearTimeout(timer);
      setLoading(false);
    }
  };

  // Save updated portfolio data to backend
  const handleSavePortfolio = async (updatedData: PortfolioData): Promise<boolean> => {
    try {
      const dataToSave = preserveCaseStudies(updatedData, portfolioData) as PortfolioData;
      // Immediately write to local state and local storage cache for instant UI feedback
      setPortfolioData(dataToSave);
      if (!hasInlineMedia(dataToSave)) {
        localStorage.setItem("portfolio_local_data", JSON.stringify(dataToSave));
      }

      // Push to the server
      const response = await fetch("/api/portfolio", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify(dataToSave),
      });

      if (response.status === 401) {
        setIsAdminLoggedIn(false);
        return false;
      }

      if (response.ok) {
        return true;
      }
      return false;
    } catch (e) {
      console.error("Failed to commit settings to backend database:", e);
      return false;
    }
  };

  const handleLogout = () => {
    setIsAdminLoggedIn(false);
    void fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
  };

  useEffect(() => {
    if (activeProjectId) return;
    if (window.location.hash === "#projects") {
      requestAnimationFrame(() => {
        document.getElementById("projects")?.scrollIntoView({ behavior: "smooth" });
      });
    }
  }, [activeProjectId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-center">
        <span className="w-10 h-10 border-4 border-slate-800 border-t-orange-500 rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold text-slate-450 font-sans tracking-wide">جاري تحميل معرض الأعمال...</p>
      </div>
    );
  }

  const { personalInfo, skills, projects } = portfolioData;
  const accentColor = personalInfo.accentColor || "#f97316";
  const activeProject = projects.find((project) => project.id === activeProjectId) || null;

  const openProject = (projectId: string) => {
    window.location.hash = `project/${encodeURIComponent(projectId)}`;
  };

  const closeProject = () => {
    window.location.hash = "projects";
  };

  return (
    <div
      dir={lang === "ar" ? "rtl" : "ltr"}
      className="relative min-h-screen overflow-x-hidden text-start select-none select-text selection:bg-orange-500/25 selection:text-orange-900 bg-[#f7f4ee] text-stone-800 transition-colors duration-300"
    >
      <a
        href="#main-content"
        className="skip-link"
      >
        {lang === "ar" ? "تخطي إلى المحتوى" : "Skip to content"}
      </a>
      
      {/* Background Grid Pattern */}
      <div className="fixed inset-0 bg-[linear-gradient(to_right,#1e293b08_1px,transparent_1px),linear-gradient(to_bottom,#1e293b08_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none -z-20" />

      {/* Navigation Header */}
      <Navbar
        accentColor={accentColor}
        lang={lang}
        setLang={setLang}
        avatarUrl={personalInfo.avatarUrl}
      />

      <main id="main-content" tabIndex={-1}>
      {activeProject ? (
        <ProjectDetails
          project={activeProject}
          accentColor={accentColor}
          lang={lang}
          onBack={closeProject}
        />
      ) : (
        <>
          <Hero personalInfo={personalInfo} accentColor={accentColor} lang={lang} />
          <About personalInfo={personalInfo} accentColor={accentColor} lang={lang} projectCount={projects.length} />
          <Skills skills={skills} accentColor={accentColor} lang={lang} />
          <Projects projects={projects} accentColor={accentColor} lang={lang} onOpenProject={openProject} />
          <Contact personalInfo={personalInfo} accentColor={accentColor} lang={lang} />
          <footer className="py-8 bg-[#efeae0] border-t border-stone-200 text-center text-xs text-stone-500 font-semibold">
            <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <p dir={lang === "ar" ? "rtl" : "ltr"} className="font-sans">
                {lang === "ar"
                  ? `طُوِّر بكل شغف بواسطة إسراء حمد © ${new Date().getFullYear()}`
                  : `Developed with absolute passion by Israa Hamad © ${new Date().getFullYear()}`}
              </p>
              <div className="flex gap-4">
                <a href="#hero" className="hover:text-stone-900 transition-colors" aria-label={lang === "ar" ? "الانتقال إلى الرئيسية" : "Go to home"}>
                  {lang === "ar" ? "الرئيسية" : "Home"}
                </a>
                <a href="#about" className="hover:text-stone-900 transition-colors" aria-label={lang === "ar" ? "الانتقال إلى نبذة عني" : "Go to about"}>
                  {lang === "ar" ? "عني" : "About"}
                </a>
                <a href="#projects" className="hover:text-stone-900 transition-colors" aria-label={lang === "ar" ? "الانتقال إلى المشاريع" : "Go to projects"}>
                  {lang === "ar" ? "المشاريع" : "Projects"}
                </a>
              </div>
            </div>
          </footer>
        </>
      )}
      </main>

      {/* Password-Protected Administration Sidebar Modal */}
      {isAdminOpen && (
        <AdminPanel
          portfolioData={portfolioData}
          onSave={handleSavePortfolio}
          onClose={() => {
            setIsAdminOpen(false);
            if (window.location.hash === "#admin") {
              window.location.hash = "hero";
            }
          }}
          onLogout={handleLogout}
          isAdminLoggedIn={isAdminLoggedIn}
          setIsAdminLoggedIn={setIsAdminLoggedIn}
        />
      )}

    </div>
  );
}
