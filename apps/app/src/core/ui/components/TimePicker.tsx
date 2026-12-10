import { useMemo } from 'react';
import { useI18n } from '../../i18n';
import { Select } from './Select';
import type { Option } from './Select';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Picks a time of day from a list: "No time", then every `step` minutes from 00:00. `value` is 24-hour HH:MM or
 * null; the list reads in the language's digits. A Select with a clock icon, so it scrolls and works by keyboard
 * as a Select does.
 */
export function TimePicker({
  label,
  value,
  onChange,
  step = 30,
  testID,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  /** Minutes between the options. */
  step?: number;
  testID?: string;
}) {
  const { t, format } = useI18n();
  const options = useMemo<Option[]>(() => {
    const times: Option[] = [];
    for (let minutes = 0; minutes < 24 * 60; minutes += step) {
      const hhmm = `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
      times.push({ value: hhmm, label: format.clock(hhmm) });
    }
    return [{ value: '', label: t('picker.noTime') }, ...times];
  }, [step, format, t]);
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
