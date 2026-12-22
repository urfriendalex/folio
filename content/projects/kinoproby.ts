import type { ProjectEntry } from "./types";
import { generatedProjectMedia } from "./generated-media";

export const kinoprobyProject: ProjectEntry = {
  slug: "kinoproby",
  orderIndex: 9,
  title: "KINOPROBY",
  cardDescriptor: "PRODUCTION PORTFOLIO",
  categories: ["portfolio"],
  descriptor: "Website for a production studio and creative duo in Paris",
  year: "2019",
  lastModified: "2026-12-17",
  role: "Design + Development",
  technologies: ["Tilda", "HTML", "CSS", "JavaScript", "GSAP"],
  shortDescription:
    "Portfolio for Kinoproby, a photo and film production duo in Paris. Built on Tilda with custom code in 2019, and still online.",
  description:
    "Kinoproby is Olga Romashova and Evgenij Romashov, who make fashion films, commercials, music clips and photography in Paris. They also make films of their own. The site keeps the two apart, so a brand looking for commercial work finds it straight away.",
  overview:
    "Their own series each get a page. Metro, for one, is a set of short films that look as if they were caught on a CCTV camera in the Paris metro. The whole site opens the same way: the name types itself out in yellow on black, then fades into film.",
  roleSummary:
    "I designed the portfolio and built it on Tilda, so its pages can be edited without code. On top of that I wrote the typed loader, the slide-in menu and the restyled sliders.",
  client: {
    name: "Kinoproby",
    type: "Photo and film production duo",
    industry: "Fashion and film",
  },
  collaboration: {
    team: "Solo",
    withClient: true,
  },
  stack: {
    platform: ["Tilda"],
    frontend: ["HTML", "CSS", "JavaScript", "GSAP"],
    notes: "The loader, menu and sliders are custom HTML, CSS and JavaScript on top of Tilda.",
  },
  features: [
    "Separate sections for commercial work, photography and personal series",
    "A typed-title loader that skips itself once you're inside the site",
    "Sliders with captions on hover",
  ],
  impact: {
    summary: "The same structure and loader are still in use today.",
    highlights: [],
  },
  tags: ["Portfolio", "Film", "Photography", "Tilda", "Custom Code", "JavaScript"],
  links: [{ label: "Live Site", url: "https://kino-proby.com" }],
  ...generatedProjectMedia["kinoproby"],
};
