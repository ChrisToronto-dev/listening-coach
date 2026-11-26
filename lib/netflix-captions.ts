import type { Cue } from './youtube';

export type CaptionSample = { time: number; text: string };
export type CaptionTrack = { watchId: string; title: string; cues: Cue[]; updatedAt: number; revealedSentenceKeys?: string[] };

// These are observed intervals, not the original subtitle file's exact timings.
export function recordCaption(cues: Cue[], sample: CaptionSample, previous?: CaptionSample): Cue[] {
  if (!Number.isFinite(sample.time) || sample.time < 0 || sample.time >= 86400) return cues;
  const text = sample.text.trim().slice(0, 2000), time = Math.round(sample.time * 1000) / 1000;
  const continuous = previous && time > previous.time && time - previous.time <= 1.5;
  let next = cues;
  // End the preceding caption when it disappears or changes during normal playback.
  if (continuous && previous.text.trim() !== text) {
    next = cues.map(c => c.text === previous.text.trim() && c.start <= previous.time && c.end > time && c.end <= previous.time + .501 ? { ...c, end: time } : c);
  }
  if (!text) return next;
  const cue: Cue = { start: continuous && previous.text.trim() === text ? previous.time : time, end: Math.min(86400, time + .5), text };
  let identityStart: number | undefined;
  const kept: Cue[] = [];
  for (const old of next) {
    // Repair legacy text only when a newly observed line break proves the missing boundary.
    const sameText = old.text === text || (text.includes('\n') && old.text === text.replace(/\n/g, ''));
    if (sameText && old.start <= cue.end && old.end >= cue.start) {
      // Replaying can detect the same caption a little earlier. Keep its first
      // identity even as its playback interval becomes more accurate.
      identityStart ??= old.identityStart ?? old.start;
      cue.start = Math.min(cue.start, old.start); cue.end = Math.max(cue.end, old.end);
    } else kept.push(old);
  }
  if (identityStart !== undefined && identityStart !== cue.start) cue.identityStart = identityStart;
  kept.push(cue);
  kept.sort((a, b) => a.start - b.start || a.end - b.end);
  if (kept.length > 5000 || JSON.stringify(kept).length > 1_500_000) throw Error('This title has reached the caption storage limit. Previously saved captions are still available.');
  return kept;
}

// Older tracks may already have shifted before stable identities were stored.
// Recover their original anchors from saved reveal keys, without changing times
// or revealing the same dialogue elsewhere in the episode.
export function restoreCaptionIdentities(track: CaptionTrack): CaptionTrack {
  const starts = new Set(track.cues.map(cue => cue.start));
  const anchors = new Set<number>();
  for (const key of track.revealedSentenceKeys ?? []) {
    try {
      const [watchId, source, sentenceKey] = JSON.parse(key);
      if (watchId !== track.watchId || source !== `recorded:${track.watchId}` || typeof sentenceKey !== 'string') continue;
      const match = sentenceKey.match(/^(\d+(?:\.\d+)?):\d+$/);
      if (match && !starts.has(Number(match[1]))) anchors.add(Number(match[1]));
    } catch { /* Ignore unrecognized legacy keys. */ }
  }
  let cues = track.cues;
  for (const anchor of [...anchors].sort((a, b) => a - b)) {
    let low = 0, high = cues.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (cues[middle].start <= anchor) low = middle + 1;
      else high = middle;
    }
    const index = low - 1, cue = cues[index];
    if (!cue || cue.identityStart !== undefined || anchor >= cue.end || anchor - cue.start > 1.5) continue;
    if (cues === track.cues) cues = [...cues];
    cues[index] = { ...cue, identityStart: anchor };
  }
  return cues === track.cues ? track : { ...track, cues };
}
