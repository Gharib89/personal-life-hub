// PROTOTYPE (#103), throwaway: one candidate logo mark per direction, coloured from its tokens.
// Raw SVG elements, so web only; #104 turns the chosen mark into the icon, adaptive icon, splash and favicon.
import { View } from 'react-native';
import { Txt, useTheme } from './kit';

export function Mark({ size = 36 }: { size?: number }) {
  const { d, p } = useTheme();
  if (d.key === 'calm')
    // A sun half-risen over the horizon, in a soft square.
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
        <rect width="48" height="48" rx="12" fill={p.accent} />
        <path d="M12 31a12 12 0 0 1 24 0Z" fill={p.onAccent} />
        <rect x="8" y="33" width="32" height="3" rx="1.5" fill={p.onAccent} />
        <rect
          x="14"
          y="38.5"
          width="20"
          height="2.5"
          rx="1.25"
          fill={p.onAccent}
          opacity="0.6"
        />
      </svg>
    );
  if (d.key === 'warm')
    // A pointed arch, the doorway to the day, with the morning sun inside it.
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
        <circle cx="24" cy="24" r="24" fill={p.accent} />
        <path
          d="M14 38V24c0-7 5-11 10-15 5 4 10 8 10 15v14Z"
          fill="none"
          stroke={p.onAccent}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="27" r="4.5" fill={p.signal} />
      </svg>
    );
  // Crisp: a bold geometric M whose middle stroke dips to the horizon, with a sun dot above.
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <rect width="48" height="48" rx="6" fill={p.accent} />
      <path
        d="M11 36V14l13 14 13-14v22"
        fill="none"
        stroke={p.onAccent}
        strokeWidth="4.5"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <circle cx="24" cy="12" r="3.5" fill={p.signal} />
    </svg>
  );
}

/** The mark and the name. The Arabic transliteration shows only here, and only in Arabic. */
export function Wordmark({
  size = 32,
  inverse,
}: {
  size?: number;
  inverse?: boolean;
}) {
  const { d, p, lang } = useTheme();
  const color = inverse ? p.onAccent : p.text;
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: d.space.sm }}
    >
      {inverse ? null : <Mark size={size} />}
      <View>
        <Txt
          v="title"
          color={color}
          style={{
            fontSize: size * 0.62,
            lineHeight: size * 0.72,
            letterSpacing:
              d.key === 'crisp' ? -0.5 : d.key === 'calm' ? 0.2 : 0,
            fontWeight: d.key === 'crisp' ? '700' : '600',
          }}
        >
          {lang === 'ar' ? 'مورو' : 'Morrow'}
        </Txt>
        {lang === 'ar' ? (
          <Txt
            v="caption"
            color={inverse ? p.onAccent : p.textMuted}
            style={{ lineHeight: 14 }}
          >
            Morrow
          </Txt>
        ) : null}
      </View>
    </View>
  );
}
