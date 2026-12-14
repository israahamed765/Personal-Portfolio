import React, { useEffect } from "react";
import { ArrowRight, ExternalLink, Github, Lightbulb, Wrench, Award, Link2, type LucideIcon } from "lucide-react";
import { Project } from "../types";

function parseVideoEmbed(raw?: string): { kind: "iframe" | "file"; src: string } | null {
  if (!raw?.trim()) return null;
  const url = raw.trim();
  const youtube = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{6,})/);
  if (youtube?.[1]) {
    return { kind: "iframe", src: `https://www.youtube.com/embed/${youtube[1]}?rel=0&modestbranding=1` };
  }
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo?.[1]) {
    return { kind: "iframe", src: `https://player.vimeo.com/video/${vimeo[1]}` };
  }
  const drive = url.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/);
  if (drive?.[1]) {
    return { kind: "iframe", src: `https://drive.google.com/file/d/${drive[1]}/preview` };
  }
  if (/^https?:\/\//i.test(url)) {
    return { kind: "file", src: url };
  }
  return null;
}

interface ProjectDetailsProps {
  project: Project;
  accentColor: string;
  lang: "ar" | "en";
  onBack: () => void;
}

function pick(lang: "ar" | "en", ar?: string, en?: string, fallback = "") {
  const value = lang === "ar" ? ar || en || fallback : en || ar || fallback;
  return (value || "").trim();
}

function splitBlocks(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
}

function isMarkdownTable(block: string) {
  const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
  return lines.length >= 2 && lines.filter((line) => line.includes("|")).length >= 2;
}

function parseMarkdownTable(block: string) {
  const rows = block
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.includes("|"))
    .map((line) =>
      line
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((cell) => cell.trim())
    )
    .filter((cells) => cells.some((cell) => cell.length > 0) && !cells.every((cell) => /^:?-{3,}:?$/.test(cell)));

  if (rows.length < 2) return null;
  return { headers: rows[0], body: rows.slice(1) };
}

function linkify(text: string) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return parts.map((part, index) => {
    if (!/^https?:\/\//.test(part)) {
      return <span key={`${part}-${index}`}>{part}</span>;
    }
    const href = part.replace(/[),.;:]+$/g, "");
    const trailing = part.slice(href.length);
    return (
      <span key={`${part}-${index}`}>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all font-semibold underline decoration-stone-400 underline-offset-2"
        >
          {href}
        </a>
        {trailing}
      </span>
    );
  });
}

