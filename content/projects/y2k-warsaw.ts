import type { ProjectEntry } from "./types";
import { generatedProjectMedia } from "./generated-media";

export const y2kWarsawProject: ProjectEntry = {
  slug: "y2k-warsaw",
  orderIndex: 3,
  title: "Y2K WARSAW",
  cardDescriptor: "VINTAGE STORE",
  categories: ["ecommerce"],
  descriptor: "Shopify storefront for a Warsaw vintage shop",
  year: "2026",
  lastModified: "2026-12-17",
  role: "Design + Development",
  technologies: ["Shopify", "Liquid", "JavaScript", "GSAP", "CSS"],
  shortDescription:
    "Shopify storefront for Y2K Warsaw, a vintage shop at Hoża 54 where most pieces are one of a kind. Custom Liquid, in Polish and English.",
  description:
    "Y2K Warsaw sells branded vintage from a shop at Hoża 54. Most pieces exist once, in one size, and an online buyer can't try them on or check the seams. The store is built around that.",
  overview:
    "Product pages have no quantity picker, and sold pieces stay up, marked as sold out. Condition follows four grades, from new with tags to good. The guide to those grades opens right on the product page, next to the return terms. There's also room for garment measurements beside the label size, because a vintage label rarely tells you how something fits.",
  roleSummary:
    "I designed the online store and built it with custom Liquid on Shopify's Horizon theme. Listing stays simple for the shop. Staff add a piece once, and its tags, brand and price place it in the right collections, the brand directory and the sale.",
  client: {
    name: "Y2K WARSAW",
    type: "Vintage shop",
    industry: "Fashion",
  },
  collaboration: {
    team: "Solo",
    withClient: true,
  },
  stack: {
    platform: ["Shopify"],
    frontend: ["Liquid", "JavaScript", "GSAP", "CSS"],
    notes:
      "Custom Liquid builds the brand directory and the condition guide into the theme. Releases pull the shop's latest content first, so a theme update doesn't overwrite what staff have edited.",
  },
  features: [
    "A brand directory that builds itself from the stock",
    "Clear rental terms for stylists, photographers and productions",
    "Polish and English, with a choice of seven currencies",
    "Product pages with condition, label size and measurements",
  ],
  impact: {
    summary:
      "The shop adds pieces, runs sales and edits pages without code.",
    highlights: [],
  },
  tags: ["Shopify", "Liquid", "E-commerce", "Theme Development", "Vintage", "Fashion"],
  links: [{ label: "Live Site", url: "https://y2kwarsaw.com" }],
  ...generatedProjectMedia["y2k-warsaw"],
};
