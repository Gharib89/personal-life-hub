import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Platform,
  Pressable,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAnnounce } from '../lib/announce';
import { InverseSurface, useFocusRing } from '../lib/focus';
import { useTheme } from '../lib/theme';
import { Icon } from './Icon';
import { Text } from './Text';

export type ToastInput = {
  /** What happened, from the app's translations. */
  message: string;
  /** Short is 4 s, long 8 s; without it, long when there is an action and short when there is none. */
  length?: 'short' | 'long';
  /** One action on the Toast's end, such as Try again; pressing it also closes the Toast. */
  action?: { label: string; onPress: () => void };
};

/**
 * The Toast's bar (DESIGN.md, Components), drawn where it is put. `ToastProvider` floats it over the screen and
 * times it; the kit page draws it in place.
 */
export function Toast({
  message,
  action,
  onClose,
  onHover,
  onFocus,
}: Omit<ToastInput, 'length'> & {
  onClose?: () => void;
  onHover?: (hovered: boolean) => void;
  onFocus?: (focused: boolean) => void;
}) {
  const { colors, space, radius, control, elevation } = useTheme();
  useAnnounce(message);
  return (
    <View
      role="alert"
      aria-live="assertive"
      onPointerEnter={() => onHover?.(true)}
      onPointerLeave={() => onHover?.(false)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        minHeight: control.height,
        maxWidth: control.toastMaxWidth,
        paddingVertical: space.sm,
        paddingStart: space.md,
        paddingEnd: space.sm,
        borderRadius: radius.md,
        backgroundColor: colors.inverse,
        boxShadow: elevation.toast,
      }}
    >
      <Icon name="alert" tone="onInverseDanger" />
      <View style={{ flexShrink: 1, paddingEnd: space.xs }}>
        <Text tone="onInverse">{message}</Text>
      </View>
      {action ? (
        <InverseSurface.Provider value>
          <ToastAction
            label={action.label}
            onPress={() => {
              action.onPress();
              onClose?.();
            }}
            onFocus={onFocus}
          />
        </InverseSurface.Provider>
      ) : null}
    </View>
  );
}

function ToastAction({
  label,
  onPress,
  onFocus,
}: {
  label: string;
  onPress: () => void;
  onFocus?: (focused: boolean) => void;
}) {
  const { space, radius, control, opacity } = useTheme();
  const { handlers, ring } = useFocusRing();
  return (
    <Pressable
      role="button"
      onPress={onPress}
      onFocus={(e) => {
        handlers.onFocus(e);
        onFocus?.(true);
      }}
      onBlur={() => {
        handlers.onBlur();
        onFocus?.(false);
      }}
      style={({ pressed }) => ({
        justifyContent: 'center',
        minHeight: control.height,
        minWidth: control.height,
        paddingHorizontal: space.sm,
        borderRadius: radius.md,
        opacity: pressed ? opacity.pressed : 1,
        ...ring,
      })}
    >
      <Text weight="medium" tone="highlight">
        {label}
      </Text>
    </Pressable>
  );
}

const ToastContext = createContext<{
  show: (toast: ToastInput) => void;
} | null>(null);

// What a ToastLayer needs from the provider: the Toast showing, and a stack of the layers mounted, the last on top.
type ToastStage = {
  toast: (ToastInput & { id: number }) | null;
  reduceMotion: boolean;
  close: () => void;
  top: string | undefined;
  enter: (layer: string) => void;
  leave: (layer: string) => void;
};
const StageContext = createContext<ToastStage | null>(null);

/** Shows a Toast, replacing the one showing. Needs the `ToastProvider` the root layout mounts. */
export function useToast() {
  const toasts = useContext(ToastContext);
  if (!toasts) throw new Error('useToast needs a ToastProvider above it');
  return toasts;
}

