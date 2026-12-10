import { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import type { HostInstance, LayoutRectangle } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useI18n } from '../../core/i18n';
import {
  Banner,
  Badge,
  Button,
  Card,
  Fab,
  Icon,
  Menu,
  Row,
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
  useToast,
} from '../../core/ui';
import { useSavedLocations } from '../locations';
import { TaskEditor, useTasks } from '../tasks';
import { CreateRows } from './components/CreateRows';
import { Greeting } from './components/Greeting';
import { ModuleCard } from './components/ModuleCard';
import { useDashboard } from './hooks/useDashboard';
import {
  MODULES,
  dragResize,
  dropMove,
  moduleDefinition,
  platformOf,
  visibleDestinations,
} from './model';
import type { DestinationKey, LayoutAction, ModuleKey } from './model';

/** The home screen: this platform's Layout of enabled Modules, with Arrange mode and the account's Modules. */
export default function DashboardScreen() {
  const { ready, enabled, shown, hidden, act, setEnabled } = useDashboard();
  const saved = useSavedLocations();
  // Any Saved Location ends the card: the Default arrives only with the download after the backend fills it.
  const noLocation = saved.ready && saved.locations.length === 0;
  const { t } = useI18n();
  const rtl = useIsRTL();
  const { space, grid, control } = useTheme();
  const tasks = useTasks();
  const columns = useGridColumns();
  const compact = columns === 1;
  const destinations = visibleDestinations(enabled);
  const addAnchor = useRef<HostInstance>(null);
  const [range, setRange] = useState('today');
  const [adding, setAdding] = useState(false);
  const [arranging, setArranging] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [creatingTask, setCreatingTask] = useState(false);
  const [gridWidth, setGridWidth] = useState(0);
  const rects = useRef(new Map<ModuleKey, LayoutRectangle>());
  const toast = useToast();

  // A write that fails locally is shown in a Toast, never swallowed; the synced rows stay as they were.
  const run = (write: Promise<void>) => {
    write.catch((err: unknown) =>
      toast.show({
        message: t('dashboard.saveFailed', { reason: message(err) }),
      }),
    );
  };
  const arrangeBy = (action: LayoutAction) => run(act(action));
  const platform = t(
    platformOf(Platform.OS) === 'web'
      ? 'arrange.platformWeb'
      : 'arrange.platformMobile',
  );
  // Only Task has an editor so far; the other destinations stay Coming soon.
  const creatable = new Set<DestinationKey>(['tasks']);
  const create = (key: DestinationKey) => {
    if (!creatable.has(key)) return;
    setAdding(false);
    setCreatingTask(true);
  };
  const chooser = (
    <CreateRows
      destinations={destinations}
      creatable={creatable}
      onCreate={create}
    />
  );
  // On a phone Reset and Modules move below the Layout, under the Modules it does not show.
  const arrangeTools = (
    <Row>
      <Button
        kind="ghost"
        title={t('dashboard.modules')}
        onPress={() => setChoosing(true)}
        testID="modules"
      />
      <Button
        kind="ghost"
        title={t('arrange.reset')}
        onPress={() => arrangeBy({ kind: 'reset' })}
        testID="reset"
      />
    </Row>
  );
  const done = (
    <Button
      kind="primary"
      icon="check"
      title={t('dashboard.done')}
      onPress={() => setArranging(false)}
      testID="done"
    />
  );
  const hint = (
    <Text tone="textMuted" testID="arrange-hint" style={{ flexShrink: 1 }}>
      {t(compact ? 'arrange.hintPhone' : 'arrange.hint', { platform })}
    </Text>
  );
  const cell = {
    columns,
    column: columnWidth(gridWidth, columns) + grid.gap,
    row: grid.rowHeight + grid.gap,
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Screen>
        <Greeting />
        {arranging && compact ? (
          <>
            <Row>
              <Badge
                tone="accent"
                label={t('arrange.mode')}
                testID="arrange-mode"
              />
              <View style={{ flexGrow: 1 }} />
              {done}
            </Row>
            {hint}
          </>
        ) : arranging ? (
          <Row>
            <Badge
              tone="accent"
              label={t('arrange.mode')}
              testID="arrange-mode"
            />
            {hint}
            <View style={{ flexGrow: 1 }} />
            {arrangeTools}
            {done}
          </Row>
        ) : (
          <Row>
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
            <View style={{ flexGrow: 1 }} />
            <Button
              kind="ghost"
              icon="grid"
              title={t('dashboard.arrange')}
              onPress={() => setArranging(true)}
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
          </Row>
        )}
        {!ready ? (
          <Banner tone="info" testID="waiting">
            {t('dashboard.waiting')}
          </Banner>
        ) : null}
        {ready ? (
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
                place={saved.defaultLocation?.name ?? ''}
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
        ) : null}
        {ready && arranging && hidden.length > 0 ? (
          <View style={{ gap: space.sm }}>
            <Text variant="heading" testID="hidden-heading">
              {t('arrange.hidden')}
            </Text>
            {hidden.map((module) => (
              <Card key={module}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.sm,
                  }}
                >
                  <Icon name={moduleDefinition(module).icon} tone="accent" />
                  <Text style={{ flex: 1 }}>
                    {t(moduleDefinition(module).titleKey)}
                  </Text>
                  <Button
                    kind="secondary"
                    title={t('arrange.add', {
                      module: t(moduleDefinition(module).titleKey),
                    })}
                    onPress={() => arrangeBy({ kind: 'add', module })}
                    testID={`add-${module}`}
                  />
                </View>
              </Card>
            ))}
          </View>
        ) : null}
        {arranging && compact ? arrangeTools : null}
        {/* Room to scroll the last Module clear of the floating Add. */}
        {compact ? (
          <View style={{ height: control.fab + 2 * space.lg }} />
        ) : null}
      </Screen>
      {compact && !arranging ? (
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
          {chooser}
        </Sheet>
      ) : (
        <Menu
          visible={adding}
          anchor={addAnchor}
          title={t('dashboard.create')}
          closeLabel={t('dashboard.close')}
          onClose={() => setAdding(false)}
        >
          {chooser}
        </Menu>
      )}
      {creatingTask ? (
        <TaskEditor
          tasks={tasks}
          create={{ listId: tasks.defaultListId, dueDate: tasks.today }}
          onClose={() => setCreatingTask(false)}
        />
      ) : null}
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
                  : saved.defaultLocation
                    ? t('locations.readsDefault', {
                        name: saved.defaultLocation.name ?? '',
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
