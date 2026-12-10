import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useI18n } from '../../core/i18n';
import {
  Badge,
  Banner,
  Button,
  EmptyState,
  Field,
  FormSection,
  Icon,
  ListRow,
  LoadingState,
  Screen,
  Text,
  message,
  useTheme,
} from '../../core/ui';
import type { BannerTone } from '../../core/ui';
import { useSavedLocations } from './hooks/useSavedLocations';
import { placeLine } from './model';
import type { FoundPlace, Place } from './model';

/**
 * The User's Saved Locations, the Default Location marked, and adding one by place-name search or from the
 * device's position. Location permission is asked for only by Use my position.
 */
export default function LocationsScreen() {
  const {
    ready,
    locations,
    defaultLocation,
    search,
    fromPosition,
    add,
    makeDefault,
  } = useSavedLocations();
  const { t } = useI18n();
  const { space } = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>();
  const [chosen, setChosen] = useState<FoundPlace>();
  const [name, setName] = useState('');
  const [notice, setNotice] = useState<{ text: string; tone: BannerTone }>();
  const fail = (text: string) => setNotice({ text, tone: 'error' });
  const [busy, setBusy] = useState(false);

  // Each action clears the last notice, and shows a failure rather than swallowing it.
  const run = async (action: () => Promise<void>) => {
    setNotice(undefined);
    setBusy(true);
    try {
      await action();
    } catch (err) {
      fail(t('locations.saveFailed', { reason: message(err) }));
    } finally {
      setBusy(false);
    }
  };
  const choose = (place: FoundPlace) => {
    setChosen(place);
    setName(place.place ?? '');
  };

  // Enter submits too, so the Search button's guard lives here.
  const find = () => {
    if (busy || query.trim() === '') return;
    return run(async () => {
      setChosen(undefined);
      const found = await search(query);
      if ('outcome' in found) {
        setResults(undefined);
        fail(t('locations.searchFailed', { reason: found.reason }));
      } else {
        setResults(found);
        if (found.length === 0)
          setNotice({
            text: t('locations.noResults', { query: query.trim() }),
            tone: 'info',
          });
      }
    });
  };
  const usePosition = () =>
    run(async () => {
      setResults(undefined);
      const found = await fromPosition();
      if (found.outcome === 'found') choose(found.place);
      else if (found.outcome === 'denied') fail(t('locations.denied'));
      else fail(t('locations.positionFailed', { reason: found.reason }));
    });
  const save = (place: FoundPlace) =>
    run(async () => {
      await add(name, place);
      setChosen(undefined);
      setResults(undefined);
      setQuery('');
    });

  return (
    // A settings page, laid out as the Approved Preferences pages are: from the top, each part a FormSection.
    <Screen width="form">
      <View style={{ gap: space.lg }}>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}
        >
          <Button
            kind="ghost"
            icon="back"
            iconOnly
            title={t('locations.back')}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace('/')
            }
            testID="back"
          />
          <View style={{ flex: 1 }}>
            <Text variant="title">{t('locations.title')}</Text>
            <Text variant="caption" tone="textMuted">
              {t('locations.caption')}
            </Text>
          </View>
        </View>
        {!ready ? (
          <LoadingState testID="waiting" label={t('locations.waiting')} />
        ) : locations.length === 0 ? (
          <EmptyState
            testID="no-locations"
            title={t('locations.empty')}
            body={t('locations.emptyHint')}
          />
        ) : (
          <FormSection title={t('locations.yours')} testID="locations">
            {locations.map((l) => (
              <ListRow
                key={l.id}
                testID={`location-${l.name}`}
                leading={<Icon name="pin" tone="textMuted" />}
                title={l.name ?? ''}
                subtitle={placeLine(l)}
                divider={false}
                trailing={
                  l.id === defaultLocation?.id ? (
                    <Badge
                      tone="highlight"
                      label={t('locations.default')}
                      testID="default-badge"
                    />
                  ) : (
                    <Button
                      kind="ghost"
                      title={t('locations.makeDefault')}
                      onPress={() => run(() => makeDefault(l.id))}
                      testID={`make-default-${l.name}`}
                    />
                  )
                }
              />
            ))}
          </FormSection>
        )}
        {ready ? (
          <FormSection title={t('locations.add')}>
            <View style={{ gap: space.sm, paddingVertical: space.md }}>
              <Field
                label={t('locations.search')}
                icon="search"
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={find}
                testID="place-query"
              />
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: space.sm,
                }}
              >
                <Button
                  kind="secondary"
                  icon="search"
                  title={t('locations.searchButton')}
                  onPress={find}
                  disabled={busy || query.trim() === ''}
                  testID="search-place"
                />
                <Button
                  kind="ghost"
                  icon="locate"
                  title={t('locations.usePosition')}
                  onPress={usePosition}
                  disabled={busy}
                  testID="use-position"
                />
              </View>
              {notice ? (
                <Banner tone={notice.tone} testID="locations-notice">
                  {notice.text}
                </Banner>
              ) : null}
              {results && !chosen
                ? results.map((r, i) => (
                    <ListRow
                      key={`${r.latitude},${r.longitude},${i}`}
                      testID={`result-${i}`}
                      title={r.place}
                      subtitle={[r.region, r.country]
                        .filter(Boolean)
                        .join(', ')}
                      onPress={() => choose(r)}
                      divider={i < results.length - 1}
                      chevron
                    />
                  ))
                : null}
              {chosen ? (
                <View testID="chosen" style={{ gap: space.sm }}>
                  {chosen.place ? (
                    <Text tone="textMuted">{placeLine(chosen)}</Text>
                  ) : null}
                  <Field
                    label={t('locations.name')}
                    value={name}
                    onChangeText={setName}
                    testID="location-name"
                  />
                  <View style={{ flexDirection: 'row', gap: space.sm }}>
                    <Button
                      title={t('locations.save')}
                      onPress={() => save(chosen)}
                      disabled={busy || name.trim() === ''}
                      testID="save-location"
                    />
                    <Button
                      kind="ghost"
                      title={t('locations.cancel')}
                      onPress={() => setChosen(undefined)}
                      testID="cancel-location"
                    />
                  </View>
                </View>
              ) : null}
            </View>
          </FormSection>
        ) : null}
      </View>
    </Screen>
  );
}
