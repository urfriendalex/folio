import { generatedProjectMedia } from "./generated-media";
import type { ProjectEntry } from "./types";

export const arynaOstapenkoProject: ProjectEntry = {
  slug: "aryna-ostapenko",
  orderIndex: 1,
  title: "ARYNA OSTAPENKO",
  cardDescriptor: "CREATIVE DIRECTOR PORTFOLIO",
  categories: ["portfolio"],
  descriptor: "A creative director’s portfolio with nine WebGL carousel layouts",
  year: "2026",
  lastModified: "2026-12-17",
  role: "Creative Developer",
  technologies: ["SvelteKit", "TypeScript", "WebGL", "OGL"],
  shortDescription:
    "Portfolio for Aryna Ostapenko, a creative director between Warsaw and Paris. Her films and photographs sit in a WebGL carousel with nine layouts.",
  description:
    "Aryna Ostapenko is a creative director, DJ and visual artist working between Warsaw and Paris. She takes campaigns, editorials and music videos from the first idea to the final cut, and her role changes from job to job. Her portfolio holds 21 projects. More than half are films.",
  overview:
    "There are three ways in: a carousel of covers, a grid, and an index that lists each project with her role and the year. The carousel has nine arrangements, from a stack to a spiral, and the covers glide from one to the next around whichever project is in the centre. The address remembers the view, so a single link can open one film in one layout.",
  roleSummary:
    "I built the site in SvelteKit and wrote one WebGL renderer for all nine layouts. Film on iPhones was the stubborn part. Safari reported clips as playing when it had never loaded them. The site now retries until frames arrive, and lets go of each film once it leaves the screen.",
  client: {
    name: "Aryna Ostapenko",
    type: "Creative director",
    industry: "Fashion, music and film",
  },
  collaboration: {
    team: "Aryna Ostapenko and Alexander Yansons",
    withClient: true,
    details: "Aryna set the final order and publishes new work. I built the interface and its motion.",
  },
  stack: {
    platform: ["SvelteKit", "Svelte 5"],
    frontend: ["TypeScript", "WebGL", "OGL", "View Transitions API", "Web Animations API"],
    notes:
      "Photographs and film previews share one canvas. Every cover is also an ordinary link, and the same layouts run in CSS when WebGL isn't available.",
  },
  features: [
    "Nine carousel layouts and three caption styles",
    "A sortable index with hover previews",
    "Light and dark themes, with reduced-motion support",
    "AV1 or H.264 film previews, chosen for the device",
  ],
  impact: {
    summary:
      "Aryna adds and reorders projects by editing content files, without touching the site's code. She has already published two new ones that way.",
    highlights: [],
  },
  tags: ["Creative Development", "Portfolio", "WebGL", "SvelteKit", "Motion"],
  links: [{ label: "Live Site", url: "https://www.arynaostapenko.com/" }],
  ...generatedProjectMedia["aryna-ostapenko"],
};
