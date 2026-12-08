import { View } from 'react-native';
import { Checkbox, Text, useTheme } from '../../../core/ui';
import { parseBody } from '../model';
import type { Span } from '../model';
import { AttachmentImage } from './AttachmentImage';

const plain = (spans: Span[]) => spans.map((s) => s.text).join('');

function Spans({ spans }: { spans: Span[] }) {
  return (
    <>
      {spans.map((s, i) => (
        <Text
          key={i}
          weight={s.bold ? 'bold' : undefined}
          style={s.italic ? { fontStyle: 'italic' } : undefined}
        >
          {s.text}
        </Text>
      ))}
    </>
  );
}

/**
 * A Note's body as the reader sees it: headings, bullets, paragraphs, images, and checklist items that tick
 * with `onToggle(line)`, the 0-based line of the body.
 */
export function NoteBody({
  body,
  onToggle,
}: {
  body: string;
  onToggle: (line: number) => void;
}) {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      {parseBody(body).map((block, i) => {
        switch (block.kind) {
          case 'heading':
            return (
              <Text key={i} variant={block.level === 1 ? 'title' : 'heading'}>
                {plain(block.spans)}
              </Text>
            );
          case 'bullet':
            return (
              <Text key={i}>
                {'• '}
                <Spans spans={block.spans} />
              </Text>
            );
          case 'check':
            return (
              <Checkbox
                key={i}
                testID={`note-check-${block.line}`}
                label={plain(block.spans)}
                value={block.checked}
                onValueChange={() => onToggle(block.line)}
              />
            );
          case 'image':
            return (
              <AttachmentImage
                key={i}
                attachmentId={block.attachmentId}
                alt={block.alt}
              />
            );
          case 'paragraph':
            return (
              <Text key={i}>
                <Spans spans={block.spans} />
              </Text>
            );
          case 'blank':
            return <View key={i} style={{ height: space.sm }} />;
        }
      })}
    </View>
  );
}
