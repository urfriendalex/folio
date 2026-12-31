import { useMemo } from "react";
import { formatTimeZonePlace } from "@/components/layout/Footer/TimeZoneStatus";
import { formatZoneOffset } from "./bookingTime";
import styles from "./CalBookingOverlayContent.module.scss";

type TimeZonePickerProps = {
  value: string;
  /** The date being looked at: a zone's offset depends on it. */
  at: number;
  onChange: (timeZone: string) => void;
};

function listTimeZones(current: string) {
  const regions = new Map<string, string[]>();
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  for (const zone of new Set([current, ...zones])) {
    const region = zone.includes("/") ? zone.slice(0, zone.indexOf("/")) : "Other";
    regions.set(region, [...(regions.get(region) ?? []), zone]);
  }
  return [...regions].map(([region, names]) => ({ region, zones: names.sort() })).sort((a, b) => a.region.localeCompare(b.region));
}

/** The browser's own list, searchable by typing, under a label that says which clock the times are on. */
export function TimeZonePicker({ value, at, onChange }: TimeZonePickerProps) {
  const regions = useMemo(() => listTimeZones(value), [value]);

  return (
    <label className={styles.zone}>
      <span aria-hidden="true">
        {formatTimeZonePlace(value)}, {formatZoneOffset(value, at)}
      </span>
      <span className={styles.zoneMark} aria-hidden="true" />
      <select aria-label="Time zone" value={value} onChange={(event) => onChange(event.target.value)}>
        {regions.map(({ region, zones }) => (
          <optgroup key={region} label={region}>
            {zones.map((zone) => (
              <option key={zone} value={zone}>
                {formatTimeZonePlace(zone)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
