import type { ProjectEntry } from "./types";
import { generatedProjectMedia } from "./generated-media";

export const portfolioV1YansonsProject: ProjectEntry = {
  slug: "portfolio-v1-yansons",
  orderIndex: 7,
  title: "AY FOLIO V1",
  cardDescriptor: "DEVELOPER PORTFOLIO",
  categories: ["portfolio"],
  descriptor: "First portfolio site, built with React and GSAP",
  year: "2020",
  lastModified: "2026-12-17",
  role: "Design + Development",
  technologies: ["React", "GSAP", "Lenis", "Sass", "Vite"],
  shortDescription:
    "My previous portfolio, a single page in React and GSAP where scrolling down moves the project reel sideways.",
  description:
    "My portfolio before this one. It's a single page with an intro, a reel of projects and a contact section, and it was where I tried out animation ideas.",
  overview:
    "Scroll down and the projects move sideways, stopping at one each time. On phones, one swipe moves one project. At the end, five outlined \"Contact Me\" lines stack up as you scroll, and the page turns from dark to light.",
  roleSummary:
    "I designed and built all of it in 2020.",
  client: {
    name: "Personal",
    type: "Self-initiated",
  },
  stack: {
    platform: ["Vercel"],
    frontend: ["React", "GSAP", "Lenis", "Sass", "Vite"],
  },
  features: [
    "A project reel driven by vertical scroll",
    "Three gradient backgrounds, with your choice remembered",
    "A full-screen menu with outlined letters that fill in on hover",
  ],
  tags: ["React", "GSAP", "Portfolio", "Animation", "Creative Development"],
  links: [{ label: "Live Site", url: "https://v1.yansons.online" }],
  ...generatedProjectMedia["portfolio-v1-yansons"],
};
