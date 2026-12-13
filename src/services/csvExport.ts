// Export subscriptions as a real downloadable/shareable .csv file across Android, iOS, and Web.

import { Alert, Platform } from 'react-native';
import type { Subscription } from '../types/subscription';
import { buildCsvExportFilename, buildCsvFileContent } from '../utils/subscriptionCsv';

const CSV_MIME_TYPE = 'text/csv';
const CSV_UTI = 'public.comma-separated-values-text';

// Lazy-load native modules so older dev APKs still boot and only prompt to rebuild on export
function loadFileSystemModule(): typeof import('expo-file-system') {
  return require('expo-file-system') as typeof import('expo-file-system');
}

function loadSharingModule(): typeof import('expo-sharing') {
  return require('expo-sharing') as typeof import('expo-sharing');
}

function isPickerCancellation(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return /cancel|abort|dismiss/i.test(message);
}

function triggerWebCsvDownload(fileName: string, content: string): void {
  const globalObj = globalThis as Record<string, any>;
  const doc = globalObj.document;
  const UrlApi = globalObj.URL;
  if (!doc || !UrlApi) {
    throw new Error('Browser file download API is not available.');
  }

  const blob = new Blob([content], { type: `${CSV_MIME_TYPE};charset=utf-8;` });
  const blobUrl = UrlApi.createObjectURL(blob);
  const link = doc.createElement('a');
  link.href = blobUrl;
  link.download = fileName;
  doc.body.appendChild(link);
  link.click();
  doc.body.removeChild(link);
  UrlApi.revokeObjectURL(blobUrl);
}

// Write a real .csv file into app cache and hand it to the OS share sheet (includes "Save to Files" on iOS)
export async function shareSubscriptionsCsvFile(subscriptions: Subscription[]): Promise<void> {
  const fileName = buildCsvExportFilename();
  const content = buildCsvFileContent(subscriptions);

  if (Platform.OS === 'web') {
    triggerWebCsvDownload(fileName, content);
    return;
  }

  const { File, Paths } = loadFileSystemModule();
  const Sharing = loadSharingModule();

  const cacheFile = new File(Paths.cache, fileName);
  cacheFile.create({ overwrite: true });
  await cacheFile.write(content);

  if (!(await Sharing.isAvailableAsync())) {
    Alert.alert('Sharing Unavailable', 'File sharing is not supported on this device.');
    return;
  }

  await Sharing.shareAsync(cacheFile.uri, {
    mimeType: CSV_MIME_TYPE,
    UTI: CSV_UTI,
    dialogTitle: 'Export Subscriptions (CSV)',
  });
}

// Let the user pick Downloads/Documents via the OS folder picker and save the .csv file directly
export async function saveSubscriptionsCsvToFolder(subscriptions: Subscription[]): Promise<boolean> {
  const fileName = buildCsvExportFilename();
  const content = buildCsvFileContent(subscriptions);

  try {
    const { Directory } = loadFileSystemModule();
    const pickedDir = await Directory.pickDirectoryAsync();
    const targetFile = pickedDir.createFile(fileName, CSV_MIME_TYPE);
    await targetFile.write(content);
    Alert.alert('CSV Downloaded', `Saved ${fileName} to the selected folder.`);
    return true;
  } catch (err) {
    if (isPickerCancellation(err)) {
      return false;
    }
    throw err;
  }
}

function formatExportError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (/native module|ExpoFileSystem|ExpoSharing/i.test(message)) {
    return 'CSV file export needs an updated development build (rebuild the dev client after adding expo-file-system and expo-sharing).';
  }
  return message;
}

// Main entry point: Android offers direct folder download or file share; iOS uses the native share sheet ("Save to Files")
export async function exportSubscriptionsCsv(subscriptions: Subscription[]): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      await shareSubscriptionsCsvFile(subscriptions);
    } catch (err) {
      Alert.alert('Export Failed', formatExportError(err));
    }
    return;
  }

  if (Platform.OS === 'android') {
    await new Promise<void>((resolve) => {
      Alert.alert(
        'Export CSV File',
        'Download alle-abo-export.csv directly to a folder (e.g. Downloads) or share the .csv file?',
        [
          {
            text: 'Save to Folder',
            onPress: async () => {
              try {
                await saveSubscriptionsCsvToFolder(subscriptions);
              } catch (err) {
                Alert.alert('Export Failed', formatExportError(err));
              } finally {
                resolve();
              }
            },
          },
          {
            text: 'Share .csv File',
            onPress: async () => {
              try {
                await shareSubscriptionsCsvFile(subscriptions);
              } catch (err) {
                Alert.alert('Export Failed', formatExportError(err));
              } finally {
                resolve();
              }
            },
          },
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => resolve(),
          },
        ],
        { cancelable: true, onDismiss: () => resolve() }
      );
    });
    return;
  }

  try {
    await shareSubscriptionsCsvFile(subscriptions);
  } catch (err) {
    Alert.alert('Export Failed', formatExportError(err));
  }
}
