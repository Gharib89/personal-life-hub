import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StatusBar,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGridColumns } from '../grid';
import { useTheme } from '../lib/theme';

/**
 * A screen: the theme's background, and a centred column kept clear of the status bar, notch and gesture bar
 * (Android draws edge to edge). `form` narrows the column for a form; `centered`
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
  const { scheme, colors, space, grid, control } = useTheme();
  const columns = useGridColumns();
  const insets = useSafeAreaInsets();
  return (
    // The top inset sits outside the scrolling content, so nothing scrolls under the status bar.
    <View
      testID={testID}
      style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}
    >
      {/* Dark icons on the light theme's pale background, light ones on the dark theme's navy. */}
      <StatusBar
        barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'}
      />
      {/* Drawn edge to edge, the window no longer shrinks for the keyboard, so the screen makes room for it itself
          and the field being typed in stays in view. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {/* A tap on a control while the keyboard is up reaches the control, rather than only closing the keyboard. */}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* The page's main landmark, so assistive technology can jump to it. */}
          <View
            role="main"
            style={{
              flexGrow: 1,
              width: '100%',
              maxWidth:
                width === 'form' ? control.formMaxWidth : grid.maxContentWidth,
              alignSelf: 'center',
              justifyContent: centered ? 'center' : 'flex-start',
              // DESIGN.md, Grid: wide side padding, narrowing on a one-column screen.
              // A landscape notch insets one side; both take it, as start/end cannot name a physical side.
              paddingHorizontal:
                (columns === 1 ? space.md : space.xl) +
                Math.max(insets.left, insets.right),
              paddingTop: space.lg,
              paddingBottom: insets.bottom + space.lg,
              gap: space.sm,
            }}
          >
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
