import { thumbnailToMediaSlot } from "@/lib/projectMedia";
import type { ProjectEntry } from "./types";
import { generatedProjectMedia } from "./generated-media";

const { thumbnail, media } = generatedProjectMedia.lumano;

export const lumanoProject: ProjectEntry = {
  slug: "lumano",
  orderIndex: 0,
  title: "LUMANO",
  cardDescriptor: "JEWELLERY E-COMMERCE",
  categories: ["ecommerce"],
  descriptor: "Shopify storefront for handmade silver jewellery",
  year: "2026",
  lastModified: "2026-12-17",
  role: "Design + Development",
  technologies: ["Shopify", "Liquid", "JavaScript", "GSAP", "CSS"],
  shortDescription:
    "Bilingual Shopify store for handmade silver jewellery, with custom Liquid, a ring size calculator, and stock and making times for each size.",
  description:
    "Lumano is one silversmith working outside Warsaw. Most rings come in more than a dozen sizes. A few are ready to ship and the rest are made after the order comes in. The store has to help someone choose a size at home, then tell them how long it will take.",
  overview:
    "The size finder sits on the product page. Enter the circumference of your finger, or the inside diameter of a ring you already own, and it returns a size with a button that selects it. If you fall between two, it suggests the larger one. The page also lists which sizes are ready and how long the others take to make.",
  roleSummary:
    "I designed and built the whole Shopify store: art direction, typography, motion and the theme code. It's custom Liquid and JavaScript on top of the Dawn theme. That covers the black grid with each piece cut out on it, the size finder, the stock and making times for each size, and the Worn page. I also made the loop where three rings and a cross turn into one another. It started as four product photos.",
  client: {
    name: "Lumano",
    type: "Silver jewellery workshop",
    industry: "Jewellery",
  },
  collaboration: {
    team: "Design and development",
    withClient: true,
    details: "I worked directly with the maker.",
  },
  stack: {
    platform: ["Shopify"],
    frontend: ["Liquid", "JavaScript", "GSAP", "CSS"],
    notes:
      "Liquid reads the stock for each size. JavaScript updates the size, shipping estimate and cart without a reload. GSAP runs the type and image reveals, with a reduced-motion option.",
  },
  features: [
    "Ring size finder that works from a finger or from a ring you own",
    "Ready sizes and making times shown before you choose",
    "Worn, a page of photographs that link to each piece in the shot",
    "Polish and English, with market-specific pricing",
    "A cart drawer that keeps the chosen size and price in view",
  ],
  impact: {
    summary:
      "The maker can change the homepage film, featured pieces and brand story in Shopify's theme editor, without touching code.",
    highlights: [],
  },
  tags: ["Shopify", "Liquid", "E-commerce", "Theme Development", "Frontend", "JavaScript", "Jewellery"],
  links: [{ label: "Live Site", url: "https://lumano.eu/" }],
  thumbnail,
  media: [
    {
      ...thumbnailToMediaSlot(thumbnail),
      alt: "Silver rings and a pendant morph into one another in Lumano’s original homepage animation",
    },
    ...media,
  ],
};
