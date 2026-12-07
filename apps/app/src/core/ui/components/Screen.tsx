import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useGridColumns } from '../grid';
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
  const columns = useGridColumns();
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
          // DESIGN.md, Grid: wide side padding, narrowing on a one-column screen.
          paddingHorizontal: columns === 1 ? space.md : space.xl,
          paddingVertical: space.lg,
          gap: space.sm,
        }}
      >
        {children}
      </View>
    </ScrollView>
  );
}
