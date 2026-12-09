import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useI18n } from '../../core/i18n';
import {
  Badge,
  Button,
  ErrorState,
  Field,
  ListRow,
  Select,
  Text,
  useTheme,
} from '../../core/ui';
import { useRates } from './hooks/useRates';
import { convert, history, parseAmount, watchlistView } from './model';

/**
 * The Rates Module's body on the Layout: the Watchlist in the User's base currency with the retrieval time
 * and a stale mark (BR-13), a converter and a short history, all from the synced snapshots. It shows values
 * and times only, never a reading of them (BR-16). With no snapshot ever synced it says so (BR-14); there is
 * nothing for it to retry, since rates arrive by sync from the backend's daily fetch.
 */
export function RatesModule() {
  const { t, format } = useI18n();
  const { space } = useTheme();
  const { snapshots, base, watchlist, currencies, now, setWatchlist } =
    useRates();
  const [amount, setAmount] = useState('1');
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [historyOf, setHistoryOf] = useState<string | null>(null);

  const view = watchlistView(snapshots, base, watchlist, now);
  if (!view)
    return (
      <ErrorState
        testID="rates-unavailable"
        title={t('rates.unavailable')}
        body={t('rates.unavailableBody')}
      />
    );

  const number = (n: number) => format.number(n, { maximumFractionDigits: 4 });
  const inBase = (value: number | null) =>
    value === null
      ? t('rates.notListed')
      : t('rates.value', { value: number(value), base });
  const options = (codes: string[]) =>
    codes.map((code) => ({ value: code, label: code }));

  const shown = view.rows.map((r) => r.code);
  const fromCode = from ?? shown[0] ?? 'USD';
  const toCode = to ?? base;
  const parsed = parseAmount(amount);
  const result =
    parsed === null ? null : convert(snapshots, parsed, fromCode, toCode);
  const historyCode = historyOf ?? shown[0];

  // The Module's frame has a fixed height and hides what overflows (ADR 0015), so the body scrolls inside it.
  return (
    <ScrollView
      testID="rates"
      style={{ flex: 1 }}
      contentContainerStyle={{ gap: space.md }}
      nestedScrollEnabled
    >
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}
      >
        <Text testID="rates-retrieved" variant="caption" tone="textMuted">
          {t('rates.retrieved', {
            date: format.date(view.retrievedAt),
            time: format.time(view.retrievedAt),
          })}
        </Text>
        {view.stale ? (
          <Badge testID="rates-stale" tone="signal" label={t('rates.stale')} />
        ) : null}
      </View>

      <View>
        <Text variant="heading">{t('rates.watchlist')}</Text>
        {view.rows.map((r) => (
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
                  <Text>{inBase(r.value)}</Text>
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
          value=""
          options={options(
            currencies.filter((c) => c !== base && !watchlist.includes(c)),
          )}
          onChange={(code) => void setWatchlist([...watchlist, code])}
        />
      </View>

      <View style={{ gap: space.sm }}>
        <Text variant="heading">{t('rates.converter')}</Text>
        <Field
          testID="rates-amount"
          label={t('rates.amount')}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
        />
        <Select
          testID="rates-from"
          label={t('rates.from')}
          value={fromCode}
          options={options(currencies)}
          onChange={setFrom}
        />
        <Select
          testID="rates-to"
          label={t('rates.to')}
          value={toCode}
          options={options(currencies)}
          onChange={setTo}
        />
        {parsed === null ? null : (
          <Text testID="rates-result">
            {result === null
              ? t('rates.notListed')
              : t('rates.result', {
                  amount: number(parsed),
                  from: fromCode,
                  result: number(result),
                  to: toCode,
                })}
          </Text>
        )}
      </View>

      {historyCode ? (
        <View>
          <Text variant="heading">{t('rates.history')}</Text>
          <Select
            testID="rates-history-of"
            label={t('rates.historyOf')}
            value={historyCode}
            options={options(shown)}
            onChange={setHistoryOf}
          />
          {history(snapshots, historyCode, base)
            .slice(0, 7)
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
