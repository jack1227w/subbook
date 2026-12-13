import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';

export interface PickedImportFile {
  name: string;
  text: string;
}

export async function pickImportFile(): Promise<PickedImportFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;
  if (asset.size && asset.size > 2 * 1024 * 1024) {
    throw new Error('文件太大，请选择小于 2MB 的 CSV/JSON');
  }
  const text = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: FileSystem.EncodingType.UTF8
  });
  return { name: asset.name, text };
}
