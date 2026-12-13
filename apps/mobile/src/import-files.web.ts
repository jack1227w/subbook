import * as DocumentPicker from 'expo-document-picker';

export interface PickedImportFile {
  name: string;
  text: string;
}

export async function pickImportFile(): Promise<PickedImportFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    base64: false,
    multiple: false
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;
  if (asset.size && asset.size > 2 * 1024 * 1024) {
    throw new Error('文件太大，请选择小于 2MB 的 CSV/JSON');
  }
  if (!asset.file) throw new Error('浏览器没有返回文件内容');
  return { name: asset.name, text: await asset.file.text() };
}
