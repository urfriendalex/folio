import type { ProjectEntry } from "./types";
import { generatedProjectMedia } from "./generated-media";

export const lizaKarasiovaProject: ProjectEntry = {
  slug: "liza-karasiova",
  orderIndex: 12,
  title: "LIZA KARASIOVA",
  cardDescriptor: "STYLIST PORTFOLIO",
  categories: ["portfolio"],
  descriptor: "A fashion stylist’s portfolio with a campaign archive and a postcard from Warsaw",
  year: "2026",
  lastModified: "2026-12-15",
  role: "Design + Development",
  technologies: ["Next.js", "TypeScript", "GSAP", "Lenis"],
  description:
    "Liza Karasiova is a fashion stylist and content creator based in Warsaw. Her portfolio opens with a handwritten signature and closes with a pink postcard covered in lipstick kisses. In between, visitors can browse her campaigns as an editorial sequence or switch to a compact grid.",
  overview:
    "On the About page, portraits fan out as the pointer moves across them. On Contact, the same gesture lights up a field of dots. On a phone, the portraits cycle on their own and the campaign archive fits into two columns.",
  client: { name: "Liza Karasiova", industry: "Fashion styling and content creation" },
  links: [{ label: "Live Site", url: "https://lizakarasiova.com/" }],
  ...generatedProjectMedia["liza-karasiova"],
};
