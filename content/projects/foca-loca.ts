import { generatedProjectMedia } from "./generated-media";
import type { ProjectEntry } from "./types";

export const focaLocaProject: ProjectEntry = {
  slug: "foca-loca",
  orderIndex: 13,
  title: "FOCA LOCA",
  cardDescriptor: "WEBSITE + ONLINE ORDERING",
  categories: ["business", "ecommerce"],
  descriptor: "Shopify storefront and online ordering for a Brussels focaccia shop",
  year: "2026",
  lastModified: "2026-12-17",
  role: "Design + Shopify Development",
  technologies: ["Shopify", "Liquid", "JavaScript", "CSS"],
  shortDescription:
    "Shopify storefront for lunch pickup and office catering in Brussels. Pickup is ready in 30 minutes, and catering takes 48 hours' notice.",
  description:
    "Foca Loca is a husband-and-wife focaccia shop on Rue Royale in Brussels. One small kitchen sells two ways: lunch that's ready in 30 minutes, and catering that needs 48 hours' notice, a minimum order and delivery. Shopify doesn't tell the two apart on its own, so I built a store that does.",
  overview:
    "The cart knows the kitchen's hours. It offers the next open slot based on opening times, notice and closed days, then puts the chosen time on the order and in the staff email. It also knows that \"sold out today\" isn't the same as sold out. When today's focaccia runs out, the cart offers the next open day instead of turning the customer away.",
  roleSummary:
    "I designed the storefront and built it on Shopify's Savor theme: the film-led homepage, the menu, the private event page and the order emails. The ordering rules are custom Liquid and JavaScript in the cart. The online menu follows the printed one in the shop.",
  client: {
    name: "Foca Loca",
    type: "Focaccia shop and catering",
    industry: "Food",
  },
  collaboration: {
    team: "Design and development",
    withClient: true,
    details:
      "The logo and packaging came from a brand designer. The owners supplied their story and the details of the event space.",
  },
  stack: {
    platform: ["Shopify Online Store 2.0"],
    frontend: ["Liquid", "JavaScript", "CSS"],
    notes:
      "Opening hours, holidays and notice periods are Shopify settings. Liquid and JavaScript turn them into the times a customer can pick. Payment stays in Shopify's own checkout.",
  },
  features: [
    "Pickup and catering handled as two separate kinds of order",
    "Orders up to six months ahead",
    "A catering set-up fee that follows the size of the order",
    "An event planner that stops at the room's limits: 36 seated, 60 standing",
    "Menu prices, allergens and daily availability",
    "Liquid sections the shop team can edit",
  ],
  impact: {
    summary:
      "The owners run the shop themselves. Products, prices, stock, opening hours, holidays and notice periods all change in Shopify, and an illustrated guide covers each step.",
    highlights: [],
  },
  tags: ["Shopify", "Liquid", "Restaurant", "Click & Collect", "Catering", "E-commerce"],
  links: [{ label: "Live Site", url: "https://foca-loca.com/" }],
  ...generatedProjectMedia["foca-loca"],
};
