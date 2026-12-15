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
  lastModified: "2026-12-13",
  role: "Web Designer & Shopify Developer",
  technologies: ["Shopify", "Liquid", "JavaScript", "CSS"],
  shortDescription:
    "A mobile-first menu, lunch pickup and catering orders for Foca Loca in Brussels.",
  description:
    "Foca Loca serves focaccia on Rue Royale in Brussels. I designed and built a Shopify storefront where customers can pick up a sandwich today or arrange lunch for the whole office next week.",
  overview:
    "On desktop, a film plays across three panels, moving from the food to the paper bag it leaves in. On a phone, a single portrait film puts the menu and ordering buttons within reach. The green menu board lets visitors scan ingredients and prices before deciding how to order. The About page slows down for photographs of the room and the people behind the counter.",
  roleSummary:
    "I adapted Shopify’s Savor theme to Foca Loca’s identity and built the ordering logic around the kitchen’s schedule. I kept Shopify’s cart and checkout, carrying the selected date, time and order notes through to the team.",
  responsibilities: [
    "Designed responsive layouts for the storefront, menu and editorial pages",
    "Built editable Liquid sections and product settings for the shop team",
    "Implemented pickup scheduling, catering minimums and delivery options",
    "Designed the private event enquiry flow and branded Shopify emails",
  ],
  client: {
    name: "Foca Loca",
    type: "Focaccia shop and catering service",
    industry: "Hospitality",
  },
  collaboration: {
    team: "Design and development",
    withClient: true,
    details:
      "Worked with the Foca Loca team to translate their menu, catering services and room capacities into choices customers could make online.",
  },
  stack: {
    platform: ["Shopify Online Store 2.0"],
    frontend: ["Liquid", "JavaScript", "CSS"],
    notes:
      "Theme settings hold opening hours and exceptions. Product data drives menu categories and availability, so staff can make daily changes in Shopify.",
  },
  features: [
    "Click & Collect dates and times that account for closures and changes to opening hours",
    "Daily sold-out labels tied to inventory",
    "Catering orders with an optional setup fee calculated from the number of focaccias",
    "An event planner that adjusts the guest limit for seated and standing gatherings",
  ],
  impact: {
    summary:
      "The shop can mark a sandwich sold out for the day while keeping it available for future orders.",
    highlights: [
      "Customers can plan an office lunch around a specific date and time.",
      "Event hosts can check how many people the room fits before sending an enquiry.",
    ],
  },
  tags: ["Shopify", "Liquid", "Restaurant", "Click & Collect", "Catering", "Ecommerce"],
  links: [{ label: "Live Site", url: "https://foca-loca.com/" }],
  ...generatedProjectMedia["foca-loca"],
};
