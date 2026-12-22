import type { ProjectEntry } from "./types";
import { generatedProjectMedia } from "./generated-media";

export const dianaMilkanovaProject: ProjectEntry = {
  slug: "diana-milkanova",
  orderIndex: 8,
  title: "DIANA MILKANOVA",
  cardDescriptor: "FASHION E-COMMERCE",
  categories: ["ecommerce"],
  descriptor: "Independent fashion e-commerce",
  year: "2021–Now",
  lastModified: "2026-12-17",
  role: "Frontend Developer",
  technologies: ["Shopify", "Liquid", "CSS", "JavaScript"],
  shortDescription:
    "Shopify store for Diana Milkanova, an independent Warsaw fashion label, with custom Liquid and an editorial layout that puts products first.",
  description:
    "Diana Milkanova is a womenswear label founded in Warsaw in 2019. It sells coats and other pieces in leather, wool, cashmere and silk, and the store keeps the photographs of them in front.",
  overview:
    "The shop is laid out like a fashion editorial, with the product first and the interface second. The menu, search and country list are sheets of frosted glass, so the clothes stay visible behind them. The menu fills the whole screen and fades in, in place of the drawer that comes with the theme.",
  roleSummary:
    "I've built several versions of this Shopify store over the years, and I still keep it up to date. I do the theme work in Liquid, the layout and the interface across the main shop pages. The screenshots show the latest version.",
  client: {
    name: "Diana Milkanova",
    type: "Womenswear label",
    industry: "Fashion",
  },
  collaboration: {
    team: "Frontend",
    withClient: true,
  },
  stack: {
    platform: ["Shopify"],
    frontend: ["Liquid", "CSS", "JavaScript"],
    notes: "Custom Liquid and CSS on Shopify's Dawn theme, wherever the defaults got in the way.",
  },
  features: [
    "Frosted-glass menu, search and cart notice",
    "English, French and Italian",
    "Prices in four currencies",
    "Custom theme styling and editorial product pages",
  ],
  tags: ["Shopify", "Liquid", "E-commerce", "Custom Theme", "Frontend", "Fashion"],
  links: [{ label: "Live Site", url: "https://dianamilkanova.com" }],
  ...generatedProjectMedia["diana-milkanova"],
};
