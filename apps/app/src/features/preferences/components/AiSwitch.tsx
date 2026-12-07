import { useState } from 'react';
import { View } from 'react-native';
import {
  Banner,
  Button,
  message,
  Sheet,
  Switch,
  Text,
  useTheme,
} from '../../../core/ui';

/**
 * The AI switch. Turning AI on first shows what is sent and to whom, and saves only when the User accepts;
 * turning it off saves at once (BR-22).
 */
export function AiSwitch({
  on,
  setAi,
}: {
  on: boolean;
  setAi: (on: boolean) => Promise<void>;
}) {
  const { space } = useTheme();
  const [disclosing, setDisclosing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(value: boolean) {
    setDisclosing(false);
    setError(null);
    try {
      await setAi(value);
    } catch (err: unknown) {
      setError(message(err));
    }
  }

  return (
    <>
      <Switch
        testID="ai-switch"
        label="AI assistance"
        value={on}
        onValueChange={(value) =>
          value ? setDisclosing(true) : void save(false)
        }
      />
      {error ? (
        <Banner testID="ai-error" tone="error">
          {error}
        </Banner>
      ) : null}
      <Sheet
        visible={disclosing}
        title="Turn on AI assistance?"
        closeLabel="Not now"
        onClose={() => setDisclosing(false)}
      >
        <View testID="ai-disclosure" style={{ gap: space.sm }}>
          <Text>
            AI features send what they need to Anthropic, the company that makes
            the Claude models, and nothing else.
          </Text>
          <Text>
            Capture sends the sentence you type, today&apos;s date and time in
            your time zone, the day your week starts, and the names of your
            calendars and task lists.
          </Text>
          <Text>
            The Daily Briefing sends today&apos;s events and tasks, the weather
            and the next prayer time.
          </Text>
          <Text>
            Note bodies, event descriptions, attendees and your account details
            are never sent.
          </Text>
          <Text>
            Each request is kept as an AI Interaction you can see and delete.
            Each one is removed after 90 days.
          </Text>
        </View>
        <Button
          testID="ai-turn-on"
          title="Turn AI on"
          onPress={() => void save(true)}
        />
      </Sheet>
    </>
  );
}
