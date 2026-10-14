'use client';
/* Links reload the document to open the saved video's notes and account state. */
/* eslint-disable @next/next/no-html-link-for-pages */
import { useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, NotebookPen, Search, Tv, Video } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatTime } from '@/lib/youtube';
import type { StudyNote } from '@/lib/study-notes';
import './all-notes.css';

export function AllNotes() {
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [source, setSource] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [unauthorized, setUnauthorized] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true); setError(''); setUnauthorized(false);
      try {
        const response = await fetch('/api/notes', { signal: controller.signal, cache: 'no-store' });
        const data = await response.json() as { notes: StudyNote[]; error?: string };
        if (controller.signal.aborted) return;
        if (!response.ok) { setUnauthorized(response.status === 401); throw Error(data.error ?? 'Could not load your notes.'); }
        setNotes(data.notes);
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Could not load your notes.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [reload]);

  const query = search.trim().toLowerCase();
  const visible = notes.filter(note => (source === 'all' || note.source === source) && `${note.title}\n${note.text}`.toLowerCase().includes(query));
  const youtubeCount = notes.filter(note => note.source === 'youtube').length;
  const netflixCount = notes.length - youtubeCount;

  return <section className="all-notes" aria-label="All saved study notes" aria-busy={loading}>
    <div className="notes-toolbar">
      <Tabs value={source} onValueChange={setSource}><TabsList aria-label="Filter notes by source">
        <TabsTrigger value="all">All <span>{notes.length}</span></TabsTrigger>
        <TabsTrigger value="youtube">YouTube <span>{youtubeCount}</span></TabsTrigger>
        <TabsTrigger value="netflix">Netflix <span>{netflixCount}</span></TabsTrigger>
      </TabsList></Tabs>
      <label className="search notes-search"><Search size={17}/><input type="search" aria-label="Search notes by title or text" placeholder="Search titles and notes" value={search} onChange={event => setSearch(event.target.value)}/></label>
    </div>
    {loading ? <div className="panel empty-state" role="status"><NotebookPen size={32}/><p>Loading your notes…</p></div>
      : error ? <div className="panel empty-state"><p role="alert">{error}</p>{unauthorized ? <a className="primary" href="/login?return_to=/notes">Sign in<ArrowRight size={16}/></a> : <button className="secondary" onClick={() => setReload(value => value + 1)}>Try again</button>}</div>
      : !notes.length ? <div className="panel empty-state"><NotebookPen size={36}/><h2>Your notes will collect here.</h2><p>Save something in My Notes while practicing with YouTube or Netflix.</p><div className="notes-empty-links"><a className="secondary" href="/youtube">YouTube Practice<ArrowRight size={16}/></a><a className="secondary" href="/netflix">Netflix Practice<ArrowRight size={16}/></a></div></div>
      : <>
        <p className="notes-results" role="status">{visible.length} {visible.length === 1 ? 'note' : 'notes'}{source === 'all' ? ' across YouTube and Netflix' : ` from ${source === 'youtube' ? 'YouTube' : 'Netflix'}`}</p>
        {!visible.length ? <div className="panel empty-state"><Search size={32}/><h2>No matching notes.</h2><p>Try another search or choose a different source.</p><button className="secondary" onClick={() => { setSearch(''); setSource('all'); }}>Show all notes</button></div> : <div className="notes-list">{visible.map(note => <article className="panel note-card" key={note.id}>
          <div className="note-heading"><div><span className={`note-source ${note.source}`}>{note.source === 'youtube' ? <Video size={14}/> : <Tv size={14}/>} {note.source === 'youtube' ? 'YouTube' : 'Netflix'}</span><h2>{note.title}</h2>{note.start !== undefined && note.end !== undefined && <p className="note-range">Saved section · {formatTime(note.start)} – {formatTime(note.end)}</p>}</div><a className="text-button blue-text note-practice-link" href={note.practiceUrl}>Open practice<ArrowRight size={15}/></a></div>
          <p className="note-content">{note.text}</p>
          <div className="note-footer"><span>MY NOTES</span><a className="text-button" href={note.originalUrl} target="_blank" rel="noreferrer">Open in {note.source === 'youtube' ? 'YouTube' : 'Netflix'}<ExternalLink size={14}/></a></div>
        </article>)}</div>}
      </>}
  </section>;
}
