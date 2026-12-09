import { Platform, Share } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';

import { originalImageUrl } from '@/src/lib/tmdb';

const SHARE_CACHE_DIRNAME = 'shared-images';

const SHARE_IMAGE_SIZE = 'original';

function cacheFileName(tmdbFilePath: string): string {
  return `${SHARE_IMAGE_SIZE}-${tmdbFilePath.replace(/^\/+/, '')}`;
}

function toFileUri(path: string): string {
  return path.startsWith('file://') ? path : `file://${path}`;
}

async function stageForSharing(tmdbFilePath: string, url: string): Promise<File> {
  const directory = new Directory(Paths.cache, SHARE_CACHE_DIRNAME);
  if (!directory.exists) {
    directory.create({ idempotent: true });
  }

  const target = new File(directory, cacheFileName(tmdbFilePath));
  if (target.exists) return target;

  const cachedPath = await Image.getCachePathAsync(url);
  if (cachedPath) {
    const cached = new File(toFileUri(cachedPath));
    if (cached.exists) {
      cached.copy(target);
      if (target.exists) return target;
    }
  }

  await File.downloadFileAsync(url, target);
  return target;
}

export async function shareTmdbImage(tmdbFilePath: string): Promise<void> {
  const url = originalImageUrl(tmdbFilePath);
  if (!url) {
    throw new Error('Image has no file path');
  }

  if (Platform.OS !== 'ios') {
    await Share.share({ message: url });
    return;
  }

  const file = await stageForSharing(tmdbFilePath, url);
  await Share.share({ url: file.uri });
}
