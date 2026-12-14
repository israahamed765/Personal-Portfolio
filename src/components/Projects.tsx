import React from "react";
import { FolderGit2, Sparkles, Eye } from "lucide-react";
import { Project } from "../types";
import OptimizedImage from "./OptimizedImage";

interface ProjectsProps {
  projects: Project[];
  accentColor: string;
  lang: "ar" | "en";
  onOpenProject: (projectId: string) => void;
}

function pick(lang: "ar" | "en", ar?: string, en?: string, fallback = "") {
  const value = lang === "ar" ? ar || en || fallback : en || ar || fallback;
  return (value || "").trim();
}

export default function Projects({ projects, accentColor, lang, onOpenProject }: ProjectsProps) {
  const t = {
    badge: lang === "ar" ? "معرض أعمالي" : "Project Showcase",
    heading: lang === "ar" ? "آخر المشاريع المنجزة" : "Latest Finished Projects",
    desc: lang === "ar" ? "مجموعة مختارة من البرمجيات والحلول الرقمية التي قمت بتطويرها مؤخراً." : "A hand-curated database of software products and web applications developed recently.",
    sourceActive: lang === "ar" ? "رمز المصدر قيد التشغيل" : "Source Code Active",
    completed: lang === "ar" ? "مكتمل" : "Ready",
    details: lang === "ar" ? "عرض التفاصيل" : "View details",
    noProjectsHeading: lang === "ar" ? "لم يتم تسجيل مشاريع برمجية في المعرض بعد." : "No registered software projects found.",
    noProjectsDesc: lang === "ar" ? "يمكنك البدء بإضافة باقة مشاريعك من لوحة إشراف المسؤول." : "Log in to your administration dashboard to publish project layouts, cover photos or direct links."
  };

  return (
    <section
      id="projects"
      dir={lang === "ar" ? "rtl" : "ltr"}
      className="relative border-t border-stone-200 bg-[#f7f4ee] py-12 sm:py-16"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-5">
        <div className="mx-auto mb-8 max-w-2xl text-center sm:mb-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-stone-600">
            <FolderGit2 className="h-3.5 w-3.5" style={{ color: accentColor }} />
            {t.badge}
          </span>
          <h2 className="font-display mt-3 text-2xl font-medium text-stone-900 sm:text-3xl">{t.heading}</h2>
          <p className="mt-2 text-xs leading-6 text-stone-500 sm:text-sm">{t.desc}</p>
          <div className="mx-auto mt-4 h-px w-16" style={{ backgroundColor: accentColor }} />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {projects.length > 0 ? (
            projects.map((project, index) => {
              const projectTitle = pick(lang, project.title_ar, project.title_en, project.title);
              return (
                <article
                  key={project.id || index}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-stone-100">
                    {project.imageUrl ? (
                      <OptimizedImage
                        src={project.imageUrl}
                        alt={projectTitle}
                        width={640}
                        height={400}
                        className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div
                        className="relative flex h-full w-full flex-col items-center justify-center"
                        style={{ background: `linear-gradient(135deg, ${accentColor}22, #1c1917)` }}
                      >
                        <Sparkles className="absolute top-4 right-4 h-8 w-8 text-white/20" />
                        <FolderGit2 className="mb-2 h-12 w-12 text-white/30" />
                        <span className="text-[10px] font-bold uppercase tracking-widest text-white/60">{t.sourceActive}</span>
                      </div>
                    )}
                    <span
                      className="absolute top-4 left-4 rounded-full px-2.5 py-1 text-[10px] font-bold text-white"
                      style={{ backgroundColor: accentColor }}
                    >
                      {t.completed}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                    <h3 className="bidi-plain font-display text-[1.05rem] font-medium leading-6 text-stone-900 sm:text-lg sm:leading-7">
                      {projectTitle}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      aria-label={`${t.details}: ${projectTitle}`}
                      className="mt-auto inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white shadow-sm transition hover:scale-[1.02]"
                      style={{ backgroundColor: accentColor }}
                    >
                      <Eye className="h-4 w-4" />
                      {t.details}
                    </button>
                  </div>
                </article>
              );
            })
          ) : (
            <div className="col-span-full rounded-[2rem] border border-dashed border-stone-300 bg-white/70 py-16 text-center">
              <FolderGit2 className="mx-auto mb-3 h-12 w-12 text-stone-400" />
              <p className="font-bold text-stone-700">{t.noProjectsHeading}</p>
              <p className="mt-1 text-sm text-stone-500">{t.noProjectsDesc}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
