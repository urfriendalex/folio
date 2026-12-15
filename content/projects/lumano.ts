import { thumbnailToMediaSlot } from "@/lib/projectMedia";
import type { ProjectEntry } from "./types";
import { generatedProjectMedia } from "./generated-media";

const { thumbnail, media } = generatedProjectMedia.lumano;

export const lumanoProject: ProjectEntry = {
  slug: "lumano",
  orderIndex: 0,
  title: "LUMANO",
  cardDescriptor: "E-COMMERCE STORE",
  categories: ["ecommerce"],
  descriptor: "A Shopify storefront for handmade silver jewelry",
  year: "2026",
  lastModified: "2026-12-15",
  role: "Solo Designer & Developer",
  technologies: ["Shopify", "Liquid", "JavaScript", "GSAP", "CSS"],
  shortDescription:
    "A bilingual Shopify store with a ring size calculator and shipping estimates for each size.",
  description:
    "I designed and built Lumano’s Shopify store for a silversmith working outside Warsaw. A close-up shows the marks left in the silver, but it’s hard to judge the scale of a ring until you see it on a hand. In Worn, each photograph sits alongside links to the pieces in the shot.",
  overview:
    "I kept the collection grid black and gave each piece the same amount of space so shoppers can compare silhouettes. On the product page, a ring fills the frame. Alongside the photographs, the size picker shows which sizes are in stock and how long the workshop needs to make the others.",
  roleSummary:
    "I set the art direction, typography and motion, then adapted Shopify’s Dawn theme for desktop and mobile. I built the ring size calculator and connected the size picker to Shopify’s inventory data.",
  responsibilities: [
    "Art direction, responsive layouts and interaction design",
    "Reusable sections for campaigns, featured pieces and the brand story",
    "Product options, sizing logic and inventory messaging",
    "Polish and English interfaces and market-specific pricing",
  ],
  client: {
    name: "Lumano",
    type: "E-commerce store",
    industry: "Jewelry / fashion",
  },
  collaboration: {
    team: "Solo",
    withClient: true,
    details: "I worked directly with the maker from the first layouts through launch.",
  },
  stack: {
    platform: ["Shopify"],
    frontend: ["Liquid", "JavaScript", "GSAP", "CSS"],
    notes:
      "Liquid reads inventory for each variant. JavaScript updates the product controls and cart drawer in place. GSAP handles the type and image reveals, with a reduced-motion option.",
  },
  features: [
    "Predictive search with product images and collection filters for availability",
    "A size guide that converts finger circumference or a ring’s inside diameter into a recommended size",
    "Ready-to-ship sizes and production times for made-to-order pieces",
    "Optional chains for pendants, with length, thickness and price shown for each available chain",
    "A cart drawer that keeps the selected size and price in view",
  ],
  impact: {
    summary:
      "On the Fragmento page, entering a finger circumference of 53 mm brings up a button to select size 13. The shipping estimate updates with the selection, and the cart confirms the size before checkout.",
    highlights: [
      "Lumano can change the homepage film, featured products and editorial copy in Shopify’s theme editor.",
    ],
  },
  tags: ["Shopify", "Liquid", "E-commerce", "Frontend", "Theme Development", "JavaScript", "Fashion"],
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