/**
 * Floats each Toast at the top of the screen, over the content, for its length. The app mounts it once; a Modal
 * covers it, so a Modal that shows Toasts puts a `ToastLayer` inside it.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [layers, setLayers] = useState<string[]>([]);
  const [toast, setToast] = useState<(ToastInput & { id: number }) | null>(
    null,
  );
  const [reduceMotion, setReduceMotion] = useState(false);
  const nextId = useRef(0);

  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(
      (on) => live && setReduceMotion(on),
    );
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion,
    );
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);

  const show = useCallback(
    (input: ToastInput) => setToast({ ...input, id: ++nextId.current }),
    [],
  );
  const close = useCallback(() => setToast(null), []);
  const value = useMemo(() => ({ show }), [show]);
  const enter = useCallback(
    (layer: string) => setLayers((all) => [...all, layer]),
    [],
  );
  // The Toast showing when the topmost layer's Modal closes closes with it, rather than moving to the screen with its
  // time restarted. The ref holds the committed top, so a cleanup reads the stack as it was drawn.
  const top = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    top.current = layers.at(-1);
  });
  const leave = useCallback((layer: string) => {
    if (top.current === layer) setToast(null);
    setLayers((all) => all.filter((l) => l !== layer));
  }, []);
  const stage = useMemo(
    () => ({ toast, reduceMotion, close, top: layers.at(-1), enter, leave }),
    [toast, reduceMotion, close, layers, enter, leave],
  );

  return (
    <ToastContext.Provider value={value}>
      <StageContext.Provider value={stage}>
        <View style={{ flex: 1 }}>
          {children}
          {layers.length === 0 ? <FloatingToast stage={stage} /> : null}
        </View>
      </StageContext.Provider>
    </ToastContext.Provider>
  );
}

/**
 * Draws the provider's Toast inside a Modal, over it: while one is mounted the Toast shows on the topmost layer
 * instead of the screen, so one still shows at a time. Wrap the Modal's content in it.
 */
export function ToastLayer({ children }: { children: ReactNode }) {
  const stage = useContext(StageContext);
  if (!stage) throw new Error('ToastLayer needs a ToastProvider above it');
  const id = useId();
  const { enter, leave } = stage;
  useEffect(() => {
    enter(id);
    return () => leave(id);
  }, [id, enter, leave]);
  return (
    <View style={{ flex: 1 }}>
      {children}
      {stage.top === id ? <FloatingToast stage={stage} /> : null}
    </View>
  );
}

/** The Toast showing, if any, `space.lg` below the top of the screen and its safe area, centred. */
function FloatingToast({ stage }: { stage: ToastStage }) {
  const { space } = useTheme();
  const insets = useSafeAreaInsets();
  const { toast, reduceMotion, close } = stage;
  if (!toast) return null;
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: insets.top + space.lg,
        width: '100%',
        paddingHorizontal: space.md,
        alignItems: 'center',
      }}
    >
      <TimedToast
        key={toast.id}
        toast={toast}
        reduceMotion={reduceMotion}
        onClose={close}
      />
    </View>
  );
}

/** A Toast that slides in, unless motion is reduced, and closes once its length has run while not paused. */
function TimedToast({
  toast,
  reduceMotion,
  onClose,
}: {
  toast: ToastInput;
  reduceMotion: boolean;
  onClose: () => void;
}) {
  const { motion } = useTheme();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const left = useRef(
    motion.toast[toast.length ?? (toast.action ? 'long' : 'short')],
  );
  const enter = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;

  // The countdown runs only while neither the pointer nor focus is on the Toast (WCAG 2.2.1), and keeps what
  // it had left across a pause.
  useEffect(() => {
    if (paused) return;
    const started = Date.now();
    const timer = setTimeout(onClose, left.current);
    return () => {
      clearTimeout(timer);
      left.current -= Date.now() - started;
    };
  }, [paused, onClose]);

  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(enter, {
      toValue: 1,
      duration: motion.toast.enter,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [enter, reduceMotion, motion.toast.enter]);

  return (
    <Animated.View
      style={{
        opacity: enter,
        transform: [
          {
            translateY: enter.interpolate({
              inputRange: [0, 1],
              outputRange: [-motion.toast.rise, 0],
            }),
          },
        ],
      }}
    >
      <Toast
        message={toast.message}
        action={toast.action}
        onClose={onClose}
        onHover={setHovered}
        onFocus={setFocused}
      />
    </Animated.View>
  );
}
