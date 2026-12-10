import { generatedProjectMedia } from "./generated-media";
import type { ProjectEntry } from "./types";

export const focaLocaProject: ProjectEntry = {
  slug: "foca-loca",
  orderIndex: 12,
  title: "FOCA LOCA",
  cardDescriptor: "WEBSITE + ONLINE ORDERING",
  categories: ["gastro", "ecommerce"],
  descriptor: "A Shopify storefront for a Brussels focaccia club",
  year: "2026",
  lastModified: "2026-12-10",
  role: "Website",
  technologies: ["Shopify"],
  description:
    "Foca Loca’s website pairs a three-panel food film with a digital menu, online ordering for pickup, and details for visiting the Rue Royale shop.",
  links: [{ label: "Live Site", url: "https://foca-loca.com/" }],
  ...generatedProjectMedia["foca-loca"],
};
