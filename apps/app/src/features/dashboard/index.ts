// The dashboard: the account's Modules and each platform's Layout of them, and the list of destinations the
// navigation reads. The route renders `DashboardScreen.tsx`.
export { useDashboard } from './hooks/useDashboard';
export type { Dashboard } from './hooks/useDashboard';
export { DESTINATIONS, MODULE_SCREENS, visibleDestinations } from './model';
export type { Destination, DestinationKey, ModuleKey } from './model';
