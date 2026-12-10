import { useMemo } from 'react';
import { useI18n } from '../../i18n';
import { Select } from './Select';
import type { Option } from './Select';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Picks a time of day from a list: "No time", then every half hour from 00:00, with a stored time between the half
 * hours in its place. `value` is 24-hour HH:MM or null; the list reads in the language's digits. A Select with a
 * clock icon, so it scrolls and works by keyboard as a Select does.
 */
export function TimePicker({
  label,
  value,
  onChange,
  testID,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  testID?: string;
}) {
  const { t, format } = useI18n();
  const options = useMemo<Option[]>(() => {
    const times: string[] = [];
    for (let minutes = 0; minutes < 24 * 60; minutes += 30)
      times.push(`${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`);
    // A time set elsewhere (another device, an import) keeps its own row, so the field never misreports it.
    if (value && !times.includes(value)) times.push(value);
    return [
      { value: '', label: t('picker.noTime') },
      ...times
        .sort()
        .map((hhmm) => ({ value: hhmm, label: format.clock(hhmm) })),
    ];
  }, [value, format, t]);
  return (
    <Select
      label={label}
      icon="clock"
      value={value ?? ''}
      options={options}
      onChange={(v) => onChange(v === '' ? null : v)}
      testID={testID}
    />
  );
}
