// The Prayer Times feature's public entry points: the Dashboard Module's body and head, and the screen the head
// links to (its route is `app/(shell)/prayer.tsx`). Its sizes are in sizes.ts, which the Dashboard model reads
// without pulling in adhan or the screens.
export { PrayerTimesModule } from './PrayerTimesModule';
export { PrayerTimesModuleHead } from './PrayerTimesModuleHead';
export { default as PrayerTimesScreen } from './PrayerTimesScreen';
