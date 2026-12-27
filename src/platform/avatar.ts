import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** A small square, kept inside the family's own locked data. The full photo never leaves the phone. */
export const pickAvatar = async (): Promise<string> => {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1, exif: false });
  const a = r.assets?.[0]; if (r.canceled || !a) return '';
  const side = Math.min(a.width, a.height), ctx = ImageManipulator.manipulate(a.uri);
  if (a.width !== a.height) ctx.crop({ originX: (a.width - side) / 2, originY: (a.height - side) / 3, width: side, height: side });
  for (const [px, q] of [[200, 0.75], [160, 0.6], [120, 0.5]]) {
    const img = await ctx.resize({ width: px, height: px }).renderAsync(), out = await img.saveAsync({ format: SaveFormat.JPEG, compress: q, base64: true });
    if (out.base64 && out.base64.length < 26000) return 'data:image/jpeg;base64,' + out.base64;
  }
  return '';
};
export const pickPicture = async (camera: boolean): Promise<string> => {
  if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return '';
  const o = { mediaTypes: ['images' as const], quality: 0.9, exif: false }, r = camera ? await ImagePicker.launchCameraAsync(o) : await ImagePicker.launchImageLibraryAsync(o);
  return r.canceled ? '' : r.assets[0].uri;
};
