import type { JSX } from 'react';
import { useEffect, useRef } from 'react';
import { send } from '../api';
import { G, Glyph } from '../icons';

interface Props {
  text: string;
  result: { matches: number; active: number } | null;
  /** Changes each time find is asked for: the field takes focus again, text selected. */
  focusTick: number;
  onText: (v: string) => void;
  onClose: () => void;
}

/** Find in page. The page does the searching and the highlighting; this is the field and the count. */
export function FindBar({ text, result, focusTick, onText, onClose }: Props): JSX.Element {
  const ref = useRef<HTMLInputElement>(null);
  // On mount and on every new request: a timer set by the caller can fire before this has rendered.
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, [focusTick]);
  const step = (forward: boolean): void => { if (text) send({ type: 'find', text, forward, fresh: false }); };
  const count = !text ? '' : !result ? '' : result.matches === 0 ? 'No matches' : result.active + ' of ' + result.matches;
  return (
    <div role="search" aria-label="Find in page" className="panel find">
      <label htmlFor="findtext" className="sr">Find in page</label>
      <input id="findtext" ref={ref} type="text" className="field" autoComplete="off" spellCheck={false} placeholder="Find in page" value={text}
        onChange={(e) => { onText(e.target.value); send({ type: 'find', text: e.target.value, forward: true, fresh: true }); }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); step(!e.shiftKey); }
          else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
        }} />
      <span role="status" aria-live="polite" className={'find-count' + (text && result?.matches === 0 ? ' none' : '')}>{count}</span>
      <button type="button" className="icon-btn" onClick={() => step(false)} disabled={!text} aria-label="Previous match" title="Previous match (⇧Enter, ⇧⌘G)"><Glyph d="M6 15l6-6 6 6" size={14} /></button>
      <button type="button" className="icon-btn" onClick={() => step(true)} disabled={!text} aria-label="Next match" title="Next match (Enter, ⌘G)"><Glyph d={G.chevron} size={14} /></button>
      <button type="button" className="icon-btn" onClick={onClose} aria-label="Close find" title="Close (Esc)"><Glyph d={G.close} size={12} stroke={2.4} /></button>
    </div>
  );
}
