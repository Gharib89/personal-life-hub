// core/ui: the design system (ADR 0014, DESIGN.md). Screens build from these components and read any other
// style value through `useTheme`; nothing outside `tokens.ts` names a colour.

/** The text to show the User for a failure. */
export const message = (err: unknown) =>
  err instanceof Error ? err.message : String(err);

export { useTheme, fontFamily } from './lib/theme';
export { useIsRTL } from './lib/direction';
export { useFocusRing } from './lib/focus';
export type { Theme } from './lib/theme';
export {
  columnWidth,
  gridColumns,
  moduleFrameSize,
  useGridColumns,
} from './grid';
export type { ModuleSize } from './grid';
export type { Palette, Scheme, TextVariant, Weight } from './tokens';

export { Text } from './components/Text';
export type { TextProps } from './components/Text';
export { Icon } from './components/Icon';
export type { IconName } from './components/Icon';
export { Screen } from './components/Screen';
export { Button } from './components/Button';
export type { ButtonKind } from './components/Button';
export { Field } from './components/Field';
export { Row } from './components/Row';
export { Card } from './components/Card';
export { ListRow } from './components/ListRow';
export { EmptyState, ErrorState, LoadingState } from './components/States';
export { Checkbox, Switch } from './components/Toggles';
export { Select } from './components/Select';
export type { Option } from './components/Select';
export { SegmentedTabs } from './components/SegmentedTabs';
export { Sheet } from './components/Sheet';
export { Wordmark } from './components/Wordmark';
export { TopBar } from './components/TopBar';
export type { NavItem } from './components/TopBar';
export { TabBar } from './components/TabBar';
export { Menu } from './components/Menu';
export { MenuDivider, MenuRow } from './components/MenuRow';
export { Fab } from './components/Fab';
export { Badge, Banner } from './components/Badges';
export type { BadgeTone, BannerTone } from './components/Badges';
export { Toast, ToastProvider, useToast } from './components/Toast';
export type { ToastInput } from './components/Toast';
export { SaveStatus } from './components/SaveStatus';
export { ActionBar, Dialog } from './components/Dialog';
export {
  FormSection,
  SettingsLayout,
  SettingsRow,
} from './components/Settings';
export type { SettingsSection } from './components/Settings';
export { Chip } from './components/Chip';
export { DatePicker } from './components/DatePicker';
export { TimePicker } from './components/TimePicker';
export { TextArea } from './components/TextArea';
export { QuickAdd } from './components/QuickAdd';
