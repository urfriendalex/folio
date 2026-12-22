import type { ProjectEntry } from "./types";
import { generatedProjectMedia } from "./generated-media";

export const studioIskraProject: ProjectEntry = {
  slug: "studio-iskra",
  orderIndex: 14,
  title: "STUDIO ISKRA",
  cardDescriptor: "PHOTO STUDIO",
  categories: ["business"],
  descriptor: "Warsaw photo studio website with online booking",
  year: "2025",
  lastModified: "2026-12-17",
  role: "Design + Development",
  technologies: ["Framer", "React", "JavaScript", "CSS"],
  shortDescription:
    "Framer website for Studio Iskra, a Warsaw photo studio with two rooms to rent, with a custom React gallery and online booking.",
  description:
    "Studio Iskra rents out two rooms in Warsaw for photo shoots. Before booking, people want to know what a room looks like, what lights it has, when it's free and what it costs. The site answers all of that on one page, in Polish.",
  overview:
    "Pick a date, a length and a room, and the page shows the open hours with their prices. That part runs on Bookla, a booking service I fitted into the page. A single switch swaps the photos and details between the Big Studio and the smaller Paris Room.",
  roleSummary:
    "I designed the studio's website, built it in Framer and wrote custom React where Framer stopped short. The main piece is the gallery, a grid of mixed sizes with a full-screen viewer. Its photos and layout can be changed in Framer without code.",
  client: {
    name: "Studio Iskra",
    type: "Photo studio for hire",
    industry: "Photography",
  },
  collaboration: {
    team: "Solo",
    withClient: true,
  },
  stack: {
    platform: ["Framer", "Bookla"],
    frontend: ["React", "JavaScript", "CSS"],
    notes: "The layout lives in Framer. The gallery is custom React, because the grid needed more control.",
  },
  features: [
    "Open hours and prices by date, length and room",
    "A ring of room photos around the studio's name and the booking button",
    "Equipment, questions and directions on the same page",
    "Custom React gallery with a full-screen viewer",
  ],
  tags: ["Framer", "React", "Booking", "Photo Studio", "Custom Components"],
  links: [{ label: "Live Site", url: "https://studioiskra.eu" }],
  ...generatedProjectMedia["studio-iskra"],
};
