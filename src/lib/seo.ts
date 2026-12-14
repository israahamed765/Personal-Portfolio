import { PersonalInfo, Project } from "../types";

export const SITE_ORIGIN = "https://personal-portfolio-alpha-puce.vercel.app";
export const OG_IMAGE_PATH = "/og-image.png";

function pick(lang: "ar" | "en", ar?: string, en?: string, fallback = "") {
  const value = lang === "ar" ? ar || en || fallback : en || ar || fallback;
  return (value || "").replace(/\s+/g, " ").trim();
}

function clip(text: string, max = 160) {
  const compact = text.replace(/\s+/g, " ").trim();
  if (compact.length <= max) return compact;
  return `${compact.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

export function homeSeo(lang: "ar" | "en", personal: PersonalInfo) {
  const name = pick(lang, personal.name_ar, personal.name_en, personal.name) || (lang === "ar" ? "إسراء حمد" : "Israa Hamad");
  const role = pick(lang, personal.title_ar, personal.title_en, personal.title);
  const bio = pick(lang, personal.bio_ar, personal.bio_en, personal.bio);

  if (lang === "en") {
    return {
      title: role ? `${name} | ${role}` : `${name} | Junior Front-End Developer`,
      description: clip(
        bio ||
          "Software Engineering graduate and Junior Front-End Developer. I build web interfaces with React, Next.js, TypeScript, and Tailwind CSS, with a focus on responsive UI, accessibility, and Arabic RTL."
      ),
      siteName: `${name} Portfolio`,
      locale: "en_US",
    };
  }

  return {
    title: role ? `${name} | ${role}` : `${name} | مطوّرة واجهات أمامية مبتدئة`,
    description: clip(
      bio ||
        "خريجة هندسة برمجيات، أطوّر واجهات ويب بـ React و Next.js و TypeScript و Tailwind CSS. أركّز على الواجهات المتجاوبة، إمكانية الوصول، ودعم العربية (RTL)."
    ),
    siteName: `معرض أعمال ${name}`,
    locale: "ar_AR",
  };
}

export function projectSeo(lang: "ar" | "en", personal: PersonalInfo, project: Project) {
  const home = homeSeo(lang, personal);
  const name = pick(lang, personal.name_ar, personal.name_en, personal.name) || home.siteName;
  const projectTitle = pick(lang, project.title_ar, project.title_en, project.title);
  const projectDescription = pick(
    lang,
    project.description_ar,
    project.description_en,
    project.description
  );

  return {
    title: projectTitle ? `${projectTitle} | ${name}` : home.title,
    description: clip(projectDescription || home.description),
    siteName: home.siteName,
    locale: home.locale,
  };
}

function upsertMeta(attr: "name" | "property", key: string, content: string) {
  const selector = `meta[${attr}="${key}"]`;
  let el = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

export function applyDocumentSeo(options: {
  lang: "ar" | "en";
  personalInfo: PersonalInfo;
  project: Project | null;
}) {
  const { lang, personalInfo, project } = options;
  const seo = project ? projectSeo(lang, personalInfo, project) : homeSeo(lang, personalInfo);
  const origin = window.location.origin;
  const image = `${origin}${OG_IMAGE_PATH}`;
  const pageUrl = project
    ? `${origin}/${window.location.hash}`
    : `${origin}/`;

  document.title = seo.title;
  upsertLink("canonical", pageUrl);
  upsertMeta("name", "description", seo.description);
  upsertMeta("name", "author", pick(lang, personalInfo.name_ar, personalInfo.name_en, personalInfo.name));
  upsertMeta("name", "robots", "index, follow");
  upsertMeta("property", "og:type", "website");
  upsertMeta("property", "og:site_name", seo.siteName);
  upsertMeta("property", "og:title", seo.title);
  upsertMeta("property", "og:description", seo.description);
  upsertMeta("property", "og:url", pageUrl);
  upsertMeta("property", "og:locale", seo.locale);
  upsertMeta("property", "og:locale:alternate", lang === "ar" ? "en_US" : "ar_AR");
  upsertMeta("property", "og:image", image);
  upsertMeta("property", "og:image:width", "1200");
  upsertMeta("property", "og:image:height", "630");
  upsertMeta("property", "og:image:alt", seo.title);
  upsertMeta("name", "twitter:card", "summary_large_image");
  upsertMeta("name", "twitter:title", seo.title);
  upsertMeta("name", "twitter:description", seo.description);
  upsertMeta("name", "twitter:image", image);
  upsertMeta("name", "twitter:image:alt", seo.title);
  if (personalInfo.twitterUrl?.includes("Israa14269844")) {
    upsertMeta("name", "twitter:site", "@Israa14269844");
    upsertMeta("name", "twitter:creator", "@Israa14269844");
  }
}
