import type { SentenceCue } from './sentence-cues';
import type { VideoAttempt } from './youtube';
import type { Cue } from './youtube';

export type NetflixDictationResponse = {
  answer: string;
  captions: boolean;
  attempt?: VideoAttempt;
  referenceText?: string;
  revealedSentenceKeys?: string[];
};

export function netflixSentenceKey(watchId: string, sourceId: string, sentence: Pick<SentenceCue, 'key'>) {
  // Timing adjustments do not turn an uploaded sentence back into an unseen one.
  const visibilitySource = sourceId.startsWith('file:') ? sourceId.split(':').slice(0, 2).join(':') : sourceId;
  return JSON.stringify([watchId, visibilitySource, sentence.key]);
}

export async function netflixCaptionFileId(cues: Cue[]) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(cues)));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function netflixDictationSelection(watchId: string, sourceId: string, sentences: SentenceCue[], selectedIndexes: number[]) {
  const indexes = [...new Set(selectedIndexes)].filter(index => !!sentences[index]).sort((a, b) => a - b);
  const sentenceKeys = indexes.map(index => netflixSentenceKey(watchId, sourceId, sentences[index]));
  return {
    key: JSON.stringify([watchId, sourceId, sentenceKeys]),
    sentenceKeys,
    indexes,
    text: indexes.map(index => sentences[index].text).join(' '),
  };
}
