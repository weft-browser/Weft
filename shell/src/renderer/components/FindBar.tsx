import { forwardRef } from 'react';
import { send } from '../api';
import { G, Glyph } from '../icons';

interface Props {
  text: string;
  result: { matches: number; active: number } | null;
  onText: (v: string) => void;
  onClose: () => void;
}

/** Find in page. The page does the searching and the highlighting; this is the field and the count. */
export const FindBar = forwardRef<HTMLInputElement, Props>(function FindBar({ text, result, onText, onClose }, ref) {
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
});
