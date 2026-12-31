import type { CSSProperties } from "react";
import {
  buildMonth,
  formatDay,
  formatMonth,
  getBucketFill,
  getHourBuckets,
  getWeekdays,
  type Availability,
} from "./bookingTime";
import { moveFocus } from "./moveFocus";
import styles from "./CalBookingOverlayContent.module.scss";

type BookingCalendarProps = {
  monthKey: string;
  weekStart: number;
  today: string;
  /** `null` while Cal is still answering. */
  availability: Availability | null;
  lengthInMinutes: number;
  selectedDay: string | null;
  /** The hour to mark on the selected day: the picked time, or the one under the pointer. */
  markedHour: number | null;
  onSelect: (dayKey: string) => void;
};

const WAITING_SPAN = { firstHour: 9, lastHour: 16 };

/** A month where every open day shows its hours: one square per hour, lit when there is time to talk. */
export function BookingCalendar({
  monthKey,
  weekStart,
  today,
  availability,
  lengthInMinutes,
  selectedDay,
  markedHour,
  onSelect,
}: BookingCalendarProps) {
  const weeks = buildMonth(monthKey, weekStart);
  const buckets = getHourBuckets(availability ?? WAITING_SPAN);
  const tabStop =
    selectedDay?.startsWith(monthKey) ? selectedDay : availability?.openDays.find((dayKey) => dayKey.startsWith(monthKey));

  return (
    <table
      className={styles.month}
      data-waiting={!availability}
      data-dense={buckets.length > 8 || undefined}
      aria-label={formatMonth(monthKey)}
      onKeyDown={moveFocus}
    >
      <thead>
        <tr>
          {getWeekdays(weekStart).map((weekday) => (
            <th key={weekday.long} scope="col" abbr={weekday.long}>
              {weekday.short}
            </th>
          ))}
        </tr>
      </thead>
      {/* A new month is a new body: its strips light up again, corner to corner. */}
      <tbody key={monthKey}>
        {weeks.map((week, row) => (
          <tr key={row}>
            {week.map((dayKey, column) => {
              if (!dayKey) return <td key={column} />;

              const times = availability?.days[dayKey] ?? [];
              const isSelected = dayKey === selectedDay;
              const number = (
                <span className={styles.dayNumber} data-today={dayKey === today || undefined}>
                  {Number(dayKey.slice(8))}
                </span>
              );
              const wave = { "--wave": row + column } as CSSProperties;

              if (!times.length) {
                return (
                  <td key={column}>
                    <span className={styles.day} style={wave}>
                      {number}
                      {!availability && dayKey >= today ? (
                        <span className={styles.hours} aria-hidden="true">
                          {buckets.map(({ from }) => (
                            <i key={from} />
                          ))}
                        </span>
                      ) : null}
                    </span>
                  </td>
                );
              }

              return (
                <td key={column}>
                  <button
                    type="button"
                    className={styles.day}
                    style={wave}
                    aria-label={`${formatDay(dayKey, "long")}, ${times.length} open ${times.length === 1 ? "time" : "times"}`}
                    aria-pressed={isSelected}
                    aria-current={dayKey === today ? "date" : undefined}
                    tabIndex={dayKey === tabStop ? 0 : -1}
                    onClick={() => onSelect(dayKey)}
                  >
                    {number}
                    <span className={styles.hours} aria-hidden="true">
                      {buckets.map((bucket) => (
                        <i
                          key={bucket.from}
                          data-open={getBucketFill(times, bucket, lengthInMinutes)}
                          data-marked={
                            isSelected &&
                            markedHour !== null &&
                            markedHour >= bucket.from &&
                            markedHour < bucket.from + bucket.hours
                              ? ""
                              : undefined
                          }
                        />
                      ))}
                    </span>
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
