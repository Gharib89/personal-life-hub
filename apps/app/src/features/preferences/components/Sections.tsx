import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { signOut, useSessionState } from '../../../core/auth';
import { useI18n, useMinuteClock } from '../../../core/i18n';
import type { Language } from '../../../core/i18n';
import {
  Badge,
  Banner,
  Button,
  EmptyState,
  Field,
  FormSection,
  Icon,
  ListRow,
  message,
  Select,
  SettingsRow,
  Switch,
  Text,
  useTheme,
} from '../../../core/ui';
import type { TaskListOption } from '../model';
import { AiSwitch } from './AiSwitch';
import type { Autosave } from './useAutosave';

const LANGUAGES: Language[] = ['en', 'ar'];
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
// A day either way covers a local moon sighting that differs from Umm al-Qura's count.
const ADJUSTMENTS = [-1, 0, 1];

export function ProfileSection({ form }: { form: Autosave }) {
  const { t } = useI18n();
  const email = useSessionState().session?.user.email;
  return (
    <FormSection title={t('preferences.you')}>
      <SettingsRow
        testID="row-display-name"
        label={t('preferences.displayName')}
        caption={t('preferences.displayNameCaption')}
        status={form.status('display-name')}
        wide
      >
        <Field
          testID="display-name"
          label={t('preferences.displayName')}
          hideLabel
          value={form.shown.displayName}
          onChangeText={(v) => form.type({ displayName: v })}
          onBlur={() => form.leave('display-name', 'displayName')}
          onSubmitEditing={() => form.leave('display-name', 'displayName')}
          autoCapitalize="words"
        />
      </SettingsRow>
      {email ? (
        <SettingsRow
          label={t('preferences.email')}
          caption={t('preferences.emailCaption')}
        >
          <Text tone="textMuted">{email}</Text>
        </SettingsRow>
      ) : null}
    </FormSection>
  );
}

export function RegionSection({
  form,
  defaultLocation,
}: {
  form: Autosave;
  /** The Default Location's name, if there is one. */
  defaultLocation: string | null;
}) {
  const { t, format } = useI18n();
  const router = useRouter();
  const now = useMinuteClock();
  const { shown } = form;
  const adjustment = Number(shown.hijriAdjustment);
  // A two-day shift an earlier version saved stays an option until it is changed, as a Time picker keeps a time
  // between its half hours.
  const adjustments = ADJUSTMENTS.includes(adjustment)
    ? ADJUSTMENTS
    : [...ADJUSTMENTS, adjustment].sort((a, b) => a - b);
  const shift = (n: number) =>
    n === 0
      ? t('preferences.hijriNone')
      : t(
          Math.abs(n) === 1 ? 'preferences.hijriDay' : 'preferences.hijriDays',
          {
            n: format.number(n, { signDisplay: 'exceptZero' }),
          },
        );
  return (
    <>
      <FormSection title={t('preferences.language')}>
        <SettingsRow
          testID="row-language"
          label={t('preferences.language')}
          caption={t('preferences.languageCaption')}
          status={form.status('language')}
          wide
        >
          <Select
            testID="language"
            label={t('preferences.language')}
            hideLabel
            value={shown.language}
            options={LANGUAGES.map((l) => ({
              value: l,
              label: t(`language.${l}`),
            }))}
            // Select answers with one of the option values above, all languages.
            onChange={(v) => void form.chooseLanguage(v as Language)}
          />
        </SettingsRow>
      </FormSection>
      <FormSection title={t('preferences.time')}>
        <SettingsRow
          testID="row-time-zone"
          label={t('preferences.timeZone')}
          caption={t('preferences.timeZoneCaption')}
          status={form.status('time-zone')}
          wide
        >
          <Field
            testID="time-zone"
            label={t('preferences.timeZone')}
            hideLabel
            value={shown.timeZone}
            onChangeText={(v) => form.type({ timeZone: v })}
            onBlur={() => form.leave('time-zone', 'timeZone')}
            onSubmitEditing={() => form.leave('time-zone', 'timeZone')}
          />
        </SettingsRow>
        <SettingsRow
          testID="row-first-day"
          label={t('preferences.firstDay')}
          status={form.status('first-day')}
          wide
        >
          <Select
            testID="first-day"
            label={t('preferences.firstDay')}
            hideLabel
            value={shown.firstDay}
            options={WEEKDAYS.map((d) => ({
              value: String(d),
              label: format.weekday(d),
            }))}
            onChange={(v) => form.commit('first-day', { firstDay: v })}
          />
        </SettingsRow>
      </FormSection>
      <FormSection title={t('preferences.hijriDates')}>
        <SettingsRow
          testID="row-hijri"
          label={t('preferences.hijri')}
          // Today as the saved Preferences render it, so the User can check the adjustment against their local
          // announcement.
          caption={
            shown.hijriDisplay
              ? t('preferences.hijriCaption', { date: format.date(now) })
              : undefined
          }
          status={form.status('hijri')}
        >
          <Switch
            testID="hijri"
            label={t('preferences.hijri')}
            hideLabel
            value={shown.hijriDisplay}
            onValueChange={(v) => form.commit('hijri', { hijriDisplay: v })}
          />
        </SettingsRow>
        {shown.hijriDisplay ? (
          <SettingsRow
            testID="row-hijri-adjustment"
            label={t('preferences.hijriAdjustment')}
            caption={t('preferences.hijriAdjustmentCaption')}
            status={form.status('hijri-adjustment')}
            wide
          >
            <Select
              testID="hijri-adjustment"
              label={t('preferences.hijriAdjustment')}
              hideLabel
              value={shown.hijriAdjustment}
              options={adjustments.map((n) => ({
                value: String(n),
                label: shift(n),
              }))}
              onChange={(v) =>
                form.commit('hijri-adjustment', { hijriAdjustment: v })
              }
            />
          </SettingsRow>
        ) : null}
      </FormSection>
      {/* The Default Location is a Preference, kept with the Saved Locations it is one of. */}
      <FormSection title={t('locations.title')}>
        <ListRow
          testID="saved-locations"
          leading={<Icon name="pin" tone="textMuted" />}
          title={t('locations.title')}
          subtitle={
            defaultLocation !== null
              ? t('locations.defaultIs', { name: defaultLocation })
              : t('locations.noDefault')
          }
          onPress={() => router.push('/locations')}
          chevron
          divider={false}
        />
      </FormSection>
    </>
  );
}

