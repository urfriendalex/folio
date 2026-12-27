import type { ProjectEntry } from "./types";
import { generatedProjectMedia } from "./generated-media";

export const linaTsapovaProject: ProjectEntry = {
  slug: "lina-tsapova",
  orderIndex: 10,
  title: "LINA TSAPOVA",
  cardDescriptor: "PHOTO PORTFOLIO",
  categories: ["portfolio"],
  descriptor: "Image-led Svelte portfolio with browser-native view transitions",
  year: "2026",
  lastModified: "2026-12-17",
  role: "Design + Development",
  technologies: ["SvelteKit", "TypeScript", "Sanity", "GSAP", "View Transitions API"],
  shortDescription:
    "Svelte portfolio for Lina Tsapova, a Warsaw photographer who also models, with browser-native view transitions and galleries editable in Sanity.",
  description:
    "Lina Tsapova is a Warsaw photographer who works on both sides of the camera. The homepage asks visitors to choose a direction, modelling or photography, and each has its own gallery. Wherever they go from there, her email is waiting in large type at the bottom of the page.",
  overview:
    "Click a cover on the homepage and it grows into the first photo of that gallery. Inside, any photo opens out of its thumbnail into a viewer where you can pinch or scroll to zoom. Each photo has its own address, so Lina can send a client one image instead of a whole gallery.",
  roleSummary:
    "I designed and built the portfolio in SvelteKit. Behind it is Sanity, an editing tool that can do far more than one photographer needs, so I cut its menu down to four items: the two galleries, the about page and the homepage.",
  client: {
    name: "Lina Tsapova",
    type: "Photographer and visual artist",
    industry: "Photography",
  },
  collaboration: {
    team: "Solo",
    withClient: true,
  },
  stack: {
    platform: ["SvelteKit", "Sanity", "Vercel"],
    frontend: ["TypeScript", "GSAP", "Lenis", "View Transitions API"],
    notes: "The cover transition uses the browser's own View Transitions API. The viewer and menu use GSAP.",
  },
  features: [
    "Separate modelling and photography galleries",
    "Full-screen viewer with pinch, wheel and drag zoom",
    "Motion that switches off for visitors who prefer less of it",
  ],
  impact: {
    summary:
      "Photos can be added and dragged into order in Sanity, and the site updates without a new deploy. The first photo in a gallery becomes its cover.",
    highlights: [],
  },
  tags: ["SvelteKit", "Sanity", "View Transitions API", "Frontend", "Portfolio", "Photography"],
  links: [{ label: "Live Site", url: "https://www.linatsapova.com/" }],
  ...generatedProjectMedia["lina-tsapova"],
};
