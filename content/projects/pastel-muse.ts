import type { ProjectEntry } from "./types";
import { generatedProjectMedia } from "./generated-media";

export const pastelMuseProject: ProjectEntry = {
  slug: "pastel-muse",
  orderIndex: 4,
  title: "PHOTO DAY EXPERIENCE",
  cardDescriptor: "EVENT WEBSITE SERIES",
  categories: ["business"],
  descriptor: "Website series for three photo-day events in Warsaw",
  year: "2026",
  lastModified: "2026-12-17",
  role: "Design + Development",
  technologies: ["Next.js", "TypeScript", "GSAP", "CSS"],
  shortDescription:
    "Three event sites for stylist Liza Karasiova's photo days in Warsaw, with one shared base, three identities and a short sign-up form.",
  description:
    "A photo day is a small event where each guest gets styling, makeup, a shoot and finished photos. Stylist Liza Karasiova organised three of them in 2026. Each site had to explain the idea, the price and what was included, then take requests for a limited number of places.",
  overview:
    "The three sites share a structure and a sign-up, but each looks like its own event. Pastel Muse has a bold cyan title, Blooming Diva has rose script on off-white, and Wild Grace has warmer colours and a picnic. Once Pastel Muse was over, its site turned into a gallery of the results and pointed people to the next date.",
  roleSummary:
    "I designed and built all three event websites in Next.js, including the sign-up. Guests left a name, an email and an Instagram handle, with no account to create. Each request reached the team by email and Telegram at once.",
  client: {
    name: "Liza Karasiova",
    type: "Photo days for small groups",
    industry: "Photography and events",
  },
  collaboration: {
    team: "Solo",
    withClient: true,
    details: "Liza Karasiova styled the guests and Lina Tsapova photographed them.",
  },
  stack: {
    platform: ["Next.js", "Vercel"],
    frontend: ["TypeScript", "GSAP", "CSS"],
    notes:
      "GSAP runs the preloader, the scroll motion and the text reveals. Sign-ups go out through Resend for email and a Telegram bot for chat.",
  },
  features: [
    "One base reused for three events",
    "Galleries on Blooming Diva and Wild Grace where you set how many photos fit in a row",
    "Photos that enlarge in place",
    "Branded GSAP preloader and scroll-linked reveals",
  ],
  impact: {
    summary: "Pastel Muse is still online as a gallery of 29 photos from the day.",
    highlights: [],
  },
  tags: ["Next.js", "GSAP", "Frontend", "Animation", "Events", "Photography", "Gallery"],
  links: [
    { label: "Pastel Muse", url: "https://pastelmuse.lizakarasiova.com/" },
    { label: "Blooming Diva", url: "https://bloomingdiva.lizakarasiova.com/" },
    { label: "Wild Grace", url: "https://wildgrace.lizakarasiova.com/" },
  ],
  ...generatedProjectMedia["pastel-muse"],
};
