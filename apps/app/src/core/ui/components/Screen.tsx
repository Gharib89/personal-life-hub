import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useTheme } from '../lib/theme';

/**
 * A screen: the theme's background, and a centred column. `form` narrows the column for a form; `centered`
 * also centres it vertically, as the sign-in screen does.
 */
export function Screen({
  children,
  width = 'content',
  centered,
  testID,
}: {
  children: ReactNode;
  width?: 'content' | 'form';
  centered?: boolean;
  testID?: string;
}) {
  const { colors, space, grid, control } = useTheme();
  return (
    <ScrollView
      testID={testID}
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ flexGrow: 1 }}
    >
      <View
        style={{
          flexGrow: 1,
          width: '100%',
          maxWidth:
            width === 'form' ? control.formMaxWidth : grid.maxContentWidth,
          alignSelf: 'center',
          justifyContent: centered ? 'center' : 'flex-start',
          padding: space.lg,
          gap: space.sm,
        }}
      >
        {children}
      </View>
    </ScrollView>
  );
}
