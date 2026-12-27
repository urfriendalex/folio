export type ProjectClient = {
  name: string;
  type?: string;
  industry?: string;
};

export type ProjectCollaboration = {
  team: string;
  withClient?: boolean;
  details?: string;
};

export type ProjectStack = {
  platform: string[];
  frontend?: string[];
  notes?: string;
};

export type ProjectImpact = {
  summary: string;
  highlights: string[];
};

export type ProjectLink = {
  label: string;
  url: string;
};

export type ProjectThumbnailVariant = {
  poster: string;
  video?: string;
  width: number;
  height: number;
  /** 4×4 PNG data URI of the poster (`media-tones.ts`), stretched under the loading grid. */
  tone?: string;
};

export type ProjectMediaAsset = {
  src: string;
  poster?: string;
  width: number;
  height: number;
  /** 4×4 PNG data URI of the image/poster (`media-tones.ts`), stretched under the loading grid. */
  tone?: string;
};

export type ProjectThumbnail = {
  desktop: ProjectThumbnailVariant;
  mobile?: ProjectThumbnailVariant;
};

export type ProjectMediaSlot = {
  kind: "image" | "video";
  desktop: ProjectMediaAsset;
  mobile?: ProjectMediaAsset;
  alt?: string;
  loop?: boolean;
  /** Lower sorts first. Prefer `projectMediaOrderIndexBySlug` in `project-media-order.ts` so order survives `pnpm generate:project-media`. */
  orderIndex?: number;
};

/** The kind of site, never the client's industry: a café and a photo studio are both `business`. */
export type ProjectCategory = "ecommerce" | "business" | "portfolio";

export type ProjectEntry = {
  slug: string;
  /** Lower sorts first; change only this to reorder listings and prev/next navigation. */
  orderIndex: number;
  title: string;
  /** What it is in two to four words, shown beside the title on cards and used in the page title
      ("… Case Study"). This is where the industry goes. */
  cardDescriptor: string;
  /** What a hiring visitor wants built. Drives the Work index filter. Use two only when both
      are true (Foca Loca is a business site that takes orders). Leave it empty for work that fits no
      filter (Axiros): it still shows under All. */
  categories: ProjectCategory[];
  /** One line: what it is, for whom, where. Shown in the Work list and the project toolbar. */
  descriptor: string;
  year: string;
  /** Date of the last substantive case-study update, in YYYY-MM-DD format. */
  lastModified: string;
  role: string;
  technologies: string[];
  /** Lead paragraph: who the client is and what they needed. */
  description: string;
  thumbnail: ProjectThumbnail;
  media: ProjectMediaSlot[];
  /** Search and share description. Up to 160 characters, and it has to make sense alone. */
  shortDescription?: string;
  /** The one or two decisions that make this project different, and why. */
  overview?: string;
  /** Shown as "My part". What I did myself; credit anyone else. */
  roleSummary?: string;
  responsibilities?: string[];
  client?: ProjectClient;
  collaboration?: ProjectCollaboration;
  stack?: ProjectStack;
  features?: string[];
  /** Shown as "Outcome". What the client can do now. Leave it out when there is nothing to point to. */
  impact?: ProjectImpact;
  tags?: string[];
  links?: ProjectLink[];
};

/** What listings read (Work index, home Work, cards). Pages send only this to the browser: a full
    entry carries the whole gallery, which a listing never shows. */
export type ProjectSummary = Pick<
  ProjectEntry,
  "slug" | "title" | "cardDescriptor" | "categories" | "descriptor" | "year" | "thumbnail" | "links"
>;

/** Previous / next on a project page: a link and its label. */
export type ProjectSiblingLink = Pick<ProjectEntry, "slug" | "title">;
