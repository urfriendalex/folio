import type { ProjectEntry } from "./types";
import { generatedProjectMedia } from "./generated-media";

export const ohgotmiProject: ProjectEntry = {
  slug: "ohgotmi",
  orderIndex: 6,
  title: "OHGOTMI",
  cardDescriptor: "FILM + PHOTO PORTFOLIO",
  categories: ["portfolio"],
  descriptor: "Film and photography portfolio in Framer with custom React",
  year: "2026",
  lastModified: "2026-12-17",
  role: "Design + Development",
  technologies: ["Framer", "React", "TypeScript", "CSS"],
  shortDescription:
    "Portfolio for OHGOTMI, who makes music videos, short promo films and photography in Warsaw. Built in Framer with custom React.",
  description:
    "OHGOTMI makes music videos, short promo films and photography in Warsaw. The films come first. The homepage opens on moving footage from four projects, and each film has a page with the full video and a run of clips from it.",
  overview:
    "The smaller pages carry the same look. A fan of film stills turns behind the contact form, and the 404 page is a rotating tunnel of type.",
  roleSummary:
    "I designed the portfolio, built it in Framer and wrote React components for the parts Framer couldn't do. Two of them are the blurred opening, which can remember that you've already seen it, and the footer name, whose letters blur under the cursor.",
  client: {
    name: "OHGOTMI",
    type: "Music videos, film and photography",
    industry: "Film and music",
  },
  collaboration: {
    team: "Solo",
    withClient: true,
  },
  stack: {
    platform: ["Framer"],
    frontend: ["React", "TypeScript", "CSS"],
    notes: "The custom components have their own settings in Framer's panel, so they can be adjusted without code.",
  },
  features: [
    "A homepage that steps through four films",
    "A page for each film, with the full video and clips",
    "Separate video and photo sections",
  ],
  tags: ["Framer", "React", "Portfolio", "Creative Development", "Film", "Music Video", "Photography"],
  links: [{ label: "Live Site", url: "https://ohgotmi.com" }],
  ...generatedProjectMedia["ohgotmi"],
};
