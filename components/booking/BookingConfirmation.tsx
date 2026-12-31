"use client";

import { useEffect, useRef, useState } from "react";
import { BookingButtonAscii } from "@/components/layout/Footer/BookingButtonAscii";
import { GlitchText } from "@/components/motion/GlitchText/GlitchText";
import { copyText } from "@/components/sections/Contact/contactCopy";
import { AddToCalendar } from "./AddToCalendar";
import { formatDay, formatTimeRange, readClock } from "./bookingTime";
import { QUIET_FIELD_QUERY } from "./calBooking";
import styles from "./CalBookingOverlayContent.module.scss";

export type BookingResult = {
  uid: string | null;
  start: string;
  end: string | null;
  attendeeEmail: string;
  meetingUrl: string | null;
  lengthInMinutes: number;
  place: string;
};

type BookingConfirmationProps = {
  booking: BookingResult;
  timeZone: string;
  hour12: boolean;
  onRestart: () => void;
};

const COPY_LABELS = { idle: "Copy call link", copied: "Copied", failed: "Couldn't copy" };

export function BookingConfirmation({ booking, timeZone, hour12, onRestart }: BookingConfirmationProps) {
  const [copied, setCopied] = useState<keyof typeof COPY_LABELS>("idle");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const resetTimer = useRef(0);
  const start = Date.parse(booking.start);

  // The form this answers is gone, and with it the keyboard's place on the page.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    return () => window.clearTimeout(resetTimer.current);
  }, []);

  async function copyLink(url: string) {
    setCopied((await copyText(url)) ? "copied" : "failed");
    window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => setCopied("idle"), 1800);
  }

  return (
    <section className={styles.confirmation}>
      <h2 ref={headingRef} className={styles.title} tabIndex={-1}>
        You&apos;re booked
      </h2>

      <p className={styles.confirmedTime}>
        <span>{formatDay(readClock(start, timeZone).dayKey)}</span>{" "}
        <span>{formatTimeRange(start, booking.lengthInMinutes, timeZone, hour12)}</span>
      </p>

      <p className={styles.confirmedFacts}>
        {booking.lengthInMinutes} min{booking.place ? ` on ${booking.place}` : ""}. The invite is on its way to{" "}
        <strong>{booking.attendeeEmail}</strong>.
        {booking.meetingUrl ? (
          <>
            {" "}
            Join at{" "}
            <a href={booking.meetingUrl} target="_blank" rel="noreferrer">
              {booking.meetingUrl.replace(/^https?:\/\//, "")}
            </a>
            .
          </>
        ) : null}
      </p>

      <div className={styles.actions}>
        <AddToCalendar
          start={booking.start}
          end={booking.end}
          lengthInMinutes={booking.lengthInMinutes}
          meetingUrl={booking.meetingUrl}
          uid={booking.uid}
        />
        {booking.meetingUrl ? (
          <button
            type="button"
            className={styles.action}
            aria-label={COPY_LABELS[copied]}
            onClick={() => void copyLink(booking.meetingUrl!)}
          >
            {/* The field reads its label once, so a new label brings a new field. */}
            <BookingButtonAscii key={`field-${copied}`} className={styles.actionField} clearance="text" quietQuery={QUIET_FIELD_QUERY} directional glitch />
            <GlitchText key={`label-${copied}`} className={styles.actionLabel} text={COPY_LABELS[copied]} seed={71} />
          </button>
        ) : null}
      </div>

      <button type="button" className={`text-link ${styles.quietAction}`} onClick={onRestart}>
        Book another call
      </button>
    </section>
  );
}
