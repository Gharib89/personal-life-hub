import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useI18n } from '../../core/i18n';
import {
  Badge,
  Button,
  EmptyState,
  Field,
  ListRow,
  LoadingState,
  SegmentedTabs,
  Select,
  Text,
  useTheme,
} from '../../core/ui';
import { useRates } from './hooks/useRates';
import { convert, history, parseAmount, watchlistView } from './model';

type RatesView = 'watchlist' | 'convert' | 'history';

/** How many days the history view lists, so it fits the Module's frame. */
const HISTORY_DAYS = 5;

/**
 * The Rates Module's body on the Layout: a converter, shown first, into the base currency or another the User
 * picks; the Watchlist in the User's base currency; and a short history, one at a time behind tabs so each fits the Module's frame. The retrieval time
 * and a stale mark (BR-13) sit above every view. All of it comes from the synced snapshots, and it shows values
 * and times only, never a reading of them (BR-16). Before the device's first sync it waits; synced with no
 * snapshot it says rates are unavailable (BR-14), an empty state with nothing to retry, since rates arrive by
 * sync from the backend's daily fetch. An empty Watchlist says so over the field that adds one.
 */
export function RatesModule() {
  const { t, format } = useI18n();
  const { colors, space, control } = useTheme();
  const { synced, snapshots, base, watchlist, currencies, now, setWatchlist } =
    useRates();
  const [view, setView] = useState<RatesView>('convert');
  const [amount, setAmount] = useState('1');
  const [from, setFrom] = useState<string | null>(null);
  const [into, setInto] = useState<string | null>(null);
  const [historyOf, setHistoryOf] = useState<string | null>(null);

  const list = watchlistView(snapshots, base, watchlist, now);
  if (!list)
    return synced ? (
      // Nothing to retry: rates reach a device only by sync, after the backend's daily fetch.
      <EmptyState
        testID="rates-unavailable"
        icon="clock"
        title={t('rates.unavailable')}
        body={t('rates.unavailableBody')}
      />
    ) : (
      <LoadingState
        testID="rates-waiting"
        title={t('rates.waiting')}
        label={t('rates.waitingBody')}
      />
    );

  // Below one, a fixed number of decimals would round a weak currency in a strong base to 0, so keep its
  // significant digits instead.
  const number = (n: number) =>
    format.number(
      n,
      Math.abs(n) < 1
        ? { maximumSignificantDigits: 4 }
        : { maximumFractionDigits: 4 },
    );
  const inBase = (value: number | null) =>
    value === null
      ? t('rates.notListed')
      : t('rates.value', { value: number(value), base });
  // Each currency is named as Preferences names the base currency (DESIGN: "US dollar (USD)"), so a search
  // finds it by name or code; the closed field keeps the code, which fits beside the amount.
  const options = (codes: string[]) =>
    codes.map((code) => {
      const name = format.currency(code);
      return {
        value: code,
        label: name === code ? code : t('rates.currencyOption', { name, code }),
        short: code,
      };
    });

  const shown = list.rows.map((r) => r.code);
  const others = currencies.filter((c) => c !== base);
  const fromCode = from ?? shown[0] ?? others[0] ?? base;
  const intoCode = into ?? base;
  const parsed = parseAmount(amount);
  const result =
    parsed === null ? null : convert(snapshots, parsed, fromCode, intoCode);
  // A Watchlist holding only the base leaves nothing to chart, so History offers the other stored currencies.
  const historyChoices = shown.length > 0 ? shown : others;
  const historyCode = historyOf ?? historyChoices[0];
  const search = { label: t('rates.search'), close: t('rates.close') };

  // The frame has a fixed height and hides what overflows (ADR 0015): each view fits it at the default size,
  // and a long Watchlist scrolls inside it rather than being cut off.
  return (
    <ScrollView
      testID="rates"
      style={{ flex: 1 }}
      contentContainerStyle={{ gap: space.sm }}
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled
    >
      <SegmentedTabs
        testID="rates-view"
        fill
        value={view}
        onChange={(v) => setView(v as RatesView)}
        options={[
          { value: 'convert', label: t('rates.converter') },
          { value: 'watchlist', label: t('rates.watchlist') },
          { value: 'history', label: t('rates.history') },
        ]}
      />
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}
      >
        <Text testID="rates-retrieved" variant="caption" tone="textMuted">
          {t('rates.retrieved', {
            date: format.date(list.retrievedAt),
            time: format.time(list.retrievedAt),
          })}
        </Text>
        {list.stale ? (
          <Badge testID="rates-stale" tone="signal" label={t('rates.stale')} />
        ) : null}
      </View>

      {view === 'watchlist' ? (
        <View>
          {list.rows.length === 0 ? (
            <EmptyState
              testID="rates-watchlist-empty"
              title={t('rates.emptyWatchlist')}
              body={t('rates.emptyWatchlistBody', { base })}
            />
          ) : null}
          {list.rows.map((r) => (
            <View key={r.code} testID={`rate-${r.code}`}>
              <ListRow
                title={t('rates.pair', { one: number(1), code: r.code })}
                subtitle={
                  r.previousClose === null
                    ? undefined
                    : t('rates.previousClose', {
                        value: number(r.previousClose),
                        base,
                      })
                }
                trailing={
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: space.sm,
                    }}
                  >
                    <Text weight="medium">{inBase(r.value)}</Text>
                    <Button
                      kind="ghost"
                      icon="close"
                      iconOnly
                      title={t('rates.remove', { code: r.code })}
                      testID={`remove-${r.code}`}
                      onPress={() =>
                        void setWatchlist(watchlist.filter((c) => c !== r.code))
                      }
                    />
                  </View>
                }
              />
            </View>
          ))}
          <Select
            testID="rates-add"
            label={t('rates.add')}
            search={search}
            placeholder={t('rates.choose')}
            value=""
            options={options(others.filter((c) => !watchlist.includes(c)))}
            onChange={(code) => void setWatchlist([...watchlist, code])}
          />
        </View>
      ) : null}

      {view === 'convert' ? (
        <View style={{ gap: space.sm }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              gap: space.sm,
            }}
          >
            <View style={{ flex: 1 }}>
              <Field
                testID="rates-amount"
                label={t('rates.amount')}
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Select
                testID="rates-currency"
                label={t('rates.currency')}
                search={search}
                value={fromCode}
                options={options(currencies)}
                onChange={setFrom}
              />
            </View>
          </View>
          <View
            style={{ height: control.hairline, backgroundColor: colors.border }}
          />
          {/* Under a hairline, the answer mirrors the row above: what it converts and its value in title style,
              beside the currency it is in, the base until the User picks another. */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              gap: space.sm,
            }}
          >
            <View style={{ flex: 1, gap: space.xs }}>
              {parsed === null ? null : (
                <>
                  <Text
                    testID="rates-result-of"
                    variant="caption"
                    tone="textMuted"
                  >
                    {t('rates.resultOf', {
                      amount: number(parsed),
                      code: fromCode,
                    })}
                  </Text>
                  <View
                    style={{
                      minHeight: control.height,
                      justifyContent: 'center',
                    }}
                  >
                    <Text
                      testID="rates-result"
                      variant="title"
                      numberOfLines={1}
                    >
                      {result === null ? t('rates.notListed') : number(result)}
                    </Text>
                  </View>
                </>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Select
                testID="rates-into"
                label={t('rates.into')}
                search={search}
                value={intoCode}
                options={options(currencies)}
                onChange={setInto}
              />
            </View>
          </View>
        </View>
      ) : null}

      {view === 'history' && historyCode ? (
        <View>
          <Select
            testID="rates-history-of"
            label={t('rates.historyOf')}
            value={historyCode}
            options={options(historyChoices)}
            onChange={setHistoryOf}
          />
          {history(snapshots, historyCode, base)
            .slice(0, HISTORY_DAYS)
            .map((h) => (
              <View key={h.day} testID={`history-${h.day}`}>
                <ListRow
                  title={format.day(h.day)}
                  trailing={<Text>{inBase(h.value)}</Text>}
                />
              </View>
            ))}
        </View>
      ) : null}
    </ScrollView>
  );
}
