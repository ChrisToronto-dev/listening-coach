import { test } from 'node:test';
import assert from 'node:assert/strict';
import { netflixCaptionFileId, netflixDictationSelection, netflixSentenceKey } from '../lib/netflix-dictation.ts';
import type { SentenceCue } from '../lib/sentence-cues.ts';
import { groupSentenceCues } from '../lib/sentence-cues.ts';
import { recordCaption, restoreCaptionIdentities } from '../lib/netflix-captions.ts';

const sentences: SentenceCue[] = [
  { key: '10:0', start: 10, end: 12, firstIndex: 0, lastIndex: 0, text: 'First sentence.' },
  { key: '12:0', start: 12, end: 14, firstIndex: 1, lastIndex: 1, text: 'Second sentence.' },
  { key: '14:0', start: 14, end: 16, firstIndex: 2, lastIndex: 2, text: 'Third sentence.' },
];

test('Netflix dictation reference contains exactly the selected sentences', () => {
  const selection = netflixDictationSelection('movie', 'recorded:movie', sentences, [2, 0, 2, 99]);
  assert.equal(selection.text, 'First sentence. Third sentence.');
  assert.deepEqual(selection.indexes, [0, 2]);
  assert.equal(selection.sentenceKeys.length, 2);
  assert.ok(!selection.sentenceKeys.includes(netflixSentenceKey('movie', 'recorded:movie', sentences[1])));
});

test('single and multiple sentence answers have separate scopes', () => {
  const first = netflixDictationSelection('movie', 'recorded:movie', sentences, [0]);
  const second = netflixDictationSelection('movie', 'recorded:movie', sentences, [1]);
  const both = netflixDictationSelection('movie', 'recorded:movie', sentences, [0, 1]);
  assert.equal(new Set([first.key, second.key, both.key]).size, 3);
  assert.equal(second.text, 'Second sentence.');
});

test('answer identity survives newly recorded captions changing row indexes', () => {
  const original = netflixDictationSelection('movie', 'recorded:movie', sentences, [1]);
  const earlier: SentenceCue = { key: '5:0', start: 5, end: 7, firstIndex: 0, lastIndex: 0, text: 'Earlier caption.' };
  const shifted = netflixDictationSelection('movie', 'recorded:movie', [earlier, ...sentences], [2]);
  assert.equal(original.key, shifted.key);
  assert.deepEqual(original.sentenceKeys, shifted.sentenceKeys);
});

test('answers and revealed captions remain isolated by title and caption source', () => {
  const selection = netflixDictationSelection('movie', 'recorded:movie', sentences, [0]);
  const episode = netflixDictationSelection('episode', 'recorded:movie', sentences, [0]);
  const uploaded = netflixDictationSelection('movie', 'file:1:0', sentences, [0]);
  assert.equal(new Set([selection.key, episode.key, uploaded.key]).size, 3);
  assert.equal(new Set([...selection.sentenceKeys, ...episode.sentenceKeys, ...uploaded.sentenceKeys]).size, 3);
});

test('uploaded caption identity is stable after reopening but distinct for different files at the same times', async () => {
  const cues = sentences.map(({ start, end, text }) => ({ start, end, text }));
  const original = await netflixCaptionFileId(cues);
  const reopened = await netflixCaptionFileId(structuredClone(cues));
  const other = await netflixCaptionFileId(cues.map(cue => ({ ...cue, text: 'Different dialogue.' })));
  assert.equal(original, reopened);
  assert.notEqual(original, other);
  const visible = netflixSentenceKey('movie', `file:${original}:0`, sentences[0]);
  assert.equal(visible, netflixSentenceKey('movie', `file:${reopened}:0`, sentences[0]));
  assert.notEqual(visible, netflixSentenceKey('movie', `file:${other}:0`, sentences[0]));
});

test('a caption timing adjustment preserves visibility without revealing other sentences or episodes', () => {
  const visible = netflixSentenceKey('movie', 'file:content-hash:0', sentences[0]);
  assert.equal(visible, netflixSentenceKey('movie', 'file:content-hash:-3.5', sentences[0]));
  assert.notEqual(visible, netflixSentenceKey('movie', 'file:content-hash:0', sentences[1]));
  assert.notEqual(visible, netflixSentenceKey('episode', 'file:content-hash:0', sentences[0]));
});

test('replaying or resuming preserves revealed sentence and answer identities when capture timings shift', () => {
  const cues = [{ start: 10.3, end: 12, text: 'First sentence. Second sentence.' }, { start: 60, end: 62, text: 'First sentence. Second sentence.' }];
  const before = groupSentenceCues(cues);
  let captured = recordCaption(cues, { time: 10.1, text: cues[0].text });
  captured = recordCaption(captured, { time: 9.9, text: cues[0].text });
  const after = groupSentenceCues(captured);
  assert.equal(captured[0].start, 9.9);
  assert.equal(after[0].start, 9.9);
  assert.deepEqual(after.map(sentence => sentence.key), before.map(sentence => sentence.key));
  const saved = netflixDictationSelection('movie', 'recorded:movie', before, [0, 1]);
  const replayed = netflixDictationSelection('movie', 'recorded:movie', after, [0, 1]);
  assert.equal(saved.key, replayed.key);
  assert.deepEqual(saved.sentenceKeys, replayed.sentenceKeys);
  assert.ok(!saved.sentenceKeys.includes(netflixSentenceKey('movie', 'recorded:movie', after[2])));
});

test('restores earlier reveal keys after a legacy capture already shifted, without changing other captions', () => {
  const revealed = netflixSentenceKey('movie', 'recorded:movie', { key: '10.3:0' });
  const original = { watchId: 'movie', title: 'Movie', cues: [{ start: 10.1, end: 12, text: 'First sentence.' }, { start: 60, end: 62, text: 'First sentence.' }], updatedAt: 1, revealedSentenceKeys: [revealed] };
  const repaired = restoreCaptionIdentities(original);
  assert.equal(repaired.cues[0].start, 10.1);
  assert.equal(netflixSentenceKey('movie', 'recorded:movie', groupSentenceCues(repaired.cues)[0]), revealed);
  assert.notEqual(netflixSentenceKey('movie', 'recorded:movie', groupSentenceCues(repaired.cues)[1]), revealed);
  assert.equal(repaired.cues[1], original.cues[1]);
  assert.ok(!('identityStart' in original.cues[0]));
  assert.equal(restoreCaptionIdentities(repaired), repaired);
});

test('legacy recovery ignores foreign titles, uploaded files, malformed keys and unrelated time ranges', () => {
  const track = { watchId: 'movie', title: 'Movie', cues: [{ start: 10, end: 15, text: 'Unseen.' }], updatedAt: 1,
    revealedSentenceKeys: ['invalid JSON', 'null', netflixSentenceKey('other', 'recorded:other', { key: '10.3:0' }), netflixSentenceKey('movie', 'file:hash:0', { key: '10.3:0' }), netflixSentenceKey('movie', 'recorded:movie', { key: '13:0' })] };
  assert.equal(restoreCaptionIdentities(track), track);
});
