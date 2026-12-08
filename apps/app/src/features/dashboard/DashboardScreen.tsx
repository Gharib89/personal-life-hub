import { useRef, useState } from 'react';
import { View } from 'react-native';
import type { HostInstance, LayoutRectangle } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useI18n } from '../../core/i18n';
import {
  Banner,
  Button,
  Fab,
  LoadingState,
  Menu,
  Screen,
  SegmentedTabs,
  Sheet,
  Switch,
  Text,
  columnWidth,
  message,
  useGridColumns,
  useIsRTL,
  useTheme,
} from '../../core/ui';
import { useSavedLocations } from '../locations';
import { CreateRows } from './components/CreateRows';
import { Greeting } from './components/Greeting';
import { ModuleCard } from './components/ModuleCard';
import { useDashboard } from './hooks/useDashboard';
import {
  MODULES,
  dragResize,
  dropMove,
  moduleDefinition,
  visibleDestinations,
} from './model';
import type { LayoutAction, ModuleKey } from './model';

/** The home screen: this platform's Layout of enabled Modules, with Arrange mode and the account's Modules. */
export default function DashboardScreen() {
  const { ready, enabled, shown, hidden, act, setEnabled } = useDashboard();
  const places = useSavedLocations();
  // Any Saved Location ends the card: the Default arrives only with the download after the backend fills it.
  const noLocation = places.ready && places.locations.length === 0;
  const { t } = useI18n();
  const rtl = useIsRTL();
  const { space, grid, control } = useTheme();
  const columns = useGridColumns();
  const compact = columns === 1;
  const destinations = visibleDestinations(enabled);
  const addAnchor = useRef<HostInstance>(null);
  const [range, setRange] = useState('today');
  const [adding, setAdding] = useState(false);
  const [arranging, setArranging] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [failed, setFailed] = useState<string>();
  const [gridWidth, setGridWidth] = useState(0);
  const rects = useRef(new Map<ModuleKey, LayoutRectangle>());

  // A write that fails locally is shown, never swallowed; the synced rows stay as they were.
  const run = (write: Promise<void>) => {
    setFailed(undefined);
    write.catch((err: unknown) => setFailed(message(err)));
  };
  const arrangeBy = (action: LayoutAction) => run(act(action));
  const cell = {
    columns,
    column: columnWidth(gridWidth, columns) + grid.gap,
    row: grid.rowHeight + grid.gap,
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Screen>
        <Greeting />
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: space.sm,
          }}
        >
          <SegmentedTabs
            testID="range"
            value={range}
            onChange={setRange}
            options={[
              { value: 'today', label: t('dashboard.today') },
              { value: 'week', label: t('dashboard.week') },
              { value: 'month', label: t('dashboard.month') },
            ]}
          />
          {/* From 768 px, grows to push the buttons to the end; below it, Arrange sits beside the range. */}
          {compact ? null : <View style={{ flexGrow: 1 }} />}
          <Button
            kind={arranging ? 'primary' : 'ghost'}
            icon="grid"
            iconOnly={compact}
            title={t(arranging ? 'dashboard.done' : 'dashboard.arrange')}
            onPress={() => setArranging(!arranging)}
            testID="arrange"
          />
          {compact ? null : (
            <View ref={addAnchor} collapsable={false}>
              <Button
                kind="highlight"
                icon="plus"
                title={t('dashboard.add')}
                onPress={() => setAdding(true)}
                testID="add"
              />
            </View>
          )}
        </View>
        {failed ? (
          <Banner tone="error" testID="dashboard-failed">
            {t('dashboard.saveFailed', { reason: failed })}
          </Banner>
        ) : null}
        {!ready ? (
          <LoadingState testID="waiting" label={t('dashboard.waiting')} />
        ) : (
          <View
            testID="layout"
            onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: grid.gap }}
          >
            {shown.map((module, index) => (
              <ModuleCard
                key={module.module}
                module={module}
                first={index === 0}
                last={index === shown.length - 1}
                columns={columns}
                gridWidth={gridWidth}
                arranging={arranging}
                noLocation={noLocation}
                act={arrangeBy}
                onMeasure={(rect) => rects.current.set(module.module, rect)}
                onDrop={(by) =>
                  arrangeBy({
                    kind: 'move',
                    module: module.module,
                    by: dropMove(
                      shown.map(
                        (m) =>
                          rects.current.get(m.module) ?? {
                            x: 0,
                            y: 0,
                            width: 0,
                            height: 0,
                          },
                      ),
                      index,
                      by,
                    ),
                  })
                }
                onResize={(by) =>
                  arrangeBy({
                    kind: 'resize',
                    module: module.module,
                    size: dragResize(module, by, cell, rtl),
                  })
                }
              />
            ))}
          </View>
        )}
        {ready && arranging ? (
          <View style={{ gap: space.sm }}>
            {hidden.length > 0 ? (
              <Text variant="heading">{t('arrange.hidden')}</Text>
            ) : null}
            {hidden.map((module) => (
              <Button
                key={module}
                kind="secondary"
                icon="plus"
                title={t('arrange.add', {
                  module: t(moduleDefinition(module).titleKey),
                })}
                onPress={() => arrangeBy({ kind: 'add', module })}
                testID={`add-${module}`}
              />
            ))}
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button
                kind="ghost"
                title={t('arrange.reset')}
                onPress={() => arrangeBy({ kind: 'reset' })}
                testID="reset"
              />
              <Button
                kind="secondary"
                title={t('dashboard.modules')}
                onPress={() => setChoosing(true)}
                testID="modules"
              />
            </View>
          </View>
        ) : null}
        {/* Room to scroll the last Module clear of the floating Add. */}
        {compact ? <View style={{ height: control.fab }} /> : null}
      </Screen>
      {compact ? (
        <Fab
          label={t('dashboard.add')}
          onPress={() => setAdding(true)}
          testID="add"
        />
      ) : null}
      {compact ? (
        <Sheet
          visible={adding}
          title={t('dashboard.create')}
          closeLabel={t('dashboard.close')}
          onClose={() => setAdding(false)}
        >
          <CreateRows destinations={destinations} />
        </Sheet>
      ) : (
        <Menu
          visible={adding}
          anchor={addAnchor}
          title={t('dashboard.create')}
          closeLabel={t('dashboard.close')}
          onClose={() => setAdding(false)}
        >
          <CreateRows destinations={destinations} />
        </Menu>
      )}
      <Sheet
        visible={choosing}
        title={t('dashboard.modules')}
        closeLabel={t('dashboard.close')}
        onClose={() => setChoosing(false)}
      >
        <Text tone="textMuted">{t('dashboard.modulesHint')}</Text>
        {MODULES.map((m) => (
          <View key={m.key}>
            <Switch
              label={t(m.titleKey)}
              value={enabled.has(m.key)}
              onValueChange={(on) => run(setEnabled(m.key, on))}
              testID={`enable-${m.key}`}
            />
            {/* A Module that needs a place states which Saved Location it reads (ADR 0003). */}
            {m.reads ? (
              <Text
                variant="caption"
                tone="textMuted"
                testID={`reads-${m.key}`}
              >
                {m.reads === 'every'
                  ? t('locations.readsEvery')
                  : places.defaultLocation
                    ? t('locations.readsDefault', {
                        name: places.defaultLocation.name ?? '',
                      })
                    : t('locations.readsNone')}
              </Text>
            ) : null}
          </View>
        ))}
      </Sheet>
    </GestureHandlerRootView>
  );
}
