"use client";

import { useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { BookingButtonAscii } from "@/components/layout/Footer/BookingButtonAscii";
import { GlitchText } from "@/components/motion/GlitchText/GlitchText";
import { contactContent } from "@/content/contact";
import { hapticTick } from "@/lib/haptics";
import { BookingCalendar } from "./BookingCalendar";
import { BookingConfirmation, type BookingResult } from "./BookingConfirmation";
import { BookingTimes } from "./BookingTimes";
import {
  addDays,
  formatDay,
  formatMonth,
  formatTimeRange,
  getWeekStart,
  monthOf,
  readAvailability,
  readClock,
  shiftMonth,
  usesHour12,
  type OpenTime,
} from "./bookingTime";
import { getCalPageHref, normalizeCalLink, QUIET_FIELD_QUERY } from "./calBooking";
import { TimeZonePicker } from "./TimeZonePicker";
import { useCallAvailability, type CalLocation } from "./useCallAvailability";
import styles from "./CalBookingOverlayContent.module.scss";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY_FORM = { name: "", email: "", notes: "" };
const MAIL_HREF = `mailto:${contactContent.email}?subject=${encodeURIComponent("Finding a time for a call")}`;
const WAITING_ROWS = Array.from({ length: 8 }, (_, index) => index);

/** What is on screen where the board doesn't fit whole: phones take all three in turn, tablets the last on its own. */
type Stage = "day" | "time" | "details";

type Submission =
  | { status: "idle" | "sending" | "failed" | "taken" }
  | { status: "booked"; booking: BookingResult };

function getViewerTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Warsaw";
  } catch {
    return "Europe/Warsaw";
  }
}

