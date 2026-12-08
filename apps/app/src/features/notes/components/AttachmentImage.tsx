import { Image, View } from 'react-native';
import { useI18n } from '../../../core/i18n';
import { LoadingState, Text, useTheme } from '../../../core/ui';
import { useAttachmentUrl } from '../hooks/useAttachmentUrl';

/** One image Attachment of a Note, from its signed link; a note under it says when it is loading or could not load. */
export function AttachmentImage({
  attachmentId,
  alt,
}: {
  attachmentId: string;
  alt: string;
}) {
  const { t } = useI18n();
  const { radius } = useTheme();
  const attachment = useAttachmentUrl(attachmentId);

  return (
    <View testID={`note-image-${attachmentId}`}>
      {attachment.status === 'ready' ? (
        <Image
          source={{ uri: attachment.url }}
          accessibilityLabel={alt}
          style={{ width: '100%', aspectRatio: 3 / 2, borderRadius: radius.md }}
          resizeMode="contain"
        />
      ) : attachment.status === 'loading' ? (
        <LoadingState label={t('notes.imageLoading')} />
      ) : (
        <Text tone="danger">{t('notes.imageError')}</Text>
      )}
    </View>
  );
}
