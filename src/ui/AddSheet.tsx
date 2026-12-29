import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { announce, readShared, typed } from '../data/read';
import { canRead, full } from '../data/plan';
import { getLive, say, useLive, useStore } from '../data/store';
import { pickPicture } from '../platform/avatar';
import { canReadPictures } from '../platform/reader';
import { Btn, Field, Input, Sheet, Small, Tile, Txt } from './kit';
import { T } from './theme';

export const AddSheet = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const s = useStore(), { reading } = useLive(), [mode, setMode] = useState<'pick' | 'paste' | 'photo'>('pick'), [text, setText] = useState(''), [from, setFrom] = useState('');
  useEffect(() => { if (open) { setMode('pick'); setText(''); setFrom(''); } }, [open]);
  const need = (f: () => void) => { if (!canRead(s, getLive().today)) { onClose(); full(s); } else if (s.settings.ai) f(); else { onClose(); router.push('/consent'); } };
  const read = async () => { onClose(); router.navigate('/inbox'); announce(await readShared({ text, from, src: 'Pasted message' })); };
  const photo = async (camera: boolean) => { try { const uri = await pickPicture(camera); if (!uri) return; onClose(); router.navigate('/inbox'); announce(await readShared({ image: uri, src: camera ? 'Photo' : 'Screenshot' })); } catch { say('That picture couldn’t be opened. Try another one.'); } };
  return (
    <Sheet open={open} onClose={onClose} title={mode === 'paste' ? 'Paste a message' : mode === 'photo' ? 'Photo or screenshot' : 'Add something'}>
      {mode === 'pick' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Tile n="chat" t="Paste a message" onPress={() => need(() => setMode('paste'))} /><Tile n="photo" t="Photo or screenshot" onPress={() => need(() => setMode('photo'))} />
        <Tile n="mail" t="Forward an email" onPress={() => { onClose(); router.push('/sources'); }} /><Tile n="pen" t="Type it in" onPress={() => { onClose(); router.push(`/review/${typed()}`); }} />
      </View> : mode === 'paste' ? <>
        <Input value={text} onChangeText={setText} multiline textAlignVertical="top" accessibilityLabel="Message" placeholder="Swimming is Tuesday 5pm this week, bring goggles…" style={{ height: 150, paddingTop: 14, paddingBottom: 14 }} />
        {Platform.OS === 'web' ? null : <Small tone="fog" icon="copy" t="Paste" onPress={async () => setText(await Clipboard.getStringAsync())} />}
        <Field label="Where’s it from? (optional)"><Input value={from} onChangeText={setFrom} placeholder="U10 Parents" /></Field>
        <Btn t="Find the event" disabled={!text.trim() || reading} onPress={() => void read()} />
      </> : <>
        {canReadPictures ? <Txt c={T.sub}>Your phone reads the picture itself. It isn’t uploaded, and it’s deleted once you’ve checked the event.</Txt> : <Txt c={T.sub}>Pictures can only be read in the phone app. Here you can add the picture and type the details beside it.</Txt>}
        {Platform.OS === 'web' ? null : <Btn t="Take a photo" onPress={() => void photo(true)} />}<Btn tone={Platform.OS === 'web' ? 'ink' : 'fog'} t="Choose from my photos" onPress={() => void photo(false)} />
      </>}
    </Sheet>
  );
};
