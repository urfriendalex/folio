import { generatedProjectMedia } from "./generated-media";
import type { ProjectEntry } from "./types";

export const arynaOstapenkoProject: ProjectEntry = {
  slug: "aryna-ostapenko",
  orderIndex: 13,
  title: "ARYNA OSTAPENKO",
  cardDescriptor: "CREATIVE PORTFOLIO",
  categories: ["portfolio"],
  descriptor: "A creative director’s portfolio with nine WebGL carousel layouts",
  year: "2026",
  lastModified: "2026-12-15",
  role: "Creative Developer",
  technologies: ["SvelteKit", "TypeScript", "WebGL", "OGL"],
  shortDescription:
    "Explore Aryna Ostapenko’s films and photography in a grid, an index or a WebGL carousel with nine layouts.",
  description:
    "Aryna Ostapenko is a creative director, DJ and visual artist working between Warsaw and Paris. Her portfolio opens on a portrait from Calendar 2026. Scroll once and the 9ine campaign film comes into view, already playing.",
  overview:
    "Open VOID from the grid and its cover lifts out of the row. A sequence of portraits slides through the frame before it settles into place as the first image on the project page. Close the project and the sequence plays in reverse.",
  roleSummary:
    "I built the site in SvelteKit and wrote a single WebGL renderer for all nine layouts. I used the selected image as the centre of each arrangement. When you switch from Stack to Spiral, the Miista photograph stays put as the other covers unwind around it.",
  responsibilities: [
    "Tuned drag, wheel and keyboard controls so the carousel settles on a cover",
    "Animated the covers as they move between the grid and the index",
    "Fixed an iPhone playback issue that left film previews stuck on their posters",
    "Generated responsive images and short film previews from the original files",
  ],
  client: {
    name: "Aryna Ostapenko",
    type: "Independent creative director",
    industry: "Fashion, music and film",
  },
  collaboration: {
    team: "Aryna Ostapenko and Alexander Yansons",
    withClient: true,
    details: "Aryna selected and sequenced the work. I built the interface and its motion.",
  },
  stack: {
    platform: ["SvelteKit", "Svelte 5"],
    frontend: ["TypeScript", "WebGL", "OGL", "View Transitions API", "Web Animations API"],
    notes:
      "Photographs and film previews share one canvas. Each cover also has an HTML link for keyboard navigation and browsers without WebGL.",
  },
  features: [
    "Adjustable grid columns and a sortable index with hover previews",
    "Three caption styles, including large titles that invert the colours beneath them",
    "Light and dark themes with support for reduced motion",
    "AV1 or H.264 film previews selected for the device",
  ],
  impact: {
    summary:
      "A single link can take a collaborator straight to VOID in the spiral layout, with large titles and a dark background.",
    highlights: [
      "Visitors can also share a filtered selection of projects",
      "Aryna can add or reorder projects by editing the collection files",
    ],
  },
  tags: ["Creative Development", "Portfolio", "WebGL", "SvelteKit", "Motion"],
  links: [{ label: "Live Site", url: "https://www.arynaostapenko.com/" }],
  ...generatedProjectMedia["aryna-ostapenko"],
};
