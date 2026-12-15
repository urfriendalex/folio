import { generatedProjectMedia } from "./generated-media";
import type { ProjectEntry } from "./types";

export const arynaOstapenkoProject: ProjectEntry = {
  slug: "aryna-ostapenko",
  orderIndex: 13,
  title: "ARYNA OSTAPENKO",
  cardDescriptor: "CREATIVE DIRECTOR",
  categories: ["portfolio"],
  descriptor: "A creative director’s portfolio with nine WebGL carousel layouts",
  year: "2026",
  lastModified: "2026-12-15",
  role: "Creative Developer",
  technologies: ["SvelteKit", "TypeScript", "WebGL", "OGL"],
  shortDescription:
    "Browse Aryna Ostapenko’s films and photography as a slide show, a grid or a type-led index.",
  description:
    "Aryna Ostapenko is a creative director, DJ and visual artist working between Warsaw and Paris. I built a portfolio where a music video can play alongside a still life, and a visitor who remembers only a project’s name can jump straight to the index.",
  overview:
    "The site opens on Calendar 2026, with the next few covers angled towards it. Open the controls below the image and the same covers can wind into a spiral or stack like prints. The selected work stays in the centre. In the grid, a click lifts a cover out of its row. A short sequence from the shoot passes through that frame before it settles into the project page.",
  roleSummary:
    "I built the SvelteKit site and wrote the carousel in TypeScript and WebGL. I mapped each layout around the same centre point so a visitor can change the arrangement without losing their place. I also built the transitions between views and tuned film playback on iPhone.",
  responsibilities: [
    "Built nine layouts with a shared WebGL renderer and controls for drag, wheel and keyboard input",
    "Choreographed the movement of covers between the grid, index and project pages",
    "Encoded the current view, filter and selected slide in shareable links",
    "Built a file-based publishing workflow for photographs, film previews and full-length video",
  ],
  client: {
    name: "Aryna Ostapenko",
    type: "Independent creative director",
    industry: "Fashion, music and film",
  },
  collaboration: {
    team: "Creative development with Aryna Ostapenko",
    withClient: true,
    details: "Aryna curated the projects and their running order. I built the interface and the tools for updating the collection.",
  },
  stack: {
    platform: ["SvelteKit", "Svelte 5"],
    frontend: ["TypeScript", "WebGL", "OGL", "View Transitions API", "Web Animations API"],
    notes:
      "The site prerenders each project from its own folder. The carousel draws photographs and playing films on a single canvas. HTML links keep the covers accessible by keyboard and take over if WebGL is unavailable.",
  },
  features: [
    "Adjustable grid density, sortable index and live previews on hover",
    "Light and dark themes with three slide caption styles",
    "Reduced motion support and responsive image sizes",
    "Muted film previews with AV1 or H.264 playback according to device support",
  ],
  impact: {
    summary:
      "Aryna can send a collaborator directly to a particular cover in a chosen layout, or share a filtered selection of work.",
    highlights: [
      "Closing a project returns visitors to the cover they opened",
      "New projects and changes to the running order require no changes to the interface code",
    ],
  },
  tags: ["Creative Development", "Portfolio", "WebGL", "SvelteKit", "Motion"],
  links: [{ label: "Live Site", url: "https://www.arynaostapenko.com/" }],
  ...generatedProjectMedia["aryna-ostapenko"],
};
