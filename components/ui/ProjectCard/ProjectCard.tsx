import { ProjectMedia } from "@/components/media/ProjectMedia/ProjectMedia";
import { ScrollReveal } from "@/components/motion/ScrollReveal/ScrollReveal";
import { IntentPrefetchLink } from "@/components/navigation/IntentPrefetchLink";
import type { UseRevealOnViewOptions } from "@/components/motion/shared/useRevealOnView";
import type { ProjectSummary } from "@/content/projects/types";
import { PROJECT_CARD_IMAGE_SIZES, thumbnailToMediaSlot } from "@/lib/projectMedia";
import { ExploreMediaLink } from "./ExploreMediaLink";
import styles from "./ProjectCard.module.scss";

/** Looser than `useRevealOnView` defaults: no bottom inset, any intersection ratio fires. */
const projectCardRevealOptions = {
  rootMargin: "0px",
  threshold: 0,
} as const;

type ProjectCardProps = {
  project: ProjectSummary;
  index: number;
  immediate?: boolean;
  visible?: boolean;
  staggerIndexOffset?: number;
  /** Overrides default card observer tuning (e.g. Work rootMargin/threshold). */
  revealOptions?: UseRevealOnViewOptions;
  cardRef?: (node: HTMLElement | null) => void;
  /** `preload` is opt-in — home Work shares the first viewport with the hero. */
  imagePreload?: boolean;
  loading?: "eager" | "lazy";
  sizes?: string;
  /** See `ProjectMedia`: `whenSeen` where the cards sit below the first screen (home Work). */
  videoPreload?: "auto" | "whenSeen";
};

function VisitArrowIcon() {
  return (
    <svg className={styles.visitIcon} viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M4.1 3.15h4.75V7.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <path
        d="M3.15 8.85 7.86 4.14"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="square"
      />
    </svg>
  );
}

export function ProjectCard({
  project,
  index,
  immediate = false,
  visible,
  staggerIndexOffset = 0,
  revealOptions,
  cardRef,
  imagePreload = false,
  loading = index < 2 ? "eager" : "lazy",
  sizes = PROJECT_CARD_IMAGE_SIZES,
  videoPreload,
}: ProjectCardProps) {
  const projectHref = `/projects/${project.slug}`;
  const externalUrl = project.links?.[0]?.url;
  const thumbnailMedia = thumbnailToMediaSlot(project.thumbnail);
  const displayTitle = `${project.title} | ${project.cardDescriptor}`;

  return (
    <ScrollReveal
      immediate={immediate}
      visible={visible}
      revealOptions={revealOptions ?? projectCardRevealOptions}
      staggerIndex={staggerIndexOffset + index}
      staggerStepMs={72}
    >
      <article className={styles.card} ref={cardRef} data-gallery-flight-card={project.slug}>
        <ExploreMediaLink href={projectHref} ariaLabel={`${project.title}, explore project`}>
          <ProjectMedia
            media={thumbnailMedia}
            alt={`${project.title} project preview`}
            className={styles.mediaAsset}
            fill
            fit="cover"
            sizes={sizes}
            imagePreload={imagePreload}
            loading={loading}
            videoPreload={videoPreload}
          />
        </ExploreMediaLink>
        <footer className={styles.meta}>
          <div className={styles.titleRow}>
            <div className={styles.titleCluster}>
              <h3 className={styles.title} aria-label={displayTitle}>
                <IntentPrefetchLink href={projectHref} className={styles.titleLink} nativeNavigation>
                  <span className={styles.titlePrimary} data-view-morph-title="">{project.title}</span>
                  <span className={styles.titleSeparator} data-work-morph-rest="" aria-hidden="true">
                    |
                  </span>
                  <span className={styles.titleSecondary} data-work-morph-rest="">
                    {project.cardDescriptor}
                  </span>
                </IntentPrefetchLink>
              </h3>
              {externalUrl ? (
                <a
                  href={externalUrl}
                  className={styles.visit}
                  data-work-morph-rest=""
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Visit ${project.title} (opens in a new tab)`}
                >
                  <span className={styles.visitIconSlot} aria-hidden="true">
                    <VisitArrowIcon />
                  </span>
                  <span className={styles.visitWordClip}>
                    <span className={styles.visitWord}>visit</span>
                  </span>
                </a>
              ) : null}
            </div>
            <span className={styles.year} data-work-morph-rest="">
              {project.year}
            </span>
          </div>
        </footer>
      </article>
    </ScrollReveal>
  );
}
