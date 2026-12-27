"use client";

import { useMemo, type CSSProperties } from "react";
import { BookingButtonAscii } from "@/components/layout/Footer/BookingButtonAscii";
import { GlitchText } from "@/components/motion/GlitchText/GlitchText";
import { RevealLines } from "@/components/motion/RevealLines/RevealLines";
import type { ProjectEntry } from "@/content/projects/types";
import {
  buildProjectOverlayOffsets,
  formatProjectClient,
  formatProjectCollaboration,
  formatProjectStack,
} from "@/lib/projectOverlaySequence";
import styles from "./ProjectFullInfoOverlay.module.scss";
import { useProjectOverviewReveal } from "./useProjectOverviewReveal";

/** About-style masked reveal, compressed for the denser project sheet. Keep in sync with `--project-overlay-step` in SCSS. */
const PROJECT_OVERLAY_REVEAL_STEP_MS = 10;

type ProjectFullInfoOverlayProps = {
  project: ProjectEntry;
  contentVisible: boolean;
};

/** Dash list — each row uses the shared line stagger (plain `<li>` was always visible). */
function OverlayBulletList({
  items,
  keyPrefix,
  get,
  total,
  visible,
}: {
  items: string[];
  keyPrefix: "resp" | "feat" | "impactH";
  get: (key: string) => number;
  total: number;
  visible: boolean;
}) {
  if (items.length === 0) {
    return null;
  }

  return (
    <ul className={styles.detailList}>
      {items.map((text, index) => (
        <RevealLines
          key={`${keyPrefix}-${index}-${text}`}
          as="li"
          className={styles.detailListItem}
          text={`– ${text}`}
          offset={get(`${keyPrefix}${index}`)}
          stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
          total={total}
          visible={visible}
        />
      ))}
    </ul>
  );
}

