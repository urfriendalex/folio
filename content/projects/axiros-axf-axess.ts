import type { ProjectEntry } from "./types";
import { generatedProjectMedia } from "./generated-media";

export const axirosAxfAxessProject: ProjectEntry = {
  slug: "axiros-axf-axess",
  orderIndex: 11,
  title: "AXIROS: AXF / AXESS",
  cardDescriptor: "ENTERPRISE WEB PLATFORM",
  categories: [],
  descriptor: "Telecom device-management platform: AXF framework and component library, plus AXESS",
  year: "2020–Now",
  lastModified: "2026-12-17",
  role: "Lead UI Engineer · Frontend Architect",
  technologies: ["JavaScript", "SCSS", "Handlebars", "Vite"],
  shortDescription:
    "Frontend architecture for AXESS, a telecom device-management platform, and AXF, the JavaScript framework and component library behind it.",
  description:
    "When your internet provider fixes your router without sending anyone round, it's using software like AXESS. Support staff and administrators use it to set up, update and troubleshoot the devices in customers' homes. I lead the frontend of AXESS and of AXF, the framework it's built on.",
  overview:
    "AXF is the JavaScript framework and component library: routing, layouts, tables, forms, role-based access (RBAC) and themes that more than one Axiros product uses. Screens are described in JSON, so a new one starts from parts that already work. An edit mode lets teams rearrange a page in the browser.",
  roleSummary:
    "I've worked on both since 2020. I set the frontend architecture and technical direction, write code and mentor the other frontend developers. I work closely with design and backend.",
  collaboration: {
    team: "Frontend (lead)",
    withClient: false,
    details: "With Axiros backend engineers, and Airnauts on design.",
  },
  stack: {
    platform: ["AXF", "AXESS"],
    frontend: ["JavaScript", "SCSS", "Handlebars", "Vite"],
    notes:
      "Live device data arrives over websockets and polling. Product code plugs into AXF and stays separate from it.",
  },
  features: [
    "RBAC: screens that change with each user's role",
    "Live device data, with search, filters and grouped tables",
    "Runtime theming with CSS variables, in light, dark and colour",
    "An interface in several languages",
  ],
  tags: [
    "Frontend Architecture",
    "Design System",
    "Framework",
    "Component Library",
    "Dashboard",
    "Telecom",
    "RBAC",
    "Real-time",
  ],
  ...generatedProjectMedia["axiros-axf-axess"],
};