function renderParagraph(paragraph: string, index: number) {
  const heading = paragraph.match(/^#{2,3}\s+(.+)$/);
  if (heading) {
    return (
      <p key={index} className="pt-2 font-semibold text-stone-800">
        {heading[1]}
      </p>
    );
  }

  if (/^.{2,80}:$/.test(paragraph)) {
    return (
      <p key={index} className="pt-1 font-semibold text-stone-800">
        {paragraph}
      </p>
    );
  }

  const labeled = paragraph.match(/^([^:]{2,70}):\s+(.+)$/);
  if (labeled) {
    return (
      <p key={index}>
        <span className="font-semibold text-stone-800">{labeled[1]}: </span>
        {linkify(labeled[2])}
      </p>
    );
  }

  return <p key={index}>{linkify(paragraph)}</p>;
}

function renderBlock(block: string, index: number) {
  const headingOnly = block.match(/^#{2,3}\s+(.+)$/);
  if (headingOnly && !block.includes("\n")) {
    return renderParagraph(block, index);
  }

  if (isMarkdownTable(block)) {
    const table = parseMarkdownTable(block);
    if (table) {
      return (
        <div key={index} className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
          <table className="min-w-full text-start text-[12px] leading-5 sm:text-[13px]">
            <thead className="bg-stone-50 text-stone-800">
              <tr>
                {table.headers.map((header, headerIndex) => (
                  <th key={`${header}-${headerIndex}`} className="border-b border-stone-200 px-3 py-2 font-semibold">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.body.map((row, rowIndex) => (
                <tr key={rowIndex} className="align-top even:bg-stone-50/60">
                  {row.map((cell, cellIndex) => (
                    <td key={`${rowIndex}-${cellIndex}`} className="border-t border-stone-100 px-3 py-2 text-stone-700">
                      {linkify(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
  }

  const paragraph = block.replace(/\s*\n\s*/g, " ").trim();
  return renderParagraph(paragraph, index);
}

export default function ProjectDetails({ project, accentColor, lang, onBack }: ProjectDetailsProps) {
  const title = pick(lang, project.title_ar, project.title_en, project.title);
  const description = pick(lang, project.description_ar, project.description_en, project.description);
  const problem = pick(lang, project.problem_ar, project.problem_en, project.problem) || description;
  const solution = pick(lang, project.solution_ar, project.solution_en, project.solution);
  const impact = pick(lang, project.impact_ar, project.impact_en, project.impact);
  const role = pick(lang, project.role_ar, project.role_en, project.role);

  const t = {
    back: lang === "ar" ? "العودة للمشاريع" : "Back to projects",
    caseStudy: lang === "ar" ? "دراسة حالة" : "Case study",
    problemTitle: lang === "ar" ? "الفكرة / المشكلة" : "Problem & Context",
    solutionTitle: lang === "ar" ? "الحل ودوركِ التقني" : "Solution, Role & Tech Stack",
    impactTitle: lang === "ar" ? "الأثر والنتيجة" : "Impact & Outcomes",
    linksTitle: lang === "ar" ? "الروابط والتوثيق" : "Live Demo, GitHub & README",
    roleLabel: lang === "ar" ? "الدور التقني" : "Technical role",
    techLabel: lang === "ar" ? "التقنيات المستخدمة" : "Tech stack",
    liveDemo: lang === "ar" ? "المعاينة الحية" : "Live Demo",
    repo: lang === "ar" ? "مستودع GitHub" : "GitHub Repository",
    institution: lang === "ar" ? "بوابة المؤسسة" : "Institution portal",
    demoAccessTitle: lang === "ar" ? "حسابات التجربة للجنة" : "Committee demo logins",
    video: lang === "ar" ? "فيديو المشروع" : "Project video",
    noLinks: lang === "ar" ? "لم تُضف روابط معاينة أو مستودع لهذا المشروع بعد." : "No live demo or GitHub link has been added yet.",
  };

  const demoAccess = pick(lang, project.demoAccess_ar, project.demoAccess_en);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [project.id]);

  const video = parseVideoEmbed(project.videoUrl);

  const sections: Array<{
    n: string;
    icon: LucideIcon;
    title: string;
    body: string;
    extra?: "solution" | "links";
  }> = [
    { n: "01", icon: Lightbulb, title: t.problemTitle, body: problem },
    { n: "02", icon: Wrench, title: t.solutionTitle, body: solution, extra: "solution" },
    { n: "03", icon: Award, title: t.impactTitle, body: impact },
    { n: "04", icon: Link2, title: t.linksTitle, body: "", extra: "links" },
  ];

  return (
    <main
      id="project-details"
      dir={lang === "ar" ? "rtl" : "ltr"}
      className="min-h-screen bg-[#f7f4ee] pt-24 pb-12 text-start"
    >
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-5">
        <button
          type="button"
          onClick={onBack}
          aria-label={t.back}
          className="mb-5 inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 shadow-sm transition hover:bg-stone-50"
        >
          <ArrowRight className={`h-3.5 w-3.5 ${lang === "en" ? "rotate-180" : ""}`} />
          {t.back}
        </button>

        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.22em] text-stone-500">{t.caseStudy}</p>
        <h1 className="bidi-plain font-display text-2xl font-medium leading-snug text-stone-900 sm:text-3xl">
          {title}
        </h1>
        {role && (
          <p className="mt-2 text-sm font-semibold text-stone-600">
            {t.roleLabel}: {role}
          </p>
        )}

        {video && (
          <div className="mt-6 overflow-hidden rounded-2xl border border-stone-200 bg-stone-900 shadow-sm">
            <div className="relative w-full pt-[56.25%]">
              {video.kind === "iframe" ? (
                <iframe
                  src={video.src}
                  title={title}
                  className="absolute inset-0 h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <video src={video.src} controls playsInline className="absolute inset-0 h-full w-full object-contain bg-stone-900" />
              )}
            </div>
          </div>
        )}

        <div className="mt-6 space-y-5">
          {sections.map((section) => {
            if (section.extra !== "links" && section.extra !== "solution" && !section.body) return null;
            if (section.extra === "solution" && !section.body && !role && !(project.techTags?.length)) return null;

            return (
              <section key={section.n} className="border-t border-stone-200 pt-4">
                <div className="mb-2 flex items-center gap-3">
                  <p className="font-display text-lg text-stone-300">{section.n}</p>
                  <h2 className="flex items-center gap-2 text-sm font-bold text-stone-900 sm:text-base">
                    <section.icon className="h-4 w-4 shrink-0" style={{ color: accentColor }} />
                    {section.title}
                  </h2>
                </div>
                {section.body ? (
                  <div className="space-y-2 text-[13px] leading-6 text-stone-700 sm:text-sm">
                    {splitBlocks(section.body).map((block, index) => renderBlock(block, index))}
                  </div>
                ) : null}

                {section.extra === "solution" && project.techTags?.length > 0 && (
                  <div className={section.body ? "mt-4" : ""}>
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500">{t.techLabel}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {project.techTags.map((tag) => (
                        <span key={tag} className="rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {section.extra === "links" && (
                  <div className="space-y-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                      {project.demoUrl && (
                        <a href={project.demoUrl} target="_blank" rel="noopener noreferrer" aria-label={`${t.liveDemo}: ${title}`} className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-sm" style={{ backgroundColor: accentColor }}>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          {t.liveDemo}
                        </a>
                      )}
                      {project.institutionUrl && (
                        <a href={project.institutionUrl} target="_blank" rel="noopener noreferrer" aria-label={`${t.institution}: ${title}`} className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-800">
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          {t.institution}
                        </a>
                      )}
                      {project.githubUrl && (
                        <a href={project.githubUrl} target="_blank" rel="noopener noreferrer" aria-label={`${t.repo}: ${title}`} className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-800">
                          <Github className="h-3.5 w-3.5" aria-hidden="true" />
                          {t.repo}
                        </a>
                      )}
                      {!project.demoUrl && !project.githubUrl && !project.institutionUrl && (
                        <p className="text-sm text-stone-500">{t.noLinks}</p>
                      )}
                    </div>
                    {demoAccess && (
                      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500">{t.demoAccessTitle}</p>
                        <div className="space-y-2 text-[13px] leading-6 text-stone-700 sm:text-sm">
                          {splitBlocks(demoAccess).map((block, index) => renderBlock(block, index))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </main>
  );
}
