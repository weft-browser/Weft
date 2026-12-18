import type { JSX } from 'react';
import { useEffect, useRef } from 'react';
import type { Command } from '../../shared/ipc';
import { downloadStatus, storageKey, type BrowserState, type Download } from '../../shared/model';
import { send } from '../api';
import { G, Glyph } from '../icons';

type Act = Extract<Command, { type: 'download' }>['act'];

function actions(d: Download): Array<{ act: Act; label: string }> {
  if (d.phase === 'progress') return [{ act: 'cancel', label: 'Cancel' }];
  if (d.phase === 'dangerous') return [{ act: 'keep', label: 'Keep' }, { act: 'discard', label: 'Discard' }];
  if (d.phase === 'done') return [{ act: 'show', label: 'Show in Finder' }, { act: 'open', label: 'Open' }, { act: 'forget', label: 'Remove from list' }];
  return [{ act: 'forget', label: 'Remove from list' }];
}

/** This run's downloads, newest first. Each row is one stop for ↑ ↓; its buttons follow with Tab. */
export function DownloadsPanel({ state, onClose }: { state: BrowserState; onClose: () => void }): JSX.Element {
  const list = useRef<HTMLUListElement>(null);
  const rows = state.downloads.slice().reverse();
  const names = (key: string): string => state.workspaces.filter((w) => storageKey(w) === key).map((w) => w.name).join(', ');
  useEffect(() => { (list.current?.querySelector<HTMLElement>('li') ?? list.current?.parentElement?.querySelector<HTMLElement>('button'))?.focus(); }, []);
  const onKey = (e: React.KeyboardEvent): void => {
    const items = Array.from(list.current?.querySelectorAll<HTMLElement>('li') ?? []);
    const at = items.findIndex((el) => el.contains(document.activeElement));
    const go = (i: number): void => { const el = items[Math.max(0, Math.min(items.length - 1, i))]; if (el) { e.preventDefault(); el.focus(); el.scrollIntoView({ block: 'nearest' }); } };
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
    else if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) go(at + 1);
    else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) go(at - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(items.length - 1);
    else if (e.key === 'PageDown') go(at + 5);
    else if (e.key === 'PageUp') go(at - 5);
    else if (e.key === 'Enter' && document.activeElement?.tagName === 'LI' && at >= 0) { const d = rows[at]; if (d) { e.preventDefault(); send({ type: 'download', id: d.id, act: actions(d)[0]!.act }); } }
  };
  return (
    <div role="dialog" aria-label="Downloads" className="panel downloads" onKeyDown={onKey}>
      <div className="row">
        <span className="label">Downloads</span>
        <div className="row" style={{ gap: 4 }}>
          {rows.some((d) => d.phase !== 'progress' && d.phase !== 'dangerous') && <button type="button" className="btn sm ghost" onClick={() => send({ type: 'clearDownloads' })}>Clear list</button>}
          <button type="button" className="icon-btn" style={{ width: 28, height: 28 }} onClick={onClose} aria-label="Close downloads"><Glyph d={G.close} size={12} stroke={2.4} /></button>
        </div>
      </div>
      {rows.length === 0 && <span className="hint">Nothing downloaded since Weft started. Files are saved to your Downloads folder.</span>}
      <ul ref={list} className="dl-list">
        {rows.map((d) => (
          <li key={d.id} tabIndex={0} className="dl" aria-label={d.name + ', ' + downloadStatus(d)}>
            <div className="dl-text">
              <span className="ellip" style={{ fontWeight: 600 }} title={d.path || d.url}>{d.name}</span>
              <span className={'hint' + (d.phase === 'failed' || d.phase === 'dangerous' ? ' warn' : '')}>{downloadStatus(d)}{d.tab ? ' · private tab' : names(d.storage) ? ' · ' + names(d.storage) : ''}</span>
              {d.phase === 'progress' && d.total > 0 && <progress value={d.received} max={d.total} aria-label={'Progress of ' + d.name} />}
            </div>
            <div className="dl-acts">
              {actions(d).map((a) => <button key={a.act} type="button" className="btn sm" onClick={() => send({ type: 'download', id: d.id, act: a.act })}>{a.label}</button>)}
            </div>
          </li>
        ))}
      </ul>
      <span style={{ color: 'var(--faint)', fontSize: 12 }}>The list is kept until Weft quits; the files stay where they were saved.</span>
    </div>
  );
}
