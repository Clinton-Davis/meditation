import type { AudioSource } from 'expo-audio';
import { Asset } from 'expo-asset';

import type { Source } from './queue';

// expo-audio resolves require() ids for most of its API, but not for
// AudioPlaylist.add() on Android, where a bare number throws. This mirrors its
// internal resolveSource() so bundled files can be added to a playlist.
export function toAudioSource(source: Source): AudioSource {
  if (typeof source === 'string') return { uri: source };
  const asset = Asset.fromModule(source);
  return { uri: asset.localUri ?? asset.uri, assetId: source, ...(asset.name ? { name: asset.name } : {}) };
}
