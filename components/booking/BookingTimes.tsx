import type { CSSProperties } from "react";
import { formatDay, formatTime, type OpenTime } from "./bookingTime";
import { moveFocus } from "./moveFocus";
import styles from "./CalBookingOverlayContent.module.scss";

type BookingTimesProps = {
  dayKey: string;
  times: OpenTime[];
  /** Minutes past the hour that calls start on; each one is a column. */
  minutes: number[];
  /** Hours on the fullest day: the room every day is given. */
  maxRows: number;
  timeZone: string;
  hour12: boolean;
  selected: number | null;
  onSelect: (time: OpenTime) => void;
  onPreview: (hour: number | null) => void;
};

/** Beyond this the columns get too thin to read, and the times simply run on. */
const MAX_COLUMNS = 4;

/** Open times set like a timetable: hours go down, minutes across, and a taken time leaves its place empty. */
export function BookingTimes({
  dayKey,
  times,
  minutes,
  maxRows,
  timeZone,
  hour12,
  selected,
  onSelect,
  onPreview,
}: BookingTimesProps) {
  const isTable = minutes.length <= MAX_COLUMNS;
  const hours = [...new Set(times.map(({ hour }) => hour))];
  const rows = isTable ? hours.map((hour) => times.filter((time) => time.hour === hour)) : [times];
  const tabStop = times.find(({ start }) => start === selected) ?? times[0];

  return (
    <div
      key={dayKey}
      className={styles.times}
      role="group"
      aria-label={`Open times on ${formatDay(dayKey, "long")}`}
      data-pairs={isTable && minutes.length <= 2 ? "" : undefined}
      data-period={hour12 ? "" : undefined}
      style={{ "--columns": isTable ? minutes.length : 3, "--rows": isTable ? maxRows : 0 } as CSSProperties}
      onKeyDown={moveFocus}
      onPointerLeave={() => onPreview(null)}
    >
      {rows.map((row) => (
        <div key={row[0].start} className={styles.timeRow}>
          {row.map((time) => (
            <button
              key={time.start}
              type="button"
              className={styles.time}
              style={isTable ? { gridColumn: minutes.indexOf(time.minute) + 1 } : undefined}
              aria-pressed={time.start === selected}
              tabIndex={time === tabStop ? 0 : -1}
              onClick={() => onSelect(time)}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") onPreview(time.hour);
              }}
            >
              {formatTime(time.start, timeZone, hour12)}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
