import type { CSSProperties } from "react";
import {
  buildMonth,
  formatDay,
  formatMonth,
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
  selectedDay: string | null;
  onSelect: (dayKey: string) => void;
};

/** One month. Days with an open time are lit and can be pressed; the rest stay in the background. */
export function BookingCalendar({
  monthKey,
  weekStart,
  today,
  availability,
  selectedDay,
  onSelect,
}: BookingCalendarProps) {
  const weeks = buildMonth(monthKey, weekStart);
  const tabStop =
    selectedDay?.startsWith(monthKey) ? selectedDay : availability?.openDays.find((dayKey) => dayKey.startsWith(monthKey));

  return (
    <table
      className={styles.month}
      aria-busy={!availability}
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
      {/* A new month is a new body: its open days light up again, corner to corner. */}
      <tbody key={monthKey}>
        {weeks.map((week, row) => (
          <tr key={row}>
            {week.map((dayKey, column) => {
              if (!dayKey) return <td key={column} />;

              const times = availability?.days[dayKey] ?? [];
              const isSelected = dayKey === selectedDay;
              const number = (
                <span
                  className={styles.dayNumber}
                  data-today={dayKey === today || undefined}
                  data-waiting={(!availability && dayKey >= today) || undefined}
                  style={{ "--wave": row + column } as CSSProperties}
                >
                  {Number(dayKey.slice(8))}
                </span>
              );

              if (!times.length) {
                return (
                  <td key={column}>
                    <span className={styles.day}>{number}</span>
                  </td>
                );
              }

              return (
                <td key={column}>
                  <button
                    type="button"
                    className={styles.day}
                    aria-label={`${formatDay(dayKey, "long")}, ${times.length} open ${times.length === 1 ? "time" : "times"}`}
                    aria-pressed={isSelected}
                    aria-current={dayKey === today ? "date" : undefined}
                    tabIndex={dayKey === tabStop ? 0 : -1}
                    onClick={() => onSelect(dayKey)}
                  >
                    {number}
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
