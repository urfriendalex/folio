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
    "I designed and built a Shopify store for Lumano, a silversmith working outside Warsaw. I wanted shoppers to see how a piece sits on the body and know which size to order. The Worn lookbook pairs each photograph with the pieces in it. A calculator on the product page turns a finger measurement or the diameter of a favorite ring into a recommended size.",
  overview:
    "I used a black background and a spare grid so you can compare the silhouettes of several pieces at once. On a ring’s product page, close-ups fill the grid. You can study the marks in the metal, check your size and see whether the workshop has it ready or needs time to make it.",
  roleSummary:
    "I worked directly with Lumano from the first layouts through launch. I designed the type, grid and motion, then adapted Shopify’s Dawn theme and built the product controls, search and cart interactions for desktop and mobile.",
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
    details: "I worked directly with Lumano on the storefront and the controls for updating it.",
  },
  stack: {
    platform: ["Shopify"],
    frontend: ["Liquid", "JavaScript", "GSAP", "CSS"],
    notes:
      "Liquid reads inventory for each variant. JavaScript updates the product controls and cart drawer in place. GSAP handles the type and image reveals, with a reduced-motion option.",
  },
  features: [
    "Predictive search with product images and collection filters for availability",
    "A ring calculator that accepts finger circumference or inside diameter in millimeters",
    "Ready-to-ship sizes and production times for made-to-order pieces",
    "A pendant selector that lists compatible chains by length, thickness and price when stocked",
    "A cart drawer that keeps the selected size and price in view",
  ],
  impact: {
    summary:
      "A shopper can go from a measurement to a specific piece without leaving the product page. On the Fragmento ring, for example, a 53 mm circumference points to size 13. Selecting that size shows when it can ship.",
    highlights: [
      "Shoppers can compare the wait for different sizes before ordering.",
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
