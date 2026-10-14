import type { State } from './core';

export type StudyNote = {
  id: string;
  source: 'youtube' | 'netflix';
  title: string;
  text: string;
  date: string;
  practiceUrl: string;
  originalUrl: string;
  start?: number;
  end?: number;
};

export function collectStudyNotes(state: Pick<State, 'videos' | 'netflixClips'>): StudyNote[] {
  const youtube: StudyNote[] = state.videos.filter(video => video.notes.trim()).map(video => ({
    id: `youtube:${video.id}`,
    source: 'youtube',
    title: video.title,
    text: video.notes,
    date: video.updatedAt,
    practiceUrl: `/youtube?video=${encodeURIComponent(video.id)}&tab=notes`,
    originalUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(video.videoId)}`,
  }));
  const netflix: StudyNote[] = (state.netflixClips ?? []).filter(clip => clip.notes.trim()).map(clip => ({
    id: `netflix:${clip.id}`,
    source: 'netflix',
    title: clip.title,
    text: clip.notes,
    date: clip.createdAt,
    practiceUrl: `/netflix#saved-${encodeURIComponent(clip.id)}`,
    originalUrl: `https://www.netflix.com/watch/${encodeURIComponent(clip.watchId)}`,
    start: clip.start,
    end: clip.end,
  }));
  return [...youtube, ...netflix].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}
