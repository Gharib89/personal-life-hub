import type { ComponentType } from 'react';
import { View } from 'react-native';
import type { LayoutRectangle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useI18n } from '../../../core/i18n';
import { Button, Card, Icon, Text, useIsRTL, useTheme } from '../../../core/ui';
import { SetLocationCard } from '../../locations';
import { RatesModule } from '../../rates';
import { ARRANGE_STEPS, arrangeStep, moduleDefinition } from '../model';
import type { LayoutAction, ModuleKey, ShownModule } from '../model';

type Drag = { x: number; y: number };

// Each Module's body, from its feature's entry point; a Module missing here shows the placeholder.
const BODIES: Partial<Record<ModuleKey, ComponentType>> = {
  rates: RatesModule,
};

/**
 * One Module on the Layout, showing its feature's body, or only its name while it is a placeholder; one that needs
 * a place shows the set-a-location card while the User has no Saved Location. In Arrange
 * mode the card carries a drag handle, a resize handle at its end corner, buttons for the one-step moves and
 * hiding, and the same steps as screen-reader actions.
 */
export function ModuleCard({
  module,
  first,
  last,
  columns,
  gridWidth,
  arranging,
  noLocation,
  act,
  onDrop,
  onResize,
  onMeasure,
}: {
  module: ShownModule;
  /** The User has no Saved Location yet. */
  noLocation: boolean;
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
  const { colors, space, radius, control } = useTheme();
  const definition = moduleDefinition(module.module);
  const Body = BODIES[module.module];
  const title = t(definition.titleKey);
  const steps = ARRANGE_STEPS.filter(
    (s) => !(first && s === 'moveEarlier') && !(last && s === 'moveLater'),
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
            <GestureDetector gesture={dragGesture}>
              <View
                testID={`drag-${module.module}`}
                accessibilityLabel={t('arrange.drag')}
              >
                <Icon name="move" />
              </View>
            </GestureDetector>
          ) : undefined
        }
      >
        {arranging ? (
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}
          >
            <Button
              kind="ghost"
              title={t('arrange.moveEarlier')}
              disabled={first}
              onPress={() => act(arrangeStep('moveEarlier', module, columns))}
              testID={`earlier-${module.module}`}
            />
            <Button
              kind="ghost"
              title={t('arrange.moveLater')}
              disabled={last}
              onPress={() => act(arrangeStep('moveLater', module, columns))}
              testID={`later-${module.module}`}
            />
            <Button
              kind="ghost"
              title={t('arrange.hide')}
              onPress={() => act({ kind: 'hide', module: module.module })}
              testID={`hide-${module.module}`}
            />
            <Button
              kind="ghost"
              title={t('arrange.remove')}
              onPress={() => act({ kind: 'remove', module: module.module })}
              testID={`remove-${module.module}`}
            />
          </View>
        ) : definition.reads && noLocation ? (
          <SetLocationCard
            module={title}
            testID={`set-location-${module.module}`}
          />
        ) : Body ? (
          <Body />
        ) : (
          <Text tone="textMuted">{t('dashboard.placeholder')}</Text>
        )}
      </Card>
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
