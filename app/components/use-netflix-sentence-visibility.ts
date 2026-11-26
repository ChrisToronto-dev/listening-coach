'use client';
import { useCallback, useEffect, useState } from 'react';
import { captionTrack, revealCaptionSentences } from '@/lib/netflix-caption-store';

type Visibility = { watchId: string; keys: string[]; error: string };
const storageError = 'Could not save or restore visible sentences. They will stay visible for now. Try saving again to keep them after reopening.';

export function useNetflixSentenceVisibility(watchId: string) {
  const [saved, setSaved] = useState<Visibility>({ watchId: '', keys: [], error: '' });
  useEffect(() => {
    if (!watchId) return;
    let live = true;
    captionTrack(watchId).then(track => {
      if (live) setSaved(previous => ({ watchId, keys: [...new Set([...(previous.watchId === watchId ? previous.keys : []), ...(track.revealedSentenceKeys ?? [])])], error: '' }));
    }).catch(() => {
      if (live) setSaved(previous => ({ watchId, keys: previous.watchId === watchId ? previous.keys : [], error: storageError }));
    });
    return () => { live = false; };
  }, [watchId]);

  const reveal = useCallback(async (keys: string[]) => {
    if (!watchId) return;
    setSaved(previous => ({ watchId, keys: [...new Set([...(previous.watchId === watchId ? previous.keys : []), ...keys])], error: '' }));
    try {
      const persisted = await revealCaptionSentences(watchId, keys);
      setSaved(previous => previous.watchId !== watchId ? previous : { watchId, keys: [...new Set([...previous.keys, ...persisted])], error: '' });
    } catch {
      setSaved(previous => previous.watchId !== watchId ? previous : { ...previous, error: storageError });
    }
  }, [watchId]);

  return { keys: saved.watchId === watchId ? saved.keys : [], error: saved.watchId === watchId ? saved.error : '', reveal };
}
