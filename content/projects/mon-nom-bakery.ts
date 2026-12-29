import type { ProjectEntry } from "./types";
import { generatedProjectMedia } from "./generated-media";

export const monNomBakeryProject: ProjectEntry = {
  slug: "mon-nom-bakery",
  orderIndex: 5,
  title: "MON NOM BAKERY",
  cardDescriptor: "BAKERY WEBSITE + MENU",
  categories: ["business"],
  descriptor: "Custom bilingual bakery website and interactive menu",
  year: "2026",
  lastModified: "2026-12-17",
  role: "Design + Development",
  technologies: ["Next.js", "React", "Sanity", "GSAP", "Tailwind CSS", "Technical SEO"],
  shortDescription:
    "Custom bilingual website and interactive menu for Mon Nom Bakery in Warsaw, with a Sanity CMS, technical SEO and AI search SEO.",
  description:
    "Mon Nom is a bakery and brunch café on Poznańska Street in Warsaw. Guests order at the counter, so the menu has to work on a phone at the table, in Polish or English. The team also needed to update it without calling a developer.",
  overview:
    "The page looks like a printed receipt, with a narrow column, monospaced type, dashed rules and a torn edge. The menu stays a plain list that's quick to skim. As you scroll, a small tray shows a photo of the dish you've reached. Tap it to see the photo full screen, or swipe it away.",
  roleSummary:
    "I designed and built the whole website: the homepage, the interactive menu, the photo tray, both languages, the custom Sanity admin, and the technical and AI search SEO.",
  client: {
    name: "Mon Nom Bakery",
    type: "Bakery and brunch café",
    industry: "Food",
  },
  collaboration: {
    team: "Solo",
    withClient: true,
  },
  stack: {
    platform: ["Next.js", "Sanity"],
    frontend: ["React", "GSAP", "Tailwind CSS"],
    notes: "Pages read from Sanity on each visit, so a published change shows up without a new deploy.",
  },
  features: [
    "Photos that follow the dish you're reading about",
    "A Polish fallback when a new dish has no English translation yet",
    "Allergens, \"new\" badges and visibility set per dish",
    "A seasonal banner and snowfall the team can switch on",
    "Technical and AI SEO: bakery and FAQ structured data, hreflang and llms.txt",
    "Branded QR codes",
  ],
  impact: {
    summary: "Dishes, prices, photos, opening hours and contact details all change in Sanity, without a developer.",
    highlights: [],
  },
  tags: [
    "Next.js",
    "Sanity",
    "React",
    "Restaurant",
    "Interactive Menu",
    "Bilingual",
    "CMS",
    "SEO",
    "AI SEO",
    "QR Codes",
  ],
  links: [{ label: "Live Site", url: "https://www.monnombakery.com/" }],
  ...generatedProjectMedia["mon-nom-bakery"],
};
