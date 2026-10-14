import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectStudyNotes } from '../lib/study-notes.ts';
import type { VideoStudy } from '../lib/youtube.ts';
import type { NetflixClip } from '../lib/netflix.ts';

function video(id: string, notes: string): VideoStudy {
  return { id, videoId: 'MxkVneD7-HY', title: 'English conversation', url: 'https://www.youtube.com/watch?v=MxkVneD7-HY',
    notes, createdAt: '2026-10-01T12:00:00.000Z', updatedAt: '2026-10-05T12:00:00.000Z', start: 0, end: 30,
    cues: [{ start: 0, end: 3, text: 'Unrevealed caption' }], rightsBasis: '', attempts: {}, revealed: [], shadowed: [], selectedCue: 0 };
}
function clip(id: string, notes: string, date: string): NetflixClip {
  return { id, notes, watchId: '12345', title: 'Favorite movie', start: 15, end: 25, createdAt: date };
}

test('collects full saved notes from both sources without exposing caption or dictation data', () => {
  const text = '[00:01] A useful phrase.\n\n' + 'A long note. '.repeat(2000);
  const state = { videos: [video('youtube-note', text)], netflixClips: [clip('netflix-note', 'Shadow this line.', '2026-10-06T12:00:00.000Z')] };
  const original = structuredClone(state);
  const notes = collectStudyNotes(state);
  assert.deepEqual(notes.map(note => note.source), ['netflix', 'youtube']);
  assert.equal(notes[1].text, text);
  assert.equal(notes[1].practiceUrl, '/youtube?video=youtube-note&tab=notes');
  assert.equal(notes[0].practiceUrl, '/netflix#saved-netflix-note');
  assert.equal(notes[0].start, 15);
  assert.equal(notes[0].end, 25);
  assert.ok(!JSON.stringify(notes).includes('Unrevealed caption'));
  assert.ok(!('attempts' in notes[1]));
  assert.deepEqual(state, original);
});

test('keeps all Netflix saved sections for the same movie and excludes empty notes', () => {
  const notes = collectStudyNotes({
    videos: [video('blank', ' \n\t'), video('kept', '  Keep the original spacing.\n')],
    netflixClips: [clip('first', 'First section', '2026-10-03T12:00:00.000Z'), clip('second', 'Second section', '2026-10-04T12:00:00.000Z'), clip('blank', '', '2026-10-07T12:00:00.000Z')],
  });
  assert.deepEqual(notes.map(note => note.id), ['youtube:kept', 'netflix:second', 'netflix:first']);
  assert.equal(notes[0].text, '  Keep the original spacing.\n');
});

test('supports accounts without saved Netflix sections', () => {
  assert.deepEqual(collectStudyNotes({ videos: [] }), []);
  const notes = collectStudyNotes({ videos: [video('id with spaces', 'One note')] });
  assert.equal(notes[0].practiceUrl, '/youtube?video=id%20with%20spaces&tab=notes');
});
