import { Children } from 'react';
import type { ReactNode } from 'react';
import { Text as NativeText } from 'react-native';
import type { TextProps as NativeTextProps } from 'react-native';
import { fontFamily, useTheme } from '../lib/theme';
import type { Palette, TextVariant, Weight } from '../tokens';

export type TextProps = Omit<NativeTextProps, 'children'> & {
  variant?: TextVariant;
  /** A palette colour; the default is `text`. */
  tone?: keyof Palette;
  /** Overrides the variant's weight. */
  weight?: Weight;
  /** Slants the text; no italic font file is loaded, so the platform slants the upright one. */
  italic?: boolean;
  children?: ReactNode;
};

/** The string a text renders, for picking its script's font on native platforms. */
export function plainText(children: ReactNode): string {
  return Children.toArray(children)
    .filter((c) => typeof c === 'string' || typeof c === 'number')
    .join('');
}

/** Text in one of the type scale's styles. Aligns `auto`, so it follows the layout direction. */
export function Text({
  variant = 'body',
  tone = 'text',
  weight,
  italic,
  style,
  children,
  ...rest
}: TextProps) {
  const { colors, typeScale } = useTheme();
  const scale = typeScale[variant];
  return (
    <NativeText
      {...rest}
      style={[
        {
          fontFamily: fontFamily(weight ?? scale.weight, plainText(children)),
          fontSize: scale.fontSize,
          lineHeight: scale.lineHeight,
          color: colors[tone],
          textAlign: 'auto',
          ...(italic ? { fontStyle: 'italic' as const } : null),
        },
        style,
      ]}
    >
      {children}
    </NativeText>
  );
}
