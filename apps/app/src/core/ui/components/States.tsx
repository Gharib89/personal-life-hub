import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useTheme } from '../lib/theme';
import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

function Centred({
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
      style={{ alignItems: 'center', gap: space.sm, padding: space.lg }}
    >
      {children}
    </View>
  );
}

export function EmptyState({
  title,
  body,
  testID,
}: {
  title: string;
  body?: string;
  testID?: string;
}) {
  const { typeScale } = useTheme();
  return (
    <Centred testID={testID}>
      <Icon name="inbox" size={typeScale.display.fontSize} tone="textMuted" />
      <Text variant="heading">{title}</Text>
      {body ? (
        <Text tone="textMuted" style={{ textAlign: 'center' }}>
          {body}
        </Text>
      ) : null}
    </Centred>
  );
}

export function LoadingState({
  label,
  testID,
}: {
  label: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Centred testID={testID}>
      <ActivityIndicator color={colors.accent} />
      <Text tone="textMuted">{label}</Text>
    </Centred>
  );
}

export function ErrorState({
  title,
  retryLabel,
  onRetry,
  testID,
}: {
  title: string;
  retryLabel?: string;
  onRetry?: () => void;
  testID?: string;
}) {
  const { typeScale } = useTheme();
  return (
    <Centred testID={testID}>
      <Icon name="alert" size={typeScale.title.fontSize} tone="danger" />
      <Text variant="heading">{title}</Text>
      {onRetry && retryLabel ? (
        <Button kind="secondary" title={retryLabel} onPress={onRetry} />
      ) : null}
    </Centred>
  );
}
