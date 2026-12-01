'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Repeat2, Check, ChevronLeft, ChevronRight, BookOpen, Eye } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { formatTime, type VideoAttempt, type VideoView } from '@/lib/youtube';
import type { YouTubePlayerStatus } from './youtube-player';
import './youtube-practice.css';

type Props = {
  status: YouTubePlayerStatus; start: number; end: number; loop: boolean; busy: boolean;
  count: number; label: string; answer: string; captions: boolean; attempt?: VideoAttempt;
  transcript: string; hasPrevious: boolean; hasNext: boolean;
  sentences: VideoView['transcriptCues']; selectedSentenceIndexes: number[]; checkedSentences: number[];
  playbackSentenceIndex?: number;
  resizableSentenceList?: boolean;
  onPlay: () => void; onReplay: () => void; onRewind: (seconds: number) => void; onLoop: (next: boolean) => void;
  onAnswer: (text: string) => void; onCaptions: (next: boolean) => void;
  onSubmit: () => void; onPrevious: () => void; onNext: () => void;
  onSelectRange: (start: number, end: number, repeat: boolean, sentenceIndexes?: number[]) => void;
  onSelectSentence: (index: number) => void; onToggleSentence: (index: number) => void; onClearSentences: () => void;
  onRevealSentence?: (index: number) => void;
  onImport: () => void; onNotes: () => void;
  attemptStateLabel?: string; submitHelp?: string; feedbackHelp?: string;
  emptyTitle?: string; emptyBody?: string; emptyActionLabel?: string;
  shadowingOnly?: boolean;
};

const defaultSentenceListHeight = 220;
const minSentenceListHeight = 110;
const maxSentenceListHeight = 720;

function sectionTime(seconds: number) {
  return `${formatTime(seconds)}.${String(Math.floor((seconds % 1) * 10))}`;
}

function sectionDuration(start: number, end: number) {
  const duration = Math.max(0, end - start);
  return `${duration.toFixed(duration < 1 ? 2 : 1)} sec`;
}