/** `google-meet` → `Google Meet` */
function getPlace(location: CalLocation | undefined) {
  const name = location?.address || location?.integration || location?.type || "";
  return location?.address ? name : name.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

type ActionFaceProps = {
  label: string;
  /** What pressing it takes along: the day or time picked so far. */
  detail?: string | null;
  isWaiting?: boolean;
};

/** Glyphs, label and arrow of a button that can be pressed. A new label scrambles in. */
function ActionFace({ label, detail, isWaiting = false }: ActionFaceProps) {
  return (
    <>
      <BookingButtonAscii key={`field-${label}`} className={styles.actionField} clearance="text" quietQuery={QUIET_FIELD_QUERY} directional glitch />
      <GlitchText key={`label-${label}`} className={styles.actionLabel} text={label} seed={31} />
      {detail ? <span className={styles.actionDetail}>{detail}</span> : null}
      {isWaiting ? (
        <span className={styles.wait} aria-hidden="true" />
      ) : (
        <GlitchText className={styles.actionMark} text="→" seed={33} />
      )}
    </>
  );
}

type CalBookingOverlayContentProps = {
  calLink: string;
};

/**
 * Day, time and details on one board, each filled in by the one before it. Where they don't fit side by side,
 * they take turns (`data-stage`, see the stylesheet).
 */
export function CalBookingOverlayContent({ calLink }: CalBookingOverlayContentProps) {
  // The overlay only ever mounts in the browser, so the first render can use the visitor's own clock and habits.
  const [openedAt] = useState(() => Date.now());
  const [timeZone, setTimeZone] = useState(getViewerTimeZone);
  const [hour12] = useState(() => usesHour12(navigator.language));
  const [weekStart] = useState(() => getWeekStart(navigator.language));
  const { overview, getSlots, retry, refresh } = useCallAvailability(timeZone);

  const [pickedCallId, setPickedCallId] = useState<number | null>(null);
  const [placeIndex, setPlaceIndex] = useState(0);
  const [browsedMonth, setBrowsedMonth] = useState<string | null>(null);
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [pickedStart, setPickedStart] = useState<number | null>(null);
  const [stage, setStage] = useState<Stage>("day");
  /** The side the next panel comes in from: 1 going on, -1 going back, 0 as the overlay opens. */
  const [direction, setDirection] = useState<0 | 1 | -1>(0);
  const [form, setForm] = useState(EMPTY_FORM);
  const [emailMissing, setEmailMissing] = useState(false);
  const [submission, setSubmission] = useState<Submission>({ status: "idle" });

  const rootRef = useRef<HTMLDivElement>(null);
  const daysRef = useRef<HTMLElement>(null);
  const timesRef = useRef<HTMLElement>(null);
  const dayTitleRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  const calls = overview.status === "ready" ? overview.data.eventTypes : [];
  const call =
    calls.find(({ id }) => id === pickedCallId) ??
    calls.find(({ id }) => overview.status === "ready" && id === overview.data.defaultEventTypeId) ??
    calls[0];
  const slots = call ? getSlots(call.id) : null;
  const slotData = slots?.status === "ready" ? slots.data : null;
  const availability = useMemo(
    () => (slotData ? readAvailability(slotData, timeZone, openedAt) : null),
    [slotData, timeZone, openedAt],
  );

  const lengthInMinutes = call?.lengthInMinutes ?? 30;
  const today = readClock(openedAt, timeZone).dayKey;
  // Without a choice yet, the first open day: there is always a time on screen to pick.
  const day = pickedDay && availability?.days[pickedDay] ? pickedDay : (availability?.openDays[0] ?? null);
  const dayTimes = (day && availability?.days[day]) || [];
  const picked = dayTimes.find(({ start }) => start === pickedStart) ?? null;
  // Before Cal answers, the last days of a month are a poor guess for where the first opening will be.
  const month = browsedMonth ?? monthOf(day ?? (availability ? today : addDays(today, 3)));
  const firstMonth = monthOf(availability?.openDays[0] ?? today);
  const lastMonth = monthOf(availability?.openDays.at(-1) ?? today);

  const isBroken =
    overview.status === "error" || slots?.status === "error" || (overview.status === "ready" && !calls.length);
  const isEmpty = availability !== null && !availability.openDays.length;
  const isSending = submission.status === "sending";
  const range = picked ? formatTimeRange(picked.start, lengthInMinutes, timeZone, hour12) : null;
  const place = getPlace(call?.locations[placeIndex] ?? call?.locations[0]);

  function clearNotice() {
    setSubmission((current) => (current.status === "sending" ? current : { status: "idle" }));
  }

  function goTo(next: Stage, towards: 1 | -1) {
    setStage(next);
    setDirection(towards);
  }

  /** The panel that was just used is gone, so reading and tabbing go on from the new one's title. */
  function startAt(title: HTMLElement | null) {
    rootRef.current?.parentElement?.scrollTo({ top: 0 });
    title?.focus({ preventScroll: true });
  }

  function pickDay(dayKey: string) {
    hapticTick();
    clearNotice();
    flushSync(() => {
      setPickedDay(dayKey);
      // A time belongs to its day: keeping it would leave the details pointing at another date.
      if (dayKey !== day) {
        setPickedStart(null);
        setStage((current) => (current === "details" ? "time" : current));
      }
    });
  }

  /** Phones only: one button at the bottom leads through all three, and ends up booking the call. */
  function goOn(event: MouseEvent) {
    // The second tap of a double tap on Next lands on Book call: it must not book by itself.
    if (stage === "details" && event.detail > 1) return;
    hapticTick();
    if (stage === "details") {
      formRef.current?.requestSubmit();
    } else if (stage === "day") {
      flushSync(() => goTo("time", 1));
      startAt(dayTitleRef.current);
    } else {
      flushSync(() => goTo("details", 1));
      startAt(summaryRef.current);
    }
  }

  function pickTime(time: OpenTime) {
    hapticTick();
    clearNotice();
    const isPhone = Boolean(nextRef.current?.offsetParent);
    flushSync(() => {
      setPickedDay(day);
      setPickedStart(time.start);
      if (!isPhone) goTo("details", 1);
    });
    if (isPhone) return;

    if (!timesRef.current?.offsetParent) {
      startAt(summaryRef.current);
    } else if (!form.name && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      nameRef.current?.focus({ preventScroll: true });
    }
  }

  function goBack(to: "day" | "time") {
    flushSync(() => goTo(to, -1));
    const choices = (to === "day" ? daysRef : timesRef).current?.querySelector(`.${to === "day" ? styles.weeks : styles.times}`);
    choices?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
  }

  function changeTimeZone(next: string) {
    setTimeZone(next);
    setBrowsedMonth(null);
    // The picked moment stays; the day it falls on may not.
    if (pickedStart) setPickedDay(readClock(pickedStart, next).dayKey);
  }

  function restart() {
    setSubmission({ status: "idle" });
    setBrowsedMonth(null);
    setPickedDay(null);
    setPickedStart(null);
    setStage("day");
    setDirection(0);
    setForm((current) => ({ ...current, notes: "" }));
    retry();
  }

  async function book(event: FormEvent) {
    event.preventDefault();
    if (!call || !picked || isSending) return;

    if (!EMAIL_RE.test(form.email.trim())) {
      setEmailMissing(true);
      emailRef.current?.focus();
      return;
    }

    setSubmission({ status: "sending" });

    try {
      const response = await fetch("/api/cal/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventTypeId: call.id,
          start: new Date(picked.start).toISOString(),
          ...form,
          timeZone,
          location: call.locations[placeIndex] ?? call.locations[0],
        }),
      });
      const payload = (await response.json()) as { booking?: Omit<BookingResult, "place"> };
      if (!response.ok || !payload.booking) throw new Error("Booking refused");
      setSubmission({ status: "booked", booking: { ...payload.booking, lengthInMinutes, place } });
    } catch {
      // Most refusals mean someone was quicker. Ask what is open now before saying so.
      const latest = await refresh(call.id);
      const isTaken = latest !== null && !Object.values(latest).flat().some(({ start }) => Date.parse(start) === picked.start);
      setSubmission({ status: isTaken ? "taken" : "failed" });
      if (isTaken) {
        setPickedStart(null);
        goTo("time", -1);
      }
    }
  }

  if (submission.status === "booked") {
    return (
      <div className={styles.root}>
        <BookingConfirmation booking={submission.booking} timeZone={timeZone} hour12={hour12} onRestart={restart} />
      </div>
    );
  }

  // What the phone's button says at each step: what to do first, then what it takes along.
  const next =
    stage === "details"
      ? { label: isSending ? "Booking" : "Book call", detail: null, isReady: Boolean(picked) }
      : stage === "time" && !picked
        ? { label: day ? "Pick a time" : "Finding times", detail: null, isReady: false }
        : { label: day ? "Next" : "Finding times", detail: stage === "day" ? day && formatDay(day) : range, isReady: Boolean(day) };

  const mailAction = (
    <a href={MAIL_HREF} className={styles.action} aria-label="Write an email">
      <BookingButtonAscii className={styles.actionField} clearance="text" quietQuery={QUIET_FIELD_QUERY} directional glitch />
      <GlitchText className={styles.actionLabel} text="Write an email" seed={51} />
      <GlitchText className={styles.actionMark} text="↗" seed={53} />
    </a>
  );

  return (
    <div ref={rootRef} className={styles.root}>
      <header className={styles.header}>
        <h2 className={styles.title}>Book a call</h2>
        <a href={`mailto:${contactContent.email}`} className={`text-link ${styles.quietAction}`}>
          {contactContent.email}
        </a>
      </header>

      {isBroken ? (
        <section className={styles.message} role="alert">
          <h3 className={styles.panelTitle}>The calendar isn&apos;t loading</h3>
          <p>Try again in a moment, or pick a time on Cal.com instead.</p>
          <div className={styles.actions}>
            <button type="button" className={styles.action} aria-label="Try again" onClick={retry}>
              <BookingButtonAscii className={styles.actionField} clearance="text" quietQuery={QUIET_FIELD_QUERY} directional glitch />
              <GlitchText className={styles.actionLabel} text="Try again" seed={41} />
            </button>
            <a
              href={call?.bookingUrl || getCalPageHref(normalizeCalLink(calLink))}
              target="_blank"
              rel="noreferrer"
              className={styles.action}
              aria-label="Open Cal.com"
            >
              <BookingButtonAscii className={styles.actionField} clearance="text" quietQuery={QUIET_FIELD_QUERY} directional glitch />
              <GlitchText className={styles.actionLabel} text="Open Cal.com" seed={44} />
              <GlitchText className={styles.actionMark} text="↗" seed={46} />
            </a>
          </div>
        </section>
      ) : (
        <div
          className={styles.board}
          data-stage={stage}
          data-empty={isEmpty || undefined}
          style={{ "--from": direction } as CSSProperties}
        >
          <section ref={daysRef} className={styles.dayPanel} aria-label="Day">
            <div className={styles.strip}>
              <div className={styles.lengths} role="group" aria-label="Call length">
                {[...calls]
                  .sort((a, b) => a.lengthInMinutes - b.lengthInMinutes)
                  .map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      className={styles.length}
                      aria-pressed={option === call}
                      onClick={() => {
                        clearNotice();
                        setPlaceIndex(0);
                        setPickedCallId(option.id);
                      }}
                    >
                      {option.lengthInMinutes} min
                    </button>
                  ))}
              </div>
            </div>

            <div className={styles.panelHead}>
              <h3 className={styles.panelTitle} aria-live="polite">
                {formatMonth(month)}
              </h3>
              <div className={styles.monthNav}>
                <button
                  type="button"
                  aria-label="Previous month"
                  disabled={!availability || month <= firstMonth}
                  onClick={() => setBrowsedMonth(shiftMonth(month, -1))}
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label="Next month"
                  disabled={!availability || month >= lastMonth}
                  onClick={() => setBrowsedMonth(shiftMonth(month, 1))}
                >
                  →
                </button>
              </div>
            </div>

            <div className={styles.weeks}>
              <BookingCalendar
                monthKey={month}
                weekStart={weekStart}
                today={today}
                availability={availability}
                selectedDay={day}
                onSelect={pickDay}
              />
            </div>
          </section>

          {isEmpty ? (
            <section className={styles.emptyPanel}>
              <h3 className={styles.panelTitle}>No open times right now</h3>
              <p>Nothing is free in the next three months. Write to me and we&apos;ll find a time together.</p>
              <div className={styles.actions}>{mailAction}</div>
            </section>
          ) : (
            <>
              <section ref={timesRef} className={styles.timePanel} aria-label="Time">
                <div className={styles.strip}>
                  <TimeZonePicker value={timeZone} at={dayTimes[0]?.start ?? openedAt} onChange={changeTimeZone} />
                </div>
                <div className={styles.panelHead}>
                  <h3
                    ref={dayTitleRef}
                    className={styles.panelTitle}
                    data-waiting={!day || undefined}
                    tabIndex={-1}
                    aria-live="polite"
                  >
                    {day ? formatDay(day) : "Finding times"}
                  </h3>
                  <button type="button" className={`text-link ${styles.back}`} aria-label="Change day" onClick={() => goBack("day")}>
                    Change
                  </button>
                </div>
                {submission.status === "taken" ? (
                  <p className={styles.notice} role="alert">
                    That time was just taken. These are still open.
                  </p>
                ) : null}
                {day && availability ? (
                  <BookingTimes
                    dayKey={day}
                    times={dayTimes}
                    minutes={availability.minutes}
                    maxRows={availability.maxHoursPerDay}
                    timeZone={timeZone}
                    hour12={hour12}
                    selected={picked?.start ?? null}
                    onSelect={pickTime}
                  />
                ) : (
                  <div className={styles.times} data-pairs="" data-waiting="" aria-hidden="true">
                    {WAITING_ROWS.map((row) => (
                      <div key={row} className={styles.timeRow}>
                        <i style={{ "--wave": row } as CSSProperties} />
                        <i style={{ "--wave": row + 1 } as CSSProperties} />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <form ref={formRef} className={styles.detailsPanel} aria-label="Your details" noValidate onSubmit={(event) => void book(event)}>
                <div className={styles.strip}>
                  {call && call.locations.length > 1 ? (
                    <label className={styles.zone}>
                      <span aria-hidden="true">{place}</span>
                      <span className={styles.zoneMark} aria-hidden="true" />
                      <select
                        aria-label="Where to talk"
                        value={placeIndex}
                        onChange={(event) => setPlaceIndex(Number(event.target.value))}
                      >
                        {call.locations.map((location, index) => (
                          <option key={index} value={index}>
                            {getPlace(location) || `Option ${index + 1}`}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <span>{place}</span>
                  )}
                </div>
                <div className={styles.panelHead}>
                  <h3 ref={summaryRef} className={styles.panelTitle} data-waiting={!picked || undefined} tabIndex={-1}>
                    {day ? <span className={styles.summaryDay}>{formatDay(day)}, </span> : null}
                    {range ?? (
                      <>
                        <span aria-hidden="true">--:-- – --:--</span>
                        <span className="sr-only">No time picked yet</span>
                      </>
                    )}
                  </h3>
                  <button type="button" className={`text-link ${styles.back}`} aria-label="Change time" onClick={() => goBack("time")}>
                    Change
                  </button>
                </div>

                <div className={styles.fields}>
                  <label className={styles.field}>
                    <span>Name</span>
                    <input
                      ref={nameRef}
                      type="text"
                      name="name"
                      autoComplete="name"
                      enterKeyHint={form.email ? undefined : "next"}
                      maxLength={160}
                      value={form.name}
                      onChange={(event) => setForm({ ...form, name: event.target.value })}
                      onKeyDown={(event) => {
                        // Enter goes on to the email rather than complaining that it is missing.
                        if (event.key !== "Enter" || form.email) return;
                        event.preventDefault();
                        emailRef.current?.focus();
                      }}
                    />
                  </label>
                  <label className={styles.field} data-invalid={emailMissing || undefined}>
                    <span>Email</span>
                    <input
                      ref={emailRef}
                      type="email"
                      name="email"
                      inputMode="email"
                      autoComplete="email"
                      required
                      maxLength={320}
                      aria-invalid={emailMissing}
                      aria-describedby={emailMissing ? "booking-email-error" : undefined}
                      value={form.email}
                      onChange={(event) => {
                        setEmailMissing(false);
                        setForm({ ...form, email: event.target.value });
                      }}
                    />
                    {emailMissing ? (
                      <em id="booking-email-error" role="alert">
                        Enter the email the invite should go to.
                      </em>
                    ) : null}
                  </label>
                  <label className={styles.field}>
                    <span>What&apos;s it about? Optional</span>
                    <textarea
                      name="notes"
                      rows={1}
                      maxLength={2000}
                      value={form.notes}
                      onChange={(event) => setForm({ ...form, notes: event.target.value })}
                    />
                  </label>
                  {submission.status === "failed" ? (
                    <p className={styles.notice} role="alert">
                      The booking didn&apos;t go through. Try once more, or write to {contactContent.email}.
                    </p>
                  ) : null}
                </div>

                {/* Glyphs only once there is a time to book: the button wakes up when it can be used. */}
                <button
                  type="submit"
                  className={`${styles.action} ${styles.submit}`}
                  disabled={!picked}
                  aria-disabled={isSending || undefined}
                  aria-label={
                    picked && day
                      ? isSending
                        ? "Booking"
                        : `Book call, ${formatDay(day, "long")}, ${range}`
                      : undefined
                  }
                >
                  {picked ? (
                    <ActionFace label={isSending ? "Booking" : "Book call"} isWaiting={isSending} />
                  ) : (
                    <span className={styles.actionLabel}>Pick a time</span>
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {isBroken || isEmpty ? null : (
        <div className={styles.next}>
          {/* Never `type="submit"`: it would send the form with the very press that opens it. */}
          <button
            ref={nextRef}
            type="button"
            className={styles.action}
            disabled={!next.isReady}
            aria-disabled={isSending || undefined}
            aria-label={next.detail ? `${next.label}, ${next.detail}` : next.label}
            onClick={goOn}
          >
            {next.isReady ? (
              <ActionFace label={next.label} detail={next.detail} isWaiting={isSending} />
            ) : (
              <span className={styles.actionLabel}>{next.label}</span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
