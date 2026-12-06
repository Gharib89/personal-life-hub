// PROTOTYPE (#103), throwaway: three design directions on one route, switchable from a floating bar.
// Web only (raw SVG logos, Google Fonts links). Open /prototype-design?variant=calm|warm|crisp&scheme=light|dark&lang=en|ar.
// Lives on the prototype/103-design-directions branch and never merges to main.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Platform, Pressable, Text, View, useColorScheme } from 'react-native';
import type { ViewProps } from 'react-native';
import { CalmVariant } from './CalmVariant';
import type { Lang } from './copy';
import { CrispVariant } from './CrispVariant';
import { ThemeProvider } from './kit';
import { DIRECTIONS, DIRECTION_KEYS } from './tokens';
import type { DirectionKey, Scheme } from './tokens';
import { WarmVariant } from './WarmVariant';

const VARIANTS: Record<DirectionKey, () => React.JSX.Element> = {
  calm: CalmVariant,
  warm: WarmVariant,
  crisp: CrispVariant,
};

function useFontLinks() {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    for (const d of Object.values(DIRECTIONS)) {
      if (document.querySelector(`link[data-prototype-font="${d.key}"]`))
        continue;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = d.fontLinks;
      link.dataset.prototypeFont = d.key;
      document.head.appendChild(link);
    }
  }, []);
}

export default function DesignPrototypeScreen() {
  useFontLinks();
  const params = useLocalSearchParams<{
    variant?: string;
    scheme?: string;
    lang?: string;
  }>();
  const device = useColorScheme() === 'dark' ? 'dark' : 'light';
  const variant: DirectionKey = DIRECTION_KEYS.includes(
    params.variant as DirectionKey,
  )
    ? (params.variant as DirectionKey)
    : 'calm';
  const scheme: Scheme =
    params.scheme === 'dark' || params.scheme === 'light'
      ? params.scheme
      : device;
  const lang: Lang = params.lang === 'ar' ? 'ar' : 'en';
  const rtl = lang === 'ar';
  const d = DIRECTIONS[variant];
  const Variant = VARIANTS[variant];

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    document.documentElement.lang = lang;
    document.title = `Morrow · ${d.name} (prototype)`;
    document.body.style.backgroundColor = d.palettes[scheme].bg;
  }, [lang, d, scheme]);

  const rootProps = { dir: rtl ? 'rtl' : 'ltr' } as ViewProps;
  return (
    <ThemeProvider value={{ d, p: d.palettes[scheme], rtl, lang }}>
      <View
        {...rootProps}
        style={{ flex: 1, minHeight: '100%' as unknown as number }}
      >
        <Variant />
      </View>
      {__DEV__ ? (
        <PrototypeSwitcher variant={variant} scheme={scheme} lang={lang} />
      ) : null}
    </ThemeProvider>
  );
}

function PrototypeSwitcher({
  variant,
  scheme,
  lang,
}: {
  variant: DirectionKey;
  scheme: Scheme;
  lang: Lang;
}) {
  const index = DIRECTION_KEYS.indexOf(variant);
  const go = (step: number) =>
    router.setParams({
      variant:
        DIRECTION_KEYS[
          (index + step + DIRECTION_KEYS.length) % DIRECTION_KEYS.length
        ],
    });

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.isContentEditable)
      )
        return;
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <View
      // Always left-to-right and outside the themes, so it reads as tooling, not design.
      {...({ dir: 'ltr' } as ViewProps)}
      style={{
        position: 'fixed' as 'absolute',
        bottom: 12,
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        padding: 4,
        borderRadius: 999,
        backgroundColor: '#111',
        borderWidth: 2,
        borderColor: '#facc15',
        boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
        zIndex: 100,
      }}
    >
      <Chip label="←" onPress={() => go(-1)} />
      <Text
        style={{
          color: '#fff',
          fontFamily: 'system-ui',
          fontSize: 13,
          fontWeight: '600',
          paddingHorizontal: 8,
          minWidth: 150,
          textAlign: 'center',
        }}
      >
        {index + 1}/3 · {DIRECTIONS[variant].name}
      </Text>
      <Chip label="→" onPress={() => go(1)} />
      <Chip
        label={scheme === 'dark' ? 'Dark' : 'Light'}
        onPress={() =>
          router.setParams({ scheme: scheme === 'dark' ? 'light' : 'dark' })
        }
      />
      <Chip
        label={lang === 'ar' ? 'AR' : 'EN'}
        onPress={() => router.setParams({ lang: lang === 'ar' ? 'en' : 'ar' })}
      />
    </View>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: hovered ? '#333' : '#222',
      })}
    >
      <Text
        style={{
          color: '#facc15',
          fontFamily: 'system-ui',
          fontSize: 13,
          fontWeight: '700',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