export function UnitsSection({ form }: { form: Autosave }) {
  const { t } = useI18n();
  return (
    <>
      <FormSection title={t('preferences.weather')}>
        <SettingsRow
          testID="row-unit"
          label={t('preferences.unit')}
          status={form.status('unit')}
          wide
        >
          <Select
            testID="unit"
            label={t('preferences.unit')}
            hideLabel
            value={form.shown.unit}
            options={[
              { value: 'celsius', label: t('preferences.celsius') },
              { value: 'fahrenheit', label: t('preferences.fahrenheit') },
            ]}
            onChange={(v) => form.commit('unit', { unit: v })}
          />
        </SettingsRow>
      </FormSection>
      <FormSection title={t('preferences.money')}>
        <SettingsRow
          testID="row-currency"
          label={t('preferences.currency')}
          caption={t('preferences.currencyCaption')}
          status={form.status('currency')}
          wide
        >
          <Field
            testID="currency"
            label={t('preferences.currency')}
            hideLabel
            value={form.shown.currency}
            onChangeText={(v) => form.type({ currency: v })}
            onBlur={() => form.leave('currency', 'currency')}
            onSubmitEditing={() => form.leave('currency', 'currency')}
            autoCapitalize="characters"
          />
        </SettingsRow>
      </FormSection>
    </>
  );
}

export function TasksSection({
  form,
  taskLists,
}: {
  form: Autosave;
  taskLists: TaskListOption[];
}) {
  const { t } = useI18n();
  const { space } = useTheme();
  const router = useRouter();
  return (
    <FormSection title={t('preferences.newTasks')}>
      <SettingsRow
        testID="row-default-task-list"
        label={t('preferences.defaultTaskList')}
        caption={t('preferences.defaultTaskListCaption')}
        status={form.status('default-task-list')}
        wide
      >
        {taskLists.length > 0 ? (
          <Select
            testID="default-task-list"
            label={t('preferences.defaultTaskList')}
            hideLabel
            value={form.shown.defaultTaskList}
            options={taskLists.map((l) => ({
              value: l.id,
              label: l.name ?? '',
            }))}
            onChange={(v) =>
              form.commit('default-task-list', { defaultTaskList: v })
            }
          />
        ) : (
          <Text tone="textMuted">{t('preferences.noTaskLists')}</Text>
        )}
      </SettingsRow>
      {taskLists.length === 0 ? (
        <View
          testID="no-task-lists"
          style={{ alignItems: 'center', paddingBottom: space.md }}
        >
          <EmptyState
            title={t('preferences.noTaskLists')}
            body={t('preferences.noTaskListsBody')}
          />
          <Button
            kind="secondary"
            title={t('preferences.openTasks')}
            onPress={() => router.push('/tasks')}
          />
        </View>
      ) : null}
    </FormSection>
  );
}

