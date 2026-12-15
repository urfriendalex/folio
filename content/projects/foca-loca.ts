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
    "A Shopify storefront for lunch pickup and office catering in Brussels.",
  description:
    "Foca Loca serves focaccia on Rue Royale in Brussels. I designed and built a Shopify storefront where customers can pick up a sandwich today or arrange lunch for the whole office next week.",
  overview:
    "The desktop homepage splits the film across three panels. On a phone, the film fills one portrait frame, with the menu and order buttons just below the wordmark. I kept the green menu board simple so someone in the lunch queue can scan fillings and prices at a glance.",
  roleSummary:
    "I customised Shopify’s Savor theme around the kitchen’s two schedules. Someone ordering lunch can take the earliest pickup slot. A catering order needs more notice. I built those rules into the cart and kept Shopify’s native checkout.",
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
      "The Foca Loca team explained how they handle group bookings. I used their room layouts and guest limits to design the enquiry form.",
  },
  stack: {
    platform: ["Shopify Online Store 2.0"],
    frontend: ["Liquid", "JavaScript", "CSS"],
    notes:
      "Staff edit opening hours and holiday closures in Shopify. Liquid renders the available options, and JavaScript updates the times when a customer changes the date.",
  },
  features: [
    "Earliest available pickup or a later time chosen by the customer",
    "Menu prices, allergen details and daily availability",
    "Catering orders with an optional setup fee calculated from the number of focaccias",
    "A guest slider that stops at 36 for a seated meal and 60 for a standing reception",
  ],
  impact: {
    summary:
      "When one sandwich sells out, Shopify closes today’s pickup slots for orders containing it. Customers can still order it for the next service.",
    highlights: [
      "The kitchen sees the requested date and time on the order and in the notification email.",
      "Changing the size of a catering order also updates the setup price in the cart.",
    ],
  },
  tags: ["Shopify", "Liquid", "Restaurant", "Click & Collect", "Catering", "Ecommerce"],
  links: [{ label: "Live Site", url: "https://foca-loca.com/" }],
  ...generatedProjectMedia["foca-loca"],
};
