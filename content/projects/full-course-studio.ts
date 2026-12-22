import type { ProjectEntry } from "./types";
import { generatedProjectMedia } from "./generated-media";

export const fullCourseStudioProject: ProjectEntry = {
  slug: "full-course-studio",
  orderIndex: 2,
  title: "FULL COURSE STUDIO",
  cardDescriptor: "STUDIO WEBSITE",
  categories: ["business"],
  descriptor: "Custom Next.js site for the restaurant marketing studio I co-founded",
  year: "2026",
  lastModified: "2026-12-17",
  role: "Co-founder · Design + Development",
  technologies: ["Next.js", "React", "GSAP", "Lenis", "Tailwind CSS"],
  shortDescription:
    "Custom Next.js site for Full Course Studio, the Warsaw restaurant marketing studio I co-founded, with ASCII motion, three languages and AI SEO.",
  description:
    "Full Course Studio is my own company, based in Warsaw. Ivan and I do marketing, content and websites for cafés, bakeries and restaurants. The site has one job, which is to take an owner from the first screen to a booked call.",
  overview:
    "We had no client photography when we started, and stock photos were out. So the hero is a 3D figure drawn in text characters. It turns from a pretzel into a coffee cup, a bagel and a wine glass, and the same pretzel is the favicon and the footer mark. Instead of describing ads, content and websites in paragraphs, each service plays a short demo on a phone.",
  roleSummary:
    "I designed and built the site in Next.js. Ivan worked on the services and the copy. The opening was slow on weak phones at first, because it waited for the page's scripts. Now it starts before they load, and in lab tests on a slowed-down phone the first paint went from about 5 seconds to under 1.5.",
  client: {
    name: "Full Course Studio",
    type: "My own studio, with Ivan",
    industry: "Restaurant marketing",
  },
  stack: {
    platform: ["Next.js", "Vercel"],
    frontend: ["React", "GSAP", "Lenis", "Tailwind CSS"],
    notes:
      "The hero figure and the footer wordmark are drawn on canvas. GSAP and ScrollTrigger run the motion, and Lenis the scrolling.",
  },
  features: [
    "A simple view for owners who just want the facts",
    "Call booking, and a short form that already knows which service you asked about",
    "English, Polish and Russian",
    "Dark mode with its own palette",
    "Technical and AI SEO: structured data, hreflang, a sitemap and llms.txt",
    "An ASCII figure you can recolour, resize, pause and change",
  ],
  tags: ["Next.js", "GSAP", "Lenis", "Tailwind CSS", "ASCII", "Motion", "AI SEO"],
  links: [{ label: "Live Site", url: "https://fullcourse.studio" }],
  ...generatedProjectMedia["full-course-studio"],
};
