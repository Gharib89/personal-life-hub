import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { HostInstance } from 'react-native';
import {
  ActionBar,
  Badge,
  Banner,
  Button,
  Card,
  Checkbox,
  Chip,
  DatePicker,
  Dialog,
  EmptyState,
  ErrorState,
  Fab,
  Field,
  FormSection,
  Icon,
  ListRow,
  LoadingState,
  Menu,
  QuickAdd,
  Row,
  SaveStatus,
  Screen,
  SegmentedTabs,
  Select,
  SettingsLayout,
  SettingsRow,
  Sheet,
  Switch,
  TabBar,
  Text,
  TimePicker,
  Toast,
  TopBar,
  Wordmark,
  useTheme,
  useToast,
} from './index';
import type {
  ButtonKind,
  NavItem,
  SettingsSection,
  TextVariant,
} from './index';

// The kit page: every core/ui component in its variants and states, for e2e/kit.spec.ts's screenshots and
// accessibility scan. The root layout lists it in development builds only, so its text is not translated.

const noop = () => {};
const KINDS: ButtonKind[] = [
  'primary',
  'secondary',
  'ghost',
  'danger',
  'highlight',
];
const VARIANTS: TextVariant[] = [
  'display',
  'title',
  'heading',
  'body',
  'caption',
];
const NAV: NavItem[] = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'calendar', label: 'Calendar', icon: 'calendar' },
  { key: 'tasks', label: 'Tasks', icon: 'tasks' },
  { key: 'notes', label: 'Notes', icon: 'note' },
];
const SECTIONS: SettingsSection[] = [
  {
    key: 'region',
    label: 'Language and region',
    icon: 'calendar',
    subtitle: 'English · Hijri dates on',
  },
  {
    key: 'tasks',
    label: 'Tasks',
    icon: 'tasks',
    subtitle: 'Default Task List: Home',
  },
  { key: 'about', label: 'About', icon: 'bell' },
];
const CHIPS = ['Today', 'Work', 'Home'];
const OPTIONS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="heading" role="heading">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** The kit page, the /kit route in development builds. */
export default function KitPage() {
  const { space, control } = useTheme();
  const [on, setOn] = useState(true);
  const [off, setOff] = useState(false);
  const [checked, setChecked] = useState(true);
  const [unchecked, setUnchecked] = useState(false);
  const [option, setOption] = useState('week');
  const [tab, setTab] = useState('home');
  const [sheet, setSheet] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuAnchor = useRef<HostInstance>(null);
  const [dialog, setDialog] = useState(false);
  const [chips, setChips] = useState(['Work']);
  const [section, setSection] = useState<string | null>(null);
  const [hijri, setHijri] = useState(true);
  const [due, setDue] = useState<string | null>('2026-12-09');
  const [dueTime, setDueTime] = useState<string | null>('07:00');
  const [items, setItems] = useState<string[]>([]);
  const addItem = (item: string) => setItems((all) => [...all, item]);
  const toast = useToast();
  // The save error pattern: each change fails to save, showing a Toast and Not saved; Try again succeeds.
  const [save, setSave] = useState<'idle' | 'saved' | 'failed'>('idle');
  const [autosave, setAutosave] = useState(false);
  const retry = async () => setSave('saved');

  return (
    <Screen testID="kit">
      <View style={{ gap: space.xl, paddingVertical: space.lg }}>
        <Section title="Button">
          <Row>
            {KINDS.map((kind) => (
              <Button
                key={kind}
                kind={kind}
                title={kind}
                onPress={noop}
                testID={`kit-button-${kind}`}
              />
            ))}
          </Row>
          <Row>
            {KINDS.map((kind) => (
              <Button
                key={kind}
                kind={kind}
                title={`${kind} disabled`}
                onPress={noop}
                disabled
              />
            ))}
          </Row>
          <Row>
            <Button title="With icon" icon="plus" onPress={noop} />
            <Button
              title="Icon only"
              icon="settings"
              iconOnly
              kind="ghost"
              onPress={noop}
            />
            <Button
              title="Actions"
              icon="more"
              iconOnly
              kind="ghost"
              expanded={false}
              onPress={noop}
            />
          </Row>
          <Button title="Start" align="start" onPress={noop} />
          <Button title="Center" align="center" onPress={noop} />
          <Button title="End" align="end" onPress={noop} />
          <Button title="Block" block onPress={noop} />
        </Section>

        <Section title="Field">
          <Field label="Empty" placeholder="Placeholder" />
          <Field label="With value" defaultValue="A value" />
          <Field label="With icon" icon="search" placeholder="Search" />
          <Field label="Disabled" defaultValue="Read only" editable={false} />
          <Field
            label="With error"
            defaultValue="name@"
            error="Enter a whole email address."
          />
        </Section>

        <Section title="Toast and save status">
          <Toast message="A short message." />
          <Toast
            message="Couldn't save the change: you are offline."
            action={{ label: 'Try again', onPress: noop }}
          />
          <Row>
            <Button title="Busy" busy onPress={noop} />
            <Button
              title="Busy secondary"
              kind="secondary"
              busy
              onPress={noop}
            />
          </Row>
          <Row>
            <SaveStatus state="saved" />
            <SaveStatus state="failed" onRetry={async () => {}} />
          </Row>
          <Row>
            <Switch
              label="Saves as it changes"
              value={autosave}
              onValueChange={(value) => {
                setAutosave(value);
                setSave('failed');
                toast.show({
                  message: "Couldn't save the change: you are offline.",
                  action: { label: 'Try again', onPress: () => void retry() },
                });
              }}
              testID="kit-autosave"
            />
            {save === 'idle' ? null : save === 'saved' ? (
              <SaveStatus state="saved" />
            ) : (
              <SaveStatus state="failed" onRetry={retry} />
            )}
          </Row>
        </Section>

        <Section title="Select and SegmentedTabs">
          <Select
            label="Select"
            value={option}
            options={OPTIONS}
            onChange={setOption}
            testID="kit-select"
          />
          <SegmentedTabs
            options={OPTIONS}
            value={option}
            onChange={setOption}
            testID="kit-tabs"
          />
        </Section>

        <Section title="Switch and Checkbox">
          <Switch
            label="Switch on"
            value={on}
            onValueChange={setOn}
            testID="kit-switch"
          />
          <Switch label="Switch off" value={off} onValueChange={setOff} />
          <Checkbox
            label="Checkbox on"
            value={checked}
            onValueChange={setChecked}
            testID="kit-checkbox"
          />
          <Checkbox
            label="Checkbox off"
            value={unchecked}
            onValueChange={setUnchecked}
          />
        </Section>

        <Section title="Card">
          <Card
            title="Surface card"
            icon="calendar"
            action={<Button title="Action" kind="ghost" onPress={noop} />}
          >
            <Text>Card body text.</Text>
          </Card>
          <Card title="Inverse card" icon="sun" tone="inverse">
            <Text tone="onInverse">Card body on the inverse surface.</Text>
            <Button title="Inverse action" kind="highlight" onPress={noop} />
          </Card>
        </Section>

        <Section title="ListRow">
          <View>
            <ListRow title="Title only" />
            <ListRow
              title="With subtitle"
              subtitle="Subtitle"
              leading={<Icon name="tasks" />}
              trailing={<Badge label="3" tone="accent" />}
              chevron
              onPress={noop}
              testID="kit-list-row"
            />
            <ListRow title="No divider" divider={false} />
          </View>
        </Section>

        <Section title="Badge and Banner">
          <Row>
            <Badge label="Neutral" />
            <Badge label="Accent" tone="accent" />
            <Badge label="Signal" tone="signal" />
            <Badge label="Success" tone="success" />
          </Row>
          <Banner tone="info">An info banner.</Banner>
          <Banner tone="error">An error banner.</Banner>
        </Section>

        <Section title="States">
          <EmptyState title="Nothing here" body="An empty state's body." />
          <LoadingState label="Loading" />
          <ErrorState
            title="Something failed"
            body="An error state's body."
            retryLabel="Try again"
            onRetry={noop}
          />
        </Section>

        <Section title="Text">
          {VARIANTS.map((variant) => (
            <Text key={variant} variant={variant}>
              {variant}
            </Text>
          ))}
          <Text tone="textMuted">Muted text</Text>
        </Section>

        <Section title="Wordmark and Icon">
          <Wordmark name="Morrow" subtitle="Subtitle" />
          <Row>
            <Icon name="home" />
            <Icon name="calendar" tone="accent" />
            <Icon name="alert" tone="danger" />
            <Icon name="arrow" />
          </Row>
        </Section>

        <Section title="TopBar">
          {/* Two specimens only: a third with links would draw a second navigation landmark of the same name,
              which axe's landmark-unique refuses. e2e/shell.spec.ts shows the tablet bar. */}
          {[4, 1].map((columns) => (
            <TopBar
              key={columns}
              name="Morrow"
              subtitle={columns === 4 ? undefined : 'Compact'}
              links={NAV}
              active={tab}
              onNavigate={setTab}
              columns={columns}
              searchLabel="Search"
              settingsLabel="Settings"
              onSettings={noop}
            />
          ))}
        </Section>

        <Section title="TabBar">
          <TabBar items={NAV} active={tab} onNavigate={setTab} />
        </Section>

        <Section title="Dialog, ActionBar and Chip">
          <Button
            title="Open dialog"
            kind="secondary"
            align="start"
            onPress={() => setDialog(true)}
            testID="kit-open-dialog"
          />
          <Row>
            {CHIPS.map((label) => (
              <Chip
                key={label}
                label={label}
                selected={chips.includes(label)}
                onPress={() =>
                  setChips((on) =>
                    on.includes(label)
                      ? on.filter((c) => c !== label)
                      : [...on, label],
                  )
                }
                testID={`kit-chip-${label}`}
              />
            ))}
          </Row>
        </Section>

        <Section title="Date and time">
          <Row>
            <DatePicker
              label="Due date"
              value={due}
              onChange={setDue}
              testID="kit-date"
            />
            <TimePicker
              label="Due time"
              value={dueTime}
              onChange={setDueTime}
              testID="kit-time"
            />
          </Row>
        </Section>

        <Section title="Text box">
          <Field
            label="Notes"
            placeholder="Add notes"
            multiline
            testID="kit-notes"
          />
        </Section>

        <Section title="Quick add">
          <QuickAdd label="Add a Task" onAdd={addItem} testID="kit-quick-add" />
          {items.map((item, i) => (
            <Text key={i}>{item}</Text>
          ))}
        </Section>

        <Section title="SettingsLayout, FormSection and SettingsRow">
          <SettingsLayout
            title="Preferences"
            sections={SECTIONS}
            active={section}
            onSelect={setSection}
            renderPage={() => (
              <View style={{ gap: space.lg }}>
                <FormSection title="Hijri dates">
                  <SettingsRow
                    label="Show hijri dates"
                    caption="Next to each date: 19 Jumada II 1448."
                  >
                    <Switch
                      label="Show hijri dates"
                      hideLabel
                      value={hijri}
                      onValueChange={setHijri}
                    />
                  </SettingsRow>
                  <SettingsRow label="First day of week" wide>
                    <Select
                      label="First day of week"
                      hideLabel
                      value={option}
                      options={OPTIONS}
                      onChange={setOption}
                    />
                  </SettingsRow>
                </FormSection>
                <FormSection title="About">
                  <SettingsRow label="Version">
                    <Text tone="textMuted">1.0.0</Text>
                  </SettingsRow>
                </FormSection>
              </View>
            )}
          />
        </Section>

        <Section title="Sheet, Menu and Fab">
          <Row>
            <Button
              title="Open sheet"
              kind="secondary"
              onPress={() => setSheet(true)}
              testID="kit-open-sheet"
            />
            <View ref={menuAnchor} collapsable={false}>
              <Button
                title="Open menu"
                kind="secondary"
                onPress={() => setMenu(true)}
                testID="kit-open-menu"
              />
            </View>
          </Row>
          {/* The Fab floats space.lg above its container's bottom. */}
          <View style={{ height: control.fab + space.lg }}>
            <Fab label="Add" onPress={noop} testID="kit-fab" />
          </View>
        </Section>
      </View>

      <Sheet visible={sheet} title="Sheet" onClose={() => setSheet(false)}>
        <View testID="kit-sheet-body" style={{ gap: space.sm }}>
          <Text>Sheet body text.</Text>
          <Field label="Sheet field" placeholder="Placeholder" />
          <Button title="Sheet action" onPress={noop} />
        </View>
      </Sheet>
      <Dialog
        visible={dialog}
        title="Delete this Task?"
        onClose={() => setDialog(false)}
        actions={
          <ActionBar
            primary={
              <Button
                title="Delete"
                kind="danger"
                onPress={() => setDialog(false)}
              />
            }
          >
            <Button
              title="Cancel"
              kind="secondary"
              onPress={() => setDialog(false)}
            />
          </ActionBar>
        }
      >
        <Text>It leaves every list it is on. This cannot be undone.</Text>
      </Dialog>
      <Menu
        visible={menu}
        anchor={menuAnchor}
        onClose={() => setMenu(false)}
        title="Menu"
      >
        <ListRow title="First item" onPress={() => setMenu(false)} />
        <ListRow
          title="Second item"
          divider={false}
          onPress={() => setMenu(false)}
        />
      </Menu>
    </Screen>
  );
}
