import { useEffect, useState } from 'react';

/**
 * The time now, refreshed every minute, so a date, a time or a day-dependent view moves on while the screen stays
 * open with no other render.
 */
export function useMinuteClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
