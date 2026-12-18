import { useRef, useState } from 'react';
import { Image, Text } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { ImagePlus } from 'lucide-react-native';
import { Button, c, IconButton, Notice, s, Sheet } from '@/components/ui';
import { useSession } from '@/lib/session-context';
import { pngPayload, pngUri } from '@/lib/clipboard-image';
import { ATTACH_IMAGE } from '@/lib/graphql';

export function PasteImage({
  paneId,
  identity,
  disabled,
  append,
}: {
  paneId: string;
  identity: string;
  disabled: boolean;
  append: (path: string) => void;
}) {
  const { client, activeMachine } = useSession();
  const [image, setImage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const active = useRef(0);
  const preview = async () => {
    const run = ++active.current;
    setError('');
    try {
      const clip = await Clipboard.getImageAsync({ format: 'png' });
      if (run !== active.current) return;
      const payload = pngPayload(clip?.data ?? '');
      if (!clip || !payload)
        return setError('Copy an image to the clipboard first.');
      if (
        payload.length > 4 * 1024 * 1024 ||
        clip.size.width * clip.size.height > 20000000
      )
        return setError(
          'Copy a smaller image, up to 3 MiB as PNG and 20 megapixels.',
        );
      setImage(payload);
    } catch {
      if (run === active.current)
        setError('Could not read an image from the clipboard.');
    }
  };
  const close = () => {
    if (!lock.current) {
      active.current++;
      setImage('');
      setError('');
    }
  };
  const attach = async () => {
    if (!client || !image || disabled || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const response = await client.mutate<{ attachImage: string }>({
        mutation: ATTACH_IMAGE,
        context: { headers: { 'x-herd-upload': 'image' } },
        variables: { paneId, identity, image },
      });
      const path = response.data?.attachImage;
      if (!path?.startsWith('/') || /[\p{Cc}]/u.test(path)) throw new Error();
      append(path);
      setImage('');
    } catch {
      setError(
        'Could not confirm the upload. Your draft was left alone. Check the bridge and try again.',
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <>
      <IconButton
        label="Paste clipboard image"
        size={38}
        disabled={disabled || busy}
        onPress={() => void preview()}
      >
        <ImagePlus size={17} color={c.accent} />
      </IconButton>
      <Sheet title="paste image" visible={!!image || !!error} onClose={close}>
        {!!image && (
          <>
            <Image
              style={{ height: 190, width: '100%' }}
              source={{ uri: pngUri(image) }}
              resizeMode="contain"
              accessibilityLabel="Clipboard image preview"
            />
            <Text style={s.muted}>
              Save a private copy on {activeMachine?.name} for one hour and add
              its path to your draft. Review the draft before sending.
            </Text>
            <Button
              title="add to draft"
              onPress={() => void attach()}
              disabled={disabled}
              busy={busy}
            />
          </>
        )}
        {!!error && <Notice danger message={error} />}
        <Button
          title="cancel"
          variant="secondary"
          disabled={busy}
          onPress={close}
        />
      </Sheet>
    </>
  );
}
