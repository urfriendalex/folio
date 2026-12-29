import type { ProjectCategory, ProjectEntry } from "./types";

export type { ProjectCategory };

export type ProjectFilterId = "all" | ProjectCategory;

export const PROJECT_FILTERS: { id: ProjectFilterId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ecommerce", label: "E-commerce" },
  { id: "business", label: "Business sites" },
  { id: "portfolio", label: "Portfolios" },
];

const FILTER_ALIASES: Record<string, ProjectFilterId> = {
  all: "all",
  ecommerce: "ecommerce",
  "e-commerce": "ecommerce",
  shop: "ecommerce",
  shopify: "ecommerce",
  store: "ecommerce",
  business: "business",
  /* Former filters ("Gastro", "Studios"): shared links keep working. */
  gastro: "business",
  food: "business",
  restaurant: "business",
  hospitality: "business",
  studio: "business",
  studios: "business",
  portfolio: "portfolio",
  portfolios: "portfolio",
  creative: "portfolio",
};

export function parseProjectFilter(value: string | string[] | undefined | null): ProjectFilterId {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) {
    return "all";
  }

  return FILTER_ALIASES[raw.trim().toLowerCase()] ?? "all";
}

export function projectFilterLabel(id: ProjectFilterId) {
  return PROJECT_FILTERS.find((filter) => filter.id === id)?.label ?? "All";
}

type Categorized = Pick<ProjectEntry, "categories">;

export function filterProjectsByType<T extends Categorized>(projects: T[], filter: ProjectFilterId) {
  if (filter === "all") {
    return projects;
  }

  return projects.filter((project) => project.categories.includes(filter));
}

export function projectFilterCounts(projects: Categorized[]) {
  const counts = {
    all: projects.length,
    ecommerce: 0,
    business: 0,
    portfolio: 0,
  } satisfies Record<ProjectFilterId, number>;

  projects.forEach((project) => {
    project.categories.forEach((category) => {
      counts[category] += 1;
    });
  });

  return counts;
}
