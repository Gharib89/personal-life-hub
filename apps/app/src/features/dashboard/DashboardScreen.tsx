import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import type { LayoutRectangle } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useI18n } from '../../core/i18n';
import {
  Banner,
  Button,
  LoadingState,
  Screen,
  Sheet,
  Switch,
  Text,
  message,
  useGridColumns,
  useIsRTL,
  useTheme,
} from '../../core/ui';
import { ModuleCard } from './components/ModuleCard';
import { useDashboard } from './hooks/useDashboard';
import { MODULES, dragResize, dropMove, moduleDefinition } from './model';
import type { LayoutAction, ModuleKey } from './model';

/** The home screen: this platform's Layout of enabled Modules, with Arrange mode and the account's Modules. */
export default function DashboardScreen() {
  const { ready, enabled, shown, hidden, act, setEnabled } = useDashboard();
  const { t } = useI18n();
  const rtl = useIsRTL();
  const { space, grid } = useTheme();
  const columns = useGridColumns();
  const router = useRouter();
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
    column: (gridWidth - grid.gap * (columns - 1)) / columns + grid.gap,
    row: grid.rowHeight + grid.gap,
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Screen>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: space.sm,
          }}
        >
          {/* Grows to push the buttons to the end, never shrinks: on a narrow screen they wrap below. */}
          <Text variant="title" style={{ flexGrow: 1, flexShrink: 0 }}>
            {t('dashboard.title')}
          </Text>
          <Button
            kind={arranging ? 'primary' : 'ghost'}
            title={t(arranging ? 'dashboard.done' : 'dashboard.arrange')}
            onPress={() => setArranging(!arranging)}
            testID="arrange"
          />
          <Button
            kind="secondary"
            title={t('dashboard.modules')}
            onPress={() => setChoosing(true)}
            testID="modules"
          />
          <Button
            kind="ghost"
            icon="settings"
            iconOnly
            title={t('preferences.title')}
            onPress={() => router.push('/preferences')}
            testID="open-preferences"
          />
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
            <Button
              kind="ghost"
              title={t('arrange.reset')}
              onPress={() => arrangeBy({ kind: 'reset' })}
              testID="reset"
            />
          </View>
        ) : null}
      </Screen>
      <Sheet
        visible={choosing}
        title={t('dashboard.modules')}
        closeLabel={t('dashboard.close')}
        onClose={() => setChoosing(false)}
      >
        <Text tone="textMuted">{t('dashboard.modulesHint')}</Text>
        {MODULES.map((m) => (
          <Switch
            key={m.key}
            label={t(m.titleKey)}
            value={enabled.has(m.key)}
            onValueChange={(on) => run(setEnabled(m.key, on))}
            testID={`enable-${m.key}`}
          />
        ))}
      </Sheet>
    </GestureHandlerRootView>
  );
}
