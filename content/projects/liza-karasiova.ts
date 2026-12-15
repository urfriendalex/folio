import type { ProjectEntry } from "./types";
import { generatedProjectMedia } from "./generated-media";

export const lizaKarasiovaProject: ProjectEntry = {
  slug: "liza-karasiova",
  orderIndex: 12,
  title: "LIZA KARASIOVA",
  cardDescriptor: "STYLIST PORTFOLIO",
  categories: ["portfolio"],
  descriptor: "Portfolio and campaign archive for a Warsaw fashion stylist",
  year: "2026",
  lastModified: "2026-12-15",
  role: "Design + Development",
  technologies: ["Next.js", "TypeScript", "GSAP", "Lenis"],
  description:
    "Liza Karasiova often styles, shoots and edits a campaign herself. Her portfolio opens with her signature and ends with a pink postcard from Warsaw, signed with lipstick kisses.",
  overview:
    "The campaign archive has two views. The editorial layout gives each look room on the page. Switch to the grid to compare work for Bershka, Sinsay and other brands side by side.",
  roleSummary:
    "I designed and built the site around Liza’s photographs. On desktop, moving the cursor across her portrait fans out a strip of snapshots. On a phone, the portraits cycle through the same space.",
  client: { name: "Liza Karasiova", industry: "Fashion styling and content creation" },
  links: [{ label: "Live Site", url: "https://lizakarasiova.com/" }],
  ...generatedProjectMedia["liza-karasiova"],
};
