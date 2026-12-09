import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '../lib/theme';

/** Controls side by side with the kit's gap, wrapping onto a new line where the screen is too narrow. */
export function Row({
  children,
  testID,
}: {
  children: ReactNode;
  testID?: string;
}) {
  const { space } = useTheme();
  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: space.sm,
      }}
    >
      {children}
    </View>
  );
}
