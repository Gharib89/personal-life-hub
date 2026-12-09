import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useTheme } from '../lib/theme';
import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

// Each state is centred: an icon, a heading and an optional muted line (DESIGN.md, Empty, loading and error).
function Centred({
  title,
  body,
  icon,
  children,
  testID,
}: {
  title?: string;
  body?: string;
  icon: ReactNode;
  children?: ReactNode;
  testID?: string;
}) {
  const { space } = useTheme();
  return (
    <View
      testID={testID}
      style={{ alignItems: 'center', gap: space.sm, padding: space.lg }}
    >
      {icon}
      {title ? <Text variant="heading">{title}</Text> : null}
      {body ? (
        <Text tone="textMuted" style={{ textAlign: 'center' }}>
          {body}
        </Text>
      ) : null}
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
    <Centred
      testID={testID}
      title={title}
      body={body}
      icon={
        <Icon name="inbox" size={typeScale.display.fontSize} tone="textMuted" />
      }
    />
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
    <Centred
      testID={testID}
      body={label}
      // A progress bar needs a name; the label it shows is that name.
      icon={<ActivityIndicator aria-label={label} color={colors.accent} />}
    />
  );
}

export function ErrorState({
  title,
  body,
  retryLabel,
  onRetry,
  testID,
}: {
  title: string;
  body?: string;
  retryLabel?: string;
  onRetry?: () => void;
  testID?: string;
}) {
  const { typeScale } = useTheme();
  return (
    <Centred
      testID={testID}
      title={title}
      body={body}
      icon={<Icon name="alert" size={typeScale.title.fontSize} tone="danger" />}
    >
      {onRetry && retryLabel ? (
        <Button kind="secondary" title={retryLabel} onPress={onRetry} />
      ) : null}
    </Centred>
  );
}