export function YouTubePractice(props: Props) {
  const { status, start, end, loop, busy, count, label, answer, captions, attempt, transcript } = props;
  const shadowingOnly = props.shadowingOnly ?? false;
  const form = useRef<HTMLFormElement>(null);
  const practiceRoot = useRef<HTMLDivElement>(null);
  const sentenceList = useRef<HTMLDivElement>(null);
  const sentenceListId = useId();
  const [sentenceListHeight, setSentenceListHeight] = useState(defaultSentenceListHeight);
  const resizeDrag = useRef<{ pointerId: number; startY: number; startHeight: number } | null>(null);
  const shortcuts = useRef({ ready: status.ready, busy, onPlay: props.onPlay, onReplay: props.onReplay, onRewind: props.onRewind });
  const checked = props.checkedSentences;
  useEffect(() => {
    shortcuts.current = { ready: status.ready, busy, onPlay: props.onPlay, onReplay: props.onReplay, onRewind: props.onRewind };
  }, [status.ready, busy, props.onPlay, props.onReplay, props.onRewind]);
  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!practiceRoot.current?.getClientRects().length) return;
      const action = event.code || event.key;
      if (!['F1', 'F2', 'F3', 'F4'].includes(action)) return;
      event.preventDefault();
      if (!shortcuts.current.ready || shortcuts.current.busy) return;
      if (action === 'F4') {
        if (!event.repeat) shortcuts.current.onPlay();
      } else if (action === 'F1') shortcuts.current.onReplay();
      else shortcuts.current.onRewind(action === 'F2' ? 3 : 5);
    }
    window.addEventListener('keydown', handleShortcut, true);
    return () => window.removeEventListener('keydown', handleShortcut, true);
  }, []);
  function centerCurrentSentence() {
    const list = sentenceList.current;
    const current = list?.querySelector<HTMLElement>('.is-at-playback-time')
      ?? list?.querySelector<HTMLElement>('[data-current-sentence="true"]');
    if (list && current) list.scrollTop += current.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientHeight / 2;
  }
  function resizeSentenceList(height: number) {
    setSentenceListHeight(Math.round(Math.max(minSentenceListHeight, Math.min(maxSentenceListHeight, height))));
  }
  const firstChecked = checked.length ? Math.min(...checked) : -1;
  const lastChecked = checked.length ? Math.max(...checked) : -1;
  const rangeCount = checked.length;
  const rangeStart = props.sentences[firstChecked]?.start;
  const rangeEnd = props.sentences[lastChecked]?.end;
  const canUseChecked = !busy && rangeCount >= 1 && rangeCount <= 100 && rangeStart !== undefined && rangeEnd !== undefined;
  function useChecked() {
    if (canUseChecked) props.onSelectRange(rangeStart!, rangeEnd!, loop, [...checked].sort((a, b) => a - b));
  }
  const canSubmit = count > 0 && !attempt && !busy && !!answer.trim();
  const playback = <div className="yt-practice-transport" role="group" aria-label="Practice playback">
    <div className="yt-play-buttons">
      <button className="primary" disabled={!status.ready || busy} onClick={props.onPlay} aria-keyshortcuts="F4" title="Play / pause (F4)">{status.playing ? <Pause size={18}/> : <Play size={18}/>} {status.playing ? 'Pause' : 'Play'} <span className="yt-hotkey">F4</span></button>
      <button className="secondary" disabled={!status.ready || busy} onClick={props.onReplay} aria-keyshortcuts="F1 Alt+R" title="Play from start (F1 / Alt/Option + R)"><RotateCcw size={17}/>Play from start <span className="yt-hotkey">F1</span></button>
      <button className="secondary yt-rewind" disabled={!status.ready || busy} onClick={() => props.onRewind(3)} aria-keyshortcuts="F2" title="Go back 3 seconds (F2)" aria-label="Go back 3 seconds, F2">−3s <span className="yt-hotkey">F2</span></button>
      <button className="secondary yt-rewind" disabled={!status.ready || busy} onClick={() => props.onRewind(5)} aria-keyshortcuts="F3" title="Go back 5 seconds (F3)" aria-label="Go back 5 seconds, F3">−5s <span className="yt-hotkey">F3</span></button>
      <button className="yt-repeat" role="switch" aria-label="Repeat selection" aria-checked={loop} disabled={!status.ready || busy || !count} onClick={() => props.onLoop(!loop)}><Repeat2 size={17}/>Repeat <strong>{loop ? 'On' : 'Off'}</strong></button>
    </div>
    <div className="yt-playback-info"><span>{count ? `${sectionTime(start)} – ${sectionTime(end)} · ${sectionDuration(start, end)}` : 'Full video'}</span><small>{!status.ready ? 'Waiting for player' : loop ? 'Repeating your selection' : 'Repeat off · playback continues'}</small></div>
  </div>;
  return <div ref={practiceRoot} className="yt-practice" onKeyDown={event => {
    if (event.nativeEvent.isComposing) return;
    if (event.altKey && event.code === 'KeyR') {
      event.preventDefault();
      if (status.ready && !busy) props.onReplay();
    }
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      if (!shadowingOnly && canSubmit) form.current?.requestSubmit();
    }
  }}>
    <div className="yt-practice-header">
      <div><span className="nf-overline">{shadowingOnly ? 'LISTEN · REPEAT · SHADOW' : 'LISTEN · WRITE · CHECK'}</span><h3>{shadowingOnly ? count > 1 ? 'Listen and shadow this passage.' : 'Listen closely. Shadow the sentence.' : count > 1 ? 'One passage, one answer.' : 'Listen closely. Write what you hear.'}</h3></div>
      {count > 0 && <span className="yt-attempt-state">{shadowingOnly ? 'Ready to shadow' : attempt ? props.attemptStateLabel ?? 'First answer saved' : 'Ready to practice'}</span>}
    </div>
    {count > 0 ? <>
      <div className="yt-practice-scope">
        <button className="secondary" aria-label="Previous sentence" disabled={busy || !props.hasPrevious} onClick={props.onPrevious}><ChevronLeft size={17}/></button>
        <div>{props.selectedSentenceIndexes[0] !== undefined && <label className="yt-scope-mark"><input type="checkbox" checked={checked.includes(props.selectedSentenceIndexes[0])} disabled={busy} onChange={() => props.onToggleSentence(props.selectedSentenceIndexes[0])}/>Mark sentence {props.selectedSentenceIndexes[0] + 1}</label>}<strong>{label}</strong><span className="yt-scope-time">In video: {sectionTime(start)} – {sectionTime(end)} <b>· {sectionDuration(start, end)}</b></span><small>{shadowingOnly ? 'Listen, then repeat the line aloud.' : count > 1 ? 'Write all selected sentences in one answer.' : 'Listen as often as you need before checking.'}</small></div>
        <button className="secondary" aria-label="Next sentence" disabled={busy || !props.hasNext} onClick={props.onNext}><ChevronRight size={17}/></button>
      </div>
      <div className="yt-marked-actions"><span>{checked.length ? `${checked.length} marked · ${rangeCount} selected sentence${rangeCount === 1 ? '' : 's'}${rangeStart !== undefined && rangeEnd !== undefined ? ` · ${sectionDuration(rangeStart, rangeEnd)} total range` : ''}` : 'Mark sentences with the checkbox as you move with the arrows.'}</span><button type="button" className="text-button" disabled={!checked.length} onClick={props.onClearSentences}>Clear</button><button type="button" className="secondary" disabled={!canUseChecked} onClick={useChecked}>Use checked sentences</button></div>
      {rangeCount > 100 && <small className="yt-sentence-limit">Choose a section of up to 100 sentences.</small>}
      {props.sentences.length > 0 && <details className="yt-sentence-picker" onToggle={event => {if(event.currentTarget.open) requestAnimationFrame(centerCurrentSentence);}}>
        <summary>Choose sentences here <span>{checked.length ? `${checked.length} checked` : 'No sentences checked'}</span></summary>
        <p>{shadowingOnly ? 'All captured subtitles are shown. Click a sentence to shadow it now, or check several sentences to practice them together.' : 'Click a sentence to practice it now. Check several sentences, then use the checked section to practice them together.'}</p>
        <div id={sentenceListId} className="yt-sentence-list" ref={sentenceList} role="group" aria-label="Practice sentence selection" style={props.resizableSentenceList ? { maxHeight: sentenceListHeight } : undefined}>
          {props.sentences.map((sentence, index) => {
            const selected = props.selectedSentenceIndexes.includes(index);
            const marked = checked.includes(index);
            const atPlaybackTime = index === props.playbackSentenceIndex;
            const current = atPlaybackTime ? 'time' : props.playbackSentenceIndex === undefined && selected ? 'true' : undefined;
            return <div className={`yt-sentence-row${marked ? ' is-checked' : ''}${selected ? ' is-current' : ''}${atPlaybackTime ? ' is-at-playback-time' : ''}`} key={`${sentence.key}:${index}`} data-current-sentence={index === props.selectedSentenceIndexes[0] ? 'true' : undefined}>
              <input type="checkbox" aria-label={`Mark sentence ${index + 1}`} checked={marked} disabled={busy} onChange={() => props.onToggleSentence(index)}/>
              <span className="yt-sentence-number">{index + 1}</span>
              <button type="button" className="yt-sentence-detail" aria-current={current} disabled={busy} onClick={() => props.onSelectSentence(index)}>
                <strong>{sentence.text || 'Listen first'}</strong>
                <small>{sectionTime(sentence.start)} – {sectionTime(sentence.end)} · {sectionDuration(sentence.start, sentence.end)}{atPlaybackTime && <span className="yt-sentence-now">Now</span>}</small>
              </button>
              {props.onRevealSentence && <button type="button" className="yt-sentence-reveal" disabled={busy || !!sentence.text} aria-label={sentence.text ? `Sentence ${index + 1} is visible` : `See sentence ${index + 1}`} onClick={() => props.onRevealSentence?.(index)}><Eye size={14}/>{sentence.text ? 'Visible' : 'See sentence'}</button>}
            </div>;
          })}
        </div>
        {props.resizableSentenceList && <div
          className="yt-sentence-resize"
          role="separator"
          aria-label="Resize sentence list"
          aria-controls={sentenceListId}
          aria-orientation="horizontal"
          aria-valuemin={minSentenceListHeight}
          aria-valuemax={maxSentenceListHeight}
          aria-valuenow={sentenceListHeight}
          title="Drag up or down to resize the sentence list"
          tabIndex={0}
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0) return;
            const startHeight = sentenceList.current?.getBoundingClientRect().height ?? sentenceListHeight;
            resizeDrag.current = { pointerId: event.pointerId, startY: event.clientY, startHeight };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={event => {
            const drag = resizeDrag.current;
            if (drag?.pointerId === event.pointerId) resizeSentenceList(drag.startHeight + event.clientY - drag.startY);
          }}
          onLostPointerCapture={() => { resizeDrag.current = null; }}
          onKeyDown={event => {
            if (event.key === 'ArrowDown') resizeSentenceList(sentenceListHeight + 30);
            else if (event.key === 'ArrowUp') resizeSentenceList(sentenceListHeight - 30);
            else if (event.key === 'Home') resizeSentenceList(minSentenceListHeight);
            else if (event.key === 'End') resizeSentenceList(maxSentenceListHeight);
            else return;
            event.preventDefault();
          }}
        />}
      </details>}
      {playback}
      {!shadowingOnly && <form ref={form} onSubmit={event => {event.preventDefault(); if (canSubmit) props.onSubmit();}}>
        <label className="dictation-label">Your answer<textarea placeholder="Type everything you hear…" value={attempt?.answer ?? answer} readOnly={!!attempt} aria-describedby="practice-shortcuts" maxLength={20000} spellCheck={false} autoComplete="off" autoCorrect="off" autoCapitalize="off" onChange={event => props.onAnswer(event.target.value)}/></label>
        <div className="yt-answer-options">
          <label className="check-label"><Checkbox checked={attempt?.captions ?? captions} disabled={!!attempt || busy} onCheckedChange={value => props.onCaptions(value === true)}/>I used captions or a hint</label>
          <small id="practice-shortcuts">F4 to play / pause · Alt/Option + R to replay · Ctrl/⌘ + Enter to check</small>
        </div>
        {attempt ? <div className="answer-feedback" role="status">
          <div className="yt-feedback-heading"><strong>{attempt.accuracy}% word match</strong><span>{attempt.captions ? 'Captions / hint used' : 'Without hints'}</span></div>
          <span className="nf-overline">REFERENCE TRANSCRIPT</span><p>{transcript}</p>
          <small>{props.feedbackHelp ?? 'Your first answer is saved. Capitalization, punctuation, and some contractions are normalized. Replay the section to listen for what you missed.'}</small>
          {props.hasNext && <button type="button" className="secondary" disabled={busy} onClick={props.onNext}>Next sentence<ChevronRight size={16}/></button>}
        </div> : <div className="yt-submit-row"><button type="submit" className="primary" disabled={!canSubmit} aria-keyshortcuts="Control+Enter Meta+Enter"><Check size={17}/>{busy ? 'Saving…' : 'Check answer'}</button><small>{props.submitHelp ?? 'Your first answer is saved when you check it.'}</small></div>}
      </form>}
      <p className="yt-selection-help">{shadowingOnly ? 'Choose a sentence, play it, and repeat the section to practice shadowing.' : 'Use the checkbox between the arrows or open Choose sentences here. Turn on Repeat to loop the selected section.'}</p>
    </> : <>{playback}<div className="youtube-empty"><BookOpen size={30}/><h3>{props.emptyTitle ?? 'Add captions to start dictation.'}</h3><p>{props.emptyBody ?? 'You can play the video now. Import English captions or upload a VTT/SRT file to practice and check your answers.'}</p><div className="button-row"><button className="secondary" onClick={props.onImport}>{props.emptyActionLabel ?? 'Upload VTT / SRT'}</button><button className="text-button" onClick={props.onNotes}>Take notes while listening</button></div></div></>}
  </div>;
}
