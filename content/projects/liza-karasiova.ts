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
  lastModified: "2026-12-17",
  role: "Design + Development",
  technologies: ["Next.js", "TypeScript", "GSAP", "Lenis"],
  shortDescription:
    "Portfolio for Liza Karasiova, a Warsaw fashion stylist and content creator whose campaigns include Bershka and Sinsay.",
  description:
    "Liza Karasiova is a fashion stylist in Warsaw, and she gets hired for two different jobs. Some brands want a whole campaign, which she plans, styles, shoots and edits herself. Others need a stylist on someone else's set. Her portfolio gives each its own page, so a brand manager opening the link on a phone finds the right one quickly.",
  overview:
    "The campaign archive reads like a print catalogue, with numbered plates and captions on paper and a single pink. Look through it at full size, or switch to a grid to compare brands side by side. Every campaign links to the original post, so anyone can check the credit.",
  roleSummary:
    "I designed and built the site in Next.js, around her photographs. On a computer, moving across her portrait fans out a strip of snapshots. On a phone, the portraits take turns in the same space. Her photo days have their own page, where 58 frames hang in a line you walk along.",
  client: {
    name: "Liza Karasiova",
    type: "Stylist and content creator",
    industry: "Fashion",
  },
  collaboration: {
    team: "Solo",
    withClient: true,
  },
  stack: {
    platform: ["Next.js", "Vercel"],
    frontend: ["TypeScript", "GSAP", "Lenis"],
    notes: "The line of photo-day frames is drawn with CSS 3D, so it doesn't need WebGL.",
  },
  features: [
    "Separate pages for content and styling",
    "Campaigns as full-size plates or a grid",
    "A walkable line of photo-day frames",
    "Technical and AI SEO: structured data, a sitemap and llms.txt",
  ],
  impact: {
    summary: "Liza can send one link that covers her services, campaigns, audience figures and contacts.",
    highlights: [],
  },
  tags: ["Next.js", "GSAP", "Portfolio", "Fashion", "Styling", "AI SEO"],
  links: [{ label: "Live Site", url: "https://lizakarasiova.com/" }],
  ...generatedProjectMedia["liza-karasiova"],
};
