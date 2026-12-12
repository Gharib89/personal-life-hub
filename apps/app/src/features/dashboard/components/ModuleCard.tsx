import { useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { View } from 'react-native';
import type { HostInstance } from 'react-native';
import type { LayoutRectangle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useI18n } from '../../../core/i18n';
import type { TranslationKey } from '../../../core/i18n';
import {
  Badge,
  Button,
  Card,
  Icon,
  Menu,
  MenuDivider,
  MenuRow,
  Text,
  useIsRTL,
  useTheme,
} from '../../../core/ui';
import { SetLocationCard } from '../../locations';
import { RatesModule } from '../../rates';
import { TasksModule, TasksModuleHead } from '../../tasks';
import {
  ARRANGE_STEPS,
  arrangeStep,
  arrangeStepChanges,
  moduleDefinition,
} from '../model';
import type {
  ArrangeStep,
  LayoutAction,
  ModuleKey,
  ShownModule,
} from '../model';

type Drag = { x: number; y: number };

// Each Module's body, from its feature's entry point; a Module missing here shows the placeholder.
const BODIES: Partial<Record<ModuleKey, ComponentType>> = {
  rates: RatesModule,
  tasks: TasksModule,
};

// What a Module shows in its head beside its title, outside Arrange mode.
const HEADS: Partial<Record<ModuleKey, ComponentType>> = {
  tasks: TasksModuleHead,
};

// The one line a placeholder Module says about itself.
const ABOUT: Partial<Record<ModuleKey, TranslationKey>> = {
  calendar: 'about.calendar',
  notes: 'about.notes',
  weather: 'about.weather',
  prayer_times: 'about.prayer_times',
};

// The Arrange menu's items, in groups; each step's test id prefix is its short name.
const MENU: { step: ArrangeStep; id: string; danger?: boolean }[][] = [
  [
    { step: 'moveEarlier', id: 'earlier' },
    { step: 'moveLater', id: 'later' },
  ],
  [
    { step: 'wider', id: 'wider' },
    { step: 'narrower', id: 'narrower' },
    { step: 'taller', id: 'taller' },
    { step: 'shorter', id: 'shorter' },
  ],
  [
    { step: 'hide', id: 'hide' },
    { step: 'remove', id: 'remove', danger: true },
  ],
];

/**
 * One Module on the Layout, showing its feature's body, or a Coming soon badge and a line about it while it is a
 * placeholder; one that needs a place shows the set-a-location card while the User has no Saved Location. In
 * Arrange mode the card dims its body and carries an actions menu with every one-step move, resize, hide and
 * remove, a drag handle, a resize handle at its end corner, and the same steps as screen-reader actions.
 */
export function ModuleCard({
  module,
  first,
  last,
  columns,
  gridWidth,
  arranging,
  noLocation,
  place,
  act,
  onDrop,
  onResize,
  onMeasure,
}: {
  module: ShownModule;
  /** The User has no Saved Location yet. */
  noLocation: boolean;
  /** The Default Location's name, which the Weather and Prayer Times lines name. */
  place: string;
  /** It shows first or last, so it cannot move earlier or later. */
  first: boolean;
  last: boolean;
  /** The grid's columns, which a resize step starts from. */
  columns: number;
  gridWidth: number;
  arranging: boolean;
  act: (action: LayoutAction) => void;
  /** The drag handle was let go this far from where it started. */
  onDrop: (by: Drag) => void;
  /** The resize handle was let go this far from where it started. */
  onResize: (by: Drag) => void;
  onMeasure: (rect: LayoutRectangle) => void;
}) {
  const { t } = useI18n();
  const rtl = useIsRTL();
  const { colors, space, radius, control, opacity } = useTheme();
  const menuAnchor = useRef<HostInstance>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const definition = moduleDefinition(module.module);
  const Body = BODIES[module.module];
  const Head = HEADS[module.module];
  // A line that names the place waits for the Default Location, which arrives after the first one is kept.
  const about =
    definition.reads && !place ? 'about.waitingPlace' : ABOUT[module.module];
  const title = t(definition.titleKey);
  // The steps that change something here: a menu item for any other is disabled, and a screen reader is not offered it.
  const steps = ARRANGE_STEPS.filter(
    (s) =>
      !(first && s === 'moveEarlier') &&
      !(last && s === 'moveLater') &&
      arrangeStepChanges(s, module, columns),
  );

  const drag = useSharedValue<Drag>({ x: 0, y: 0 });
  const grow = useSharedValue<Drag>({ x: 0, y: 0 });
  // The callbacks run on the JS thread so they can write the Layout; the shared values still move the card.
  const dragGesture = usePanGesture({
    runOnJS: true,
    onUpdate: (e) => {
      drag.value = { x: e.translationX, y: e.translationY };
    },
    onDeactivate: () => {
      onDrop(drag.value);
      drag.value = { x: 0, y: 0 };
    },
  });
  const resizeGesture = usePanGesture({
    runOnJS: true,
    onUpdate: (e) => {
      grow.value = { x: e.translationX, y: e.translationY };
    },
    onDeactivate: () => {
      onResize(grow.value);
      grow.value = { x: 0, y: 0 };
    },
  });
  const dragStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: drag.value.x }, { translateY: drag.value.y }],
    zIndex: drag.value.x || drag.value.y ? 1 : 0,
  }));
  // The outline previews the size a resize asks for; the Layout snaps it to whole columns and rows on release.
  const outlineStyle = useAnimatedStyle(() => ({
    end: (rtl ? 1 : -1) * grow.value.x,
    bottom: -grow.value.y,
    opacity: grow.value.x || grow.value.y ? 1 : 0,
  }));

  return (
    <Animated.View
      testID={`module-${module.module}`}
      accessible={arranging}
      accessibilityLabel={title}
      accessibilityActions={
        arranging
          ? steps.map((name) => ({ name, label: t(`arrange.${name}`) }))
          : undefined
      }
      onAccessibilityAction={(e) => {
        // Only the steps offered here: a platform action such as `activate` arranges nothing.
        const step = steps.find((s) => s === e.nativeEvent.actionName);
        if (step) act(arrangeStep(step, module, columns));
      }}
      onLayout={(e) => onMeasure(e.nativeEvent.layout)}
      // flex-start: a grid row stretches to its tallest card, which would drop a shorter card's handle below it.
      style={[{ alignSelf: 'flex-start' }, dragStyle]}
    >
      <Card
        title={title}
        icon={definition.icon}
        // Until the grid has been measured the card sizes to its content.
        frame={gridWidth > 0 ? { size: module, gridWidth } : undefined}
        action={
          arranging ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.xs,
              }}
            >
              <View ref={menuAnchor} collapsable={false}>
                <Button
                  kind="ghost"
                  icon="more"
                  iconOnly
                  title={t('arrange.menu', { module: title })}
                  expanded={menuOpen}
                  onPress={() => setMenuOpen(true)}
                  testID={`menu-${module.module}`}
                />
              </View>
              <GestureDetector gesture={dragGesture}>
                <View
                  testID={`drag-${module.module}`}
                  accessibilityLabel={t('arrange.drag')}
                >
                  <Icon name="move" />
                </View>
              </GestureDetector>
            </View>
          ) : Head ? (
            <Head />
          ) : Body ? undefined : (
            <Badge label={t('dashboard.placeholder')} />
          )
        }
      >
        {/* flexGrow: the body fills the card's frame, so a body that fills its parent (Rates' ScrollView) has a
            height to fill on Android, where it otherwise collapses to nothing. */}
        <View
          pointerEvents={arranging ? 'none' : 'auto'}
          style={{ flexGrow: 1, opacity: arranging ? opacity.disabled : 1 }}
        >
          {definition.reads && noLocation ? (
            <SetLocationCard
              module={title}
              testID={`set-location-${module.module}`}
            />
          ) : Body ? (
            <Body />
          ) : (
            <Text tone="textMuted">{about ? t(about, { place }) : ''}</Text>
          )}
        </View>
      </Card>
      <Menu
        visible={menuOpen}
        anchor={menuAnchor}
        title={title}
        closeLabel={t('dashboard.close')}
        onClose={() => setMenuOpen(false)}
      >
        {MENU.map((group, g) => (
          <View key={g} style={{ gap: space.xs }}>
            {g > 0 ? <MenuDivider /> : null}
            {group.map(({ step, id, danger }) => (
              <MenuRow
                key={step}
                testID={`${id}-${module.module}`}
                label={t(`arrange.${step}`)}
                danger={danger}
                disabled={!steps.includes(step)}
                onPress={() => {
                  setMenuOpen(false);
                  act(arrangeStep(step, module, columns));
                }}
              />
            ))}
          </View>
        ))}
      </Menu>
      {arranging ? (
        <>
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                top: 0,
                start: 0,
                borderWidth: control.arrangeOutline,
                borderColor: colors.accent,
                borderRadius: radius.lg,
              },
              outlineStyle,
            ]}
          />
          <GestureDetector gesture={resizeGesture}>
            <View
              testID={`resize-${module.module}`}
              accessibilityLabel={t('arrange.resize')}
              style={{
                position: 'absolute',
                bottom: space.xs,
                end: space.xs,
                padding: space.xs,
              }}
            >
              <Icon name="resize" tone="accent" />
            </View>
          </GestureDetector>
        </>
      ) : null}
    </Animated.View>
  );
}