export function ProjectFullInfoOverlay({ project, contentVisible }: ProjectFullInfoOverlayProps) {
  const rootRef = useProjectOverviewReveal(contentVisible);
  const { total, get } = useMemo(() => buildProjectOverlayOffsets(project), [project]);
  const techLine = project.technologies.join(", ");

  const linkList = project.links && project.links.length > 0 ? project.links : [];

  return (
    <div ref={rootRef} className={styles.root} data-content-visible={contentVisible}>
      <header className={styles.header}>
        <RevealLines
          as="h2"
          className={styles.title}
          text={project.title}
          measureLines={false}
          offset={get("title")}
          stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
          total={total}
          visible={contentVisible}
        />
      </header>

      <div className={styles.bodyScroll} data-lenis-prevent="" data-project-reveal-scroll>
        <RevealLines
          as="p"
          className={`${styles.descriptor} ${styles.scrollDescriptor}`}
          text={project.descriptor}
          offset={get("descriptor")}
          stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
          total={total}
          visible={contentVisible}
        />
        <div className={styles.sheetLayout}>
          <div className={styles.sheetIntro}>
            <RevealLines
              as="p"
              className={`${styles.lead} ${styles.leadDesktop}`}
              text={project.description}
              offset={get("lead")}
              stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
              total={total}
              visible={contentVisible}
            />

            {project.overview?.trim() ? (
              <section className={styles.extra} aria-label="Overview">
                <RevealLines
                  as="p"
                  className={`section-label ${styles.extraLabel}`}
                  text="Overview"
                  measureLines={false}
                  offset={get("overviewL")}
                  stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                  total={total}
                  visible={contentVisible}
                />
                <RevealLines
                  as="p"
                  className={`${styles.extraBody} ${styles.overviewDesktop}`}
                  text={project.overview.trim()}
                  offset={get("overviewBody")}
                  stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                  total={total}
                  visible={contentVisible}
                />
              </section>
            ) : null}
            {project.client ? (
              <section className={styles.extra} aria-label="Client">
                <RevealLines
                  as="p"
                  className={`section-label ${styles.extraLabel}`}
                  text="Client"
                  measureLines={false}
                  offset={get("clientL")}
                  stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                  total={total}
                  visible={contentVisible}
                />
                <RevealLines
                  as="p"
                  className={`${styles.extraBody} ${styles.proseDesktop}`}
                  text={formatProjectClient(project.client)}
                  offset={get("clientBody")}
                  stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                  total={total}
                  visible={contentVisible}
                />
              </section>
            ) : null}
            {project.collaboration ? (
              <section className={styles.extra} aria-label="Collaboration">
                <RevealLines
                  as="p"
                  className={`section-label ${styles.extraLabel}`}
                  text="Collaboration"
                  measureLines={false}
                  offset={get("collabL")}
                  stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                  total={total}
                  visible={contentVisible}
                />
                <RevealLines
                  as="p"
                  className={`${styles.extraBody} ${styles.proseDesktop}`}
                  text={formatProjectCollaboration(project.collaboration)}
                  offset={get("collabBody")}
                  stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                  total={total}
                  visible={contentVisible}
                />
              </section>
            ) : null}
            {project.tags?.length ? (
              <section className={styles.extra} aria-label="Tags">
                <RevealLines
                  as="p"
                  className={`section-label ${styles.extraLabel}`}
                  text="Tags"
                  measureLines={false}
                  offset={get("tagsL")}
                  stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                  total={total}
                  visible={contentVisible}
                />
                <div className={styles.tagPills}>
                  {project.tags.map((tag, i) => (
                    <span
                      key={`${tag}-${i}`}
                      className={styles.tagPill}
                      data-project-reveal
                      style={
                        {
                          "--tag-token-index": get(`tag${i}`),
                        } as CSSProperties
                      }
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          <div className={styles.sheetBody}>
            <div className={styles.executionColumn}>
              {project.roleSummary?.trim() ? (
                <section className={styles.extra} aria-label="Role detail">
                  <RevealLines
                    as="p"
                    className={`section-label ${styles.extraLabel}`}
                    text="Summary"
                    measureLines={false}
                    offset={get("roleDetailL")}
                    stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                    total={total}
                    visible={contentVisible}
                  />
                  <RevealLines
                    as="p"
                    className={`${styles.extraBody} ${styles.proseDesktop}`}
                    text={project.roleSummary.trim()}
                    offset={get("roleDetailV")}
                    stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                    total={total}
                    visible={contentVisible}
                  />
                </section>
              ) : null}
              {project.responsibilities?.length ? (
                <section className={styles.extra} aria-label="Responsibilities">
                  <RevealLines
                    as="p"
                    className={`section-label ${styles.extraLabel}`}
                    text="Responsibilities"
                    measureLines={false}
                    offset={get("respL")}
                    stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                    total={total}
                    visible={contentVisible}
                  />
                  <OverlayBulletList
                    items={project.responsibilities}
                    keyPrefix="resp"
                    get={get}
                    total={total}
                    visible={contentVisible}
                  />
                </section>
              ) : null}
              {project.stack ? (
                <section className={styles.extra} aria-label="Stack">
                  <RevealLines
                    as="p"
                    className={`section-label ${styles.extraLabel}`}
                    text="Stack"
                    measureLines={false}
                    offset={get("stackL")}
                    stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                    total={total}
                    visible={contentVisible}
                  />
                  <RevealLines
                    as="p"
                    className={`${styles.extraBody} ${styles.proseDesktop}`}
                    text={formatProjectStack(project.stack)}
                    offset={get("stackBody")}
                    stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                    total={total}
                    visible={contentVisible}
                  />
                </section>
              ) : null}
            </div>
            <div className={styles.resultsColumn}>
              {project.features?.length ? (
                <section className={styles.extra} aria-label="Features">
                  <RevealLines
                    as="p"
                    className={`section-label ${styles.extraLabel}`}
                    text="Features"
                    measureLines={false}
                    offset={get("featL")}
                    stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                    total={total}
                    visible={contentVisible}
                  />
                  <OverlayBulletList
                    items={project.features}
                    keyPrefix="feat"
                    get={get}
                    total={total}
                    visible={contentVisible}
                  />
                </section>
              ) : null}
              {project.impact ? (
                <section className={styles.extra} aria-label="Impact">
                  <RevealLines
                    as="p"
                    className={`section-label ${styles.extraLabel}`}
                    text="Impact"
                    measureLines={false}
                    offset={get("impactL")}
                    stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                    total={total}
                    visible={contentVisible}
                  />
                  <RevealLines
                    as="p"
                    className={`${styles.extraBody} ${styles.proseDesktop}`}
                    text={project.impact.summary}
                    offset={get("impactSum")}
                    stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                    total={total}
                    visible={contentVisible}
                  />
                  {project.impact.highlights?.length ? (
                    <OverlayBulletList
                      items={project.impact.highlights}
                      keyPrefix="impactH"
                      get={get}
                      total={total}
                      visible={contentVisible}
                    />
                  ) : null}
                </section>
              ) : null}
            </div>
          </div>

          <aside className={styles.sheetAside} aria-label="Project meta">
            <dl className={styles.meta}>
              <div className={styles.metaRow}>
                <div className={styles.metaCell}>
                  <RevealLines
                    as="dt"
                    className={`section-label ${styles.metaTitle}`}
                    text="Role"
                    measureLines={false}
                    offset={get("roleL")}
                    stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                    total={total}
                    visible={contentVisible}
                  />
                  <RevealLines
                    as="dd"
                    className={styles.metaValue}
                    text={project.role}
                    measureLines={false}
                    offset={get("roleV")}
                    stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                    total={total}
                    visible={contentVisible}
                  />
                </div>
                <div className={styles.metaCell}>
                  <RevealLines
                    as="dt"
                    className={`section-label ${styles.metaTitle}`}
                    text="Year"
                    measureLines={false}
                    offset={get("yearL")}
                    stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                    total={total}
                    visible={contentVisible}
                  />
                  <RevealLines
                    as="dd"
                    className={styles.metaValue}
                    text={project.year}
                    measureLines={false}
                    offset={get("yearV")}
                    stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                    total={total}
                    visible={contentVisible}
                  />
                </div>
                <div className={styles.metaCell}>
                  <RevealLines
                    as="dt"
                    className={`section-label ${styles.metaTitle}`}
                    text="Technologies"
                    measureLines={false}
                    offset={get("techL")}
                    stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                    total={total}
                    visible={contentVisible}
                  />
                  <RevealLines
                    as="dd"
                    className={styles.metaValue}
                    text={techLine}
                    offset={get("techV")}
                    stepMs={PROJECT_OVERLAY_REVEAL_STEP_MS}
                    total={total}
                    visible={contentVisible}
                  />
                </div>
              </div>
            </dl>

            {linkList.length > 0 ? (
              <div className={styles.asideLinks} role="group" aria-label="External links">
                {linkList.map((link, i) => (
                  <a
                    key={`${link.url}-${link.label}`}
                    href={link.url}
                    className={styles.visitSiteLink}
                    data-project-reveal
                    data-visible={contentVisible}
                    aria-label={`${link.label} (opens in a new tab)`}
                    style={
                      {
                        "--link-token-index": get(`link${i}`),
                      } as CSSProperties
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    <BookingButtonAscii
                      className={styles.visitSiteField}
                      accent="--signal-color"
                      clearance="text"
                      quietQuery="(max-width: 48rem)"
                      directional
                      glitch
                    />
                    <GlitchText className={styles.visitSiteLabel} text={link.label} seed={51 + i * 7} />
                    <GlitchText className={styles.visitSiteArrow} text="↗" seed={54 + i * 7} />
                  </a>
                ))}
              </div>
            ) : null}
          </aside>
        </div>
      </div>
    </div>
  );
}