export function AiSection({
  form,
  on,
  setAi,
}: {
  form: Autosave;
  on: boolean;
  setAi: (on: boolean) => Promise<void>;
}) {
  const { t } = useI18n();
  return (
    <>
      <FormSection title={t('preferences.assistant')}>
        <SettingsRow
          testID="row-ai"
          label={t('preferences.aiUse')}
          caption={t(
            on ? 'preferences.aiOnCaption' : 'preferences.aiOffCaption',
          )}
          status={form.status('ai')}
        >
          <AiSwitch
            on={on}
            setAi={(value) => form.run('ai', () => setAi(value))}
          />
        </SettingsRow>
      </FormSection>
      <Banner tone="info">{t('preferences.aiNote')}</Banner>
    </>
  );
}

// A row for a part of the Account not built yet: it says so, and offers nothing to press.
function ComingSoonRow({
  testID,
  label,
  caption,
}: {
  testID: string;
  label: string;
  caption: string;
}) {
  const { t } = useI18n();
  return (
    <SettingsRow testID={testID} label={label} caption={caption}>
      <Badge label={t('preferences.comingSoon')} />
    </SettingsRow>
  );
}

export function AccountSection() {
  const { t } = useI18n();
  // An offline sign-out fails and keeps the session; say so rather than doing nothing.
  const [signOutError, setSignOutError] = useState<string | null>(null);
  return (
    <>
      <FormSection title={t('preferences.connectedAccounts')}>
        <ComingSoonRow
          testID="row-connected-accounts"
          label={t('preferences.connectedAccountsRow')}
          caption={t('preferences.connectedAccountsCaption')}
        />
      </FormSection>
      <FormSection title={t('preferences.yourData')}>
        <ComingSoonRow
          testID="row-privacy-view"
          label={t('preferences.privacyView')}
          caption={t('preferences.privacyViewCaption')}
        />
        <ComingSoonRow
          testID="row-export"
          label={t('preferences.export')}
          caption={t('preferences.exportCaption')}
        />
      </FormSection>
      <FormSection title={t('preferences.thisDevice')}>
        <SettingsRow
          label={t('preferences.signOut')}
          caption={t('preferences.signOutCaption')}
        >
          <Button
            testID="sign-out"
            kind="secondary"
            title={t('preferences.signOut')}
            onPress={() => {
              setSignOutError(null);
              signOut().catch((err: unknown) => setSignOutError(message(err)));
            }}
          />
        </SettingsRow>
      </FormSection>
      {signOutError ? (
        <Banner testID="sign-out-error" tone="error">
          {t('preferences.signOutFailed', { reason: signOutError })}
        </Banner>
      ) : null}
      <FormSection title={t('preferences.accountDeletion')}>
        <ComingSoonRow
          testID="row-delete-account"
          label={t('preferences.deleteAccount')}
          caption={t('preferences.deleteAccountCaption')}
        />
      </FormSection>
    </>
  );
}

export function AboutSection({
  version,
  sync,
  syncError,
}: {
  version: string;
  /** The sync status, as words. */
  sync: string;
  syncError: string | null;
}) {
  const { t } = useI18n();
  return (
    <FormSection title={t('preferences.thisApp')}>
      <SettingsRow testID="row-version" label={t('preferences.appVersion')}>
        <Text tone="textMuted">{version}</Text>
      </SettingsRow>
      <SettingsRow
        testID="row-sync"
        label={t('preferences.sync')}
        caption={syncError ?? undefined}
      >
        <Text tone="textMuted" testID="sync-status">
          {sync}
        </Text>
      </SettingsRow>
    </FormSection>
  );
}
