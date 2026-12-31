"use client";

import { useCallback, useEffect, useState } from "react";
import { addDays, readClock, type CalSlotMap } from "./bookingTime";

export type CalLocation = {
  type?: string;
  integration?: string;
  link?: string;
  address?: string;
  public?: boolean;
};

export type CalEventType = {
  id: number;
  lengthInMinutes: number;
  bookingUrl: string;
  locations: CalLocation[];
};

type CalOverview = {
  profileUrl: string;
  eventTypes: CalEventType[];
  defaultEventTypeId: number | null;
};

type Loadable<T> = { status: "loading" } | { status: "ready"; data: T } | { status: "error" };

const LOADING = { status: "loading" } as const;
const FAILED = { status: "error" } as const;

/** Slots arrive in two halves: the first is usually enough to book from, the second lets the months run on. */
const WINDOW_DAYS = 45;
const WINDOWS = 2;

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, cache: "no-store" });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return (await response.json()) as T;
}

/** Calls `onSlots` as soon as there is something to pick, and once more when the whole period is in. */
async function loadSlots(
  eventTypeId: number,
  timeZone: string,
  onSlots: (slots: CalSlotMap) => void,
  signal?: AbortSignal,
) {
  const today = readClock(Date.now(), timeZone).dayKey;
  let slots: CalSlotMap = {};

  for (let index = 0; index < WINDOWS; index++) {
    const start = addDays(today, index * WINDOW_DAYS);
    const query = new URLSearchParams({
      eventTypeId: String(eventTypeId),
      start,
      end: addDays(start, WINDOW_DAYS - 1),
      timeZone,
    });

    try {
      const payload = await getJson<{ slots: CalSlotMap }>(`/api/cal/booking/slots?${query}`, signal);
      slots = { ...slots, ...payload.slots };
    } catch (error) {
      // The nearer weeks are already on screen; losing the later ones is not worth an error.
      if (Object.keys(slots).length) return;
      throw error;
    }

    if (index === WINDOWS - 1 || Object.values(slots).some((times) => times.length)) onSlots(slots);
  }
}

function slotsKey(eventTypeId: number, timeZone: string) {
  return `${eventTypeId}|${timeZone}`;
}

/** Cal's call types and their open times. Every length is loaded up front, so switching between them is instant. */
export function useCallAvailability(timeZone: string) {
  const [overview, setOverview] = useState<Loadable<CalOverview>>(LOADING);
  const [slotsByKey, setSlotsByKey] = useState<Record<string, Loadable<CalSlotMap>>>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getJson<CalOverview>("/api/cal/booking", controller.signal).then(
      (data) => setOverview({ status: "ready", data }),
      () => {
        if (!controller.signal.aborted) setOverview(FAILED);
      },
    );
    return () => controller.abort();
  }, [attempt]);

  const calls = overview.status === "ready" ? overview.data : null;

  useEffect(() => {
    if (!calls) return;
    const controller = new AbortController();
    const { signal } = controller;

    void (async () => {
      // The length on screen first: the others can wait for it.
      const ids = calls.eventTypes
        .map(({ id }) => id)
        .sort((a, b) => Number(b === calls.defaultEventTypeId) - Number(a === calls.defaultEventTypeId));

      for (const id of ids) {
        const settle = (state: Loadable<CalSlotMap>) => {
          if (!signal.aborted) setSlotsByKey((current) => ({ ...current, [slotsKey(id, timeZone)]: state }));
        };
        await loadSlots(id, timeZone, (data) => settle({ status: "ready", data }), signal).catch(() => settle(FAILED));
      }
    })();

    return () => controller.abort();
  }, [calls, timeZone]);

  const retry = useCallback(() => {
    setOverview(LOADING);
    setSlotsByKey({});
    setAttempt((current) => current + 1);
  }, []);

  /** Asks Cal again after a booking was refused. Resolves with what is open now, or `null` if Cal can't say. */
  const refresh = useCallback(
    async (eventTypeId: number): Promise<CalSlotMap | null> => {
      let latest: CalSlotMap | null = null;
      try {
        await loadSlots(eventTypeId, timeZone, (slots) => {
          latest = slots;
        });
      } catch {
        return null;
      }
      if (latest) {
        const data = latest;
        setSlotsByKey((current) => ({ ...current, [slotsKey(eventTypeId, timeZone)]: { status: "ready", data } }));
      }
      return latest;
    },
    [timeZone],
  );

  return {
    overview,
    getSlots: (eventTypeId: number): Loadable<CalSlotMap> => slotsByKey[slotsKey(eventTypeId, timeZone)] ?? LOADING,
    retry,
    refresh,
  };
}
