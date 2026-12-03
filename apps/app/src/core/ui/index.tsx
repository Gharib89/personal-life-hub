import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput } from 'react-native';
import type { TextInputProps } from 'react-native';

/** The text to show the User for a failure. */
export const message = (err: unknown) =>
  err instanceof Error ? err.message : String(err);

export function Field({ label, ...input }: { label: string } & TextInputProps) {
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={label}
        {...input}
      />
    </>
  );
}

export function Button({
  title,
  onPress,
  testID,
  disabled,
}: {
  title: string;
  onPress: () => void;
  testID?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled && styles.disabled]}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}

export function Muted({
  children,
  testID,
}: {
  children: ReactNode;
  testID?: string;
}) {
  return (
    <Text style={styles.muted} testID={testID}>
      {children}
    </Text>
  );
}

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    padding: 24,
    gap: 8,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 24, fontWeight: '600', marginBottom: 8 },
  label: { fontSize: 13, color: '#555', marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: '#bbb',
    borderRadius: 6,
    padding: 10,
    fontSize: 16,
  },
  button: {
    backgroundColor: '#2563eb',
    borderRadius: 6,
    padding: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  buttonText: { color: '#fff', fontWeight: '600' },
  disabled: { opacity: 0.5 },
  muted: { color: '#777', fontSize: 12 },
  error: { color: '#b91c1c' },
});
