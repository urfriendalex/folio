"use client";

import { useEffect, useState } from "react";
import styles from "./ProjectLookPicker.module.scss";

const STORAGE_KEY = "project-look-2";
/** Until glass, border and cursor got new defaults. The rest of what was chosen there still counts. */
const OLD_STORAGE_KEY = "project-look-1";

/** A `was` is how it looked before. The default is what everyone else gets. */
const GROUPS = {
  layout: { options: ["was", "words"], default: "words" },
  glass: { options: ["was", "frost", "clear"], default: "clear" },
  border: { options: ["was", "soft", "none"], default: "none" },
  motion: {
    options: ["was", "drawer", "glide", "float", "snap", "spring", "cascade", "split"],
    default: "glide",
  },
  cursor: { options: ["was", "glass"], default: "glass" },
  loading: { options: ["was", "trace"], default: "was" },
} as const;

type Group = keyof typeof GROUPS;
type Look = Record<Group, string>;

const GROUP_NAMES = Object.keys(GROUPS) as Group[];

function storedLook(): Look {
  let stored: Partial<Look> = {};
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      stored = JSON.parse(saved) as Partial<Look>;
    } else {
      const { motion, loading } = JSON.parse(window.localStorage.getItem(OLD_STORAGE_KEY) ?? "{}") as Partial<Look>;
      stored = { motion, loading };
    }
  } catch {
    /* Private windows, or something else under that name: the defaults do. */
  }
  return Object.fromEntries(
    GROUP_NAMES.map((group) => {
      const value = stored[group];
      return [group, (GROUPS[group].options as readonly string[]).includes(value ?? "") ? value : GROUPS[group].default];
    }),
  ) as Look;
}

type ProjectLookPickerProps = {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
};

/**
 * Temporary, and only on preview deployments: tries the looks of the project bar and the ways it leaves the
 * screen. Goes away, with the styles that were not chosen, once one of each is.
 */
export function ProjectLookPicker({ loading, onLoadingChange }: ProjectLookPickerProps) {
  /* Only ever rendered in the browser. */
  const [look, setLook] = useState<Look>(storedLook);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const { dataset } = document.documentElement;
    for (const group of GROUP_NAMES) dataset[`try${group}`] = look[group];
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(look));
    } catch {
      /* The choice lasts as long as the page. */
    }
    return () => {
      for (const group of GROUP_NAMES) delete dataset[`try${group}`];
    };
  }, [look]);

  /* The gallery keeps an opened item clear of its buttons, whose size may just have changed. */
  useEffect(() => {
    window.dispatchEvent(new Event("resize"));
  }, [look.layout]);

  return (
    <div className={styles.picker} data-look-picker>
      <button type="button" className={styles.option} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "close" : "look"}
      </button>
      {open ? (
        <div className={styles.groups}>
          {GROUP_NAMES.map((group) => (
            <div key={group} className={styles.group} role="group" aria-label={group}>
              <span className={styles.name}>{group}</span>
              <div className={styles.options}>
                {GROUPS[group].options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className={styles.option}
                    aria-pressed={look[group] === option}
                    onClick={() => {
                      setLook({ ...look, [group]: option });
                      /* It comes and goes too fast to choose by. */
                      if (group === "loading") onLoadingChange(true);
                    }}
                  >
                    {option}
                  </button>
                ))}
                {group === "loading" && loading ? (
                  <button type="button" className={styles.option} onClick={() => onLoadingChange(false)}>
                    [stop]
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
