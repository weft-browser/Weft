import { describe, expect, it } from 'vitest';
import { DOWNLOADS_LIMIT, bytes, downloadStatus, mkEnv, newTab, newWorkspace, storageKey, type Download, type Workspace } from '../src/shared/model';
import { CLOSED_LIMIT, cycledTab, freedStorage, upsertDownload, groupWith, insertTab, linkTab, remember, removeGroup, removeTab, removeWorkspace, reopenLast, shareStorage, sharers, ownStorage, syncEnv, togglePin } from '../src/shared/ops';

function ws(n: number, disposable = false): Workspace {
  const w = newWorkspace('W', '#6aa9ff', mkEnv({ disposable }, []));
  for (let i = 0; i < n; i++) w.tabs.push(newTab('https://' + i + '.example', 'T' + i));
  return w;
}

describe('placing tabs', () => {
  it('opens a link beside the opener and keeps the opener current', () => {
    const w = ws(3); w.active = 1;
    const t = linkTab(w, 'https://x.example', false, true);
    expect(insertTab(w, t, { beside: true, activate: false })).toBe(2);
    expect(w.tabs.map((x) => x.title)).toEqual(['T0', 'T1', 'x.example', 'T2']);
    expect(w.active).toBe(1);
  });
  it('activates when asked, appends when there is no opener', () => {
    const w = ws(2); w.active = 0;
    insertTab(w, newTab('https://a.example'), { beside: false, activate: true });
    expect(w.active).toBe(2);
    expect(w.tabs).toHaveLength(3);
  });
  it('inherits the opener group unless the new tab is private', () => {
    const w = ws(1); w.tabs[0]!.group = 'g1';
    expect(linkTab(w, 'https://a.example', false, true).group).toBe('g1');
    expect(linkTab(w, 'https://a.example', true, true).group).toBeNull();
    expect(linkTab(w, 'https://a.example', false, false).group).toBeNull();
  });
});

describe('removing tabs', () => {
  it('keeps the active tab active when another one closes', () => {
    const w = ws(3); w.active = 2;
    expect(removeTab(w, 0)!.title).toBe('T0');
    expect(w.active).toBe(1);
    expect(w.tabs[w.active]!.title).toBe('T2');
  });
  it('clamps when the last tab closes, and reports a bad index', () => {
    const w = ws(2); w.active = 1;
    removeTab(w, 1);
    expect(w.active).toBe(0);
    removeTab(w, 0);
    expect(w.active).toBe(0);
    expect(w.tabs).toHaveLength(0);
    expect(removeTab(w, 5)).toBeNull();
  });
  it('removes a whole group and keeps a surviving active tab', () => {
    const w = ws(4); w.active = 3;
    w.tabs[1]!.group = 'g'; w.tabs[2]!.group = 'g'; w.groups.push({ id: 'g', name: 'G', color: '#fff', collapsed: false });
    const gone = removeGroup(w, 'g');
    expect(gone.map((t) => t.title)).toEqual(['T1', 'T2']);
    expect(w.tabs[w.active]!.title).toBe('T3');
    expect(w.groups).toEqual([]);
  });
  it('closes workspaces but never the last one', () => {
    const list = [ws(1), ws(1), ws(1)];
    expect(removeWorkspace(list, 0, 2)).toBe(1);
    expect(list).toHaveLength(2);
    expect(removeWorkspace(list, 1, 1)).toBe(0);
    expect(removeWorkspace(list, 0, 0)).toBeNull();
  });
});

describe('remembering and reopening', () => {
  it('forgets private tabs, blanks and everything in a disposable workspace', () => {
    const w = ws(1);
    const tabs = [newTab('https://a.example', 'A'), newTab('https://p.example', '', { private: true }), newTab('', '')];
    const closed = remember([], w, tabs);
    expect(closed.map((c) => c.tab.title)).toEqual(['A']);
    expect(closed[0]!.tab.group).toBeNull();
    expect(remember([], ws(1, true), tabs)).toEqual([]);
  });
  it('keeps only the most recent ones', () => {
    const w = ws(1);
    const many = Array.from({ length: CLOSED_LIMIT + 5 }, (_, i) => newTab('https://' + i + '.example', String(i)));
    const closed = remember([], w, many);
    expect(closed).toHaveLength(CLOSED_LIMIT);
    expect(closed[closed.length - 1]!.tab.title).toBe(String(CLOSED_LIMIT + 4));
  });
  it('reopens into the workspace it came from, or the current one when that is gone', () => {
    const a = ws(1), b = ws(1);
    const closed = remember([], b, [newTab('https://z.example', 'Z', { pinned: true })]);
    const r = reopenLast(closed, [a, b], 0)!;
    expect(r.wi).toBe(1);
    expect(r.tab).toMatchObject({ title: 'Z', pinned: true });
    expect(r.closed).toEqual([]);
    expect(reopenLast(closed, [a], 0)!.wi).toBe(0);
    expect(reopenLast([], [a], 0)).toBeNull();
  });
});

describe('cycling, pinning, grouping', () => {
  it('cycles in strip order with pins first and wraps', () => {
    const w = ws(3); w.tabs[2]!.pinned = true; w.active = 2;
    expect(cycledTab(w, 1)).toBe(0);
    expect(cycledTab(w, -1)).toBe(1);
    expect(cycledTab(ws(0), 1)).toBe(0);
  });
  it('pinning leaves the group', () => {
    const w = ws(1); w.tabs[0]!.group = 'g';
    expect(togglePin(w, 0)).toMatchObject({ pinned: true, group: null });
    expect(togglePin(w, 7)).toBeNull();
  });
  it('grouping unpins and numbers groups', () => {
    const w = ws(2); w.tabs[0]!.pinned = true;
    const g = groupWith(w, 0, 'g1')!;
    expect(g.name).toBe('Group 1');
    expect(w.tabs[0]).toMatchObject({ pinned: false, group: 'g1' });
    expect(groupWith(w, 1, 'g2')!.name).toBe('Group 2');
    expect(groupWith(w, 9, 'g3')).toBeNull();
  });
});

describe('shared storage', () => {
  const three = (): Workspace[] => [ws(1), ws(1), ws(1)];
  it('keeps every workspace on its own storage until asked', () => {
    const all = three();
    expect(new Set(all.map(storageKey)).size).toBe(3);
    expect(sharers(all, all[0]!)).toEqual([]);
  });
  it('joins a group through any member and takes its environment, without touching the tabs', () => {
    const [a, b, c] = three() as [Workspace, Workspace, Workspace];
    a.env = mkEnv({ network: 'tor', locale: 'it-IT' }, ['X']); a.env.ext.X = true;
    expect(shareStorage(b, a)).toBeNull();
    expect(shareStorage(c, b)).toBeNull();
    expect([a, b, c].map(storageKey)).toEqual([a.id, a.id, a.id]);
    expect(a.storage).toBeNull();
    expect(c.env).toEqual(a.env);
    expect(c.env.ext).not.toBe(a.env.ext);
    expect(c.tabs).toHaveLength(1);
    expect(sharers([a, b, c], b)).toEqual([a, c]);
  });
  it('refuses a disposable workspace on either side, and itself', () => {
    const a = ws(1), d = ws(1, true);
    expect(shareStorage(a, d)).toMatch(/disposable/);
    expect(shareStorage(d, a)).toMatch(/disposable/);
    expect(shareStorage(a, a)).not.toBeNull();
    expect(a.storage).toBeNull();
  });
  it('a change to one environment reaches the whole group and nobody else', () => {
    const all = three(); const [a, b, c] = all as [Workspace, Workspace, Workspace];
    shareStorage(b, a);
    b.env = { ...b.env, network: 'proxy', proxy: 'socks5://10.0.0.2:1080' };
    syncEnv(all, b);
    expect(a.env).toEqual(b.env);
    expect(c.env.network).toBe('direct');
  });
  it('leaving lands on storage nobody else uses: the old one when free, a new one otherwise', () => {
    const all = three(); const [a, b, c] = all as [Workspace, Workspace, Workspace];
    shareStorage(b, a); shareStorage(c, a);
    ownStorage(all, b);
    expect(storageKey(b)).toBe(b.id);
    ownStorage(all, a);                       // the group was born in a, and c is still on it
    expect(storageKey(a)).not.toBe(a.id);
    expect(storageKey(c)).toBe(a.id);
    expect(sharers(all, a)).toEqual([]);
    expect(sharers(all, c)).toEqual([]);
  });
  it('a disposable workspace is alone whatever its key says', () => {
    const a = ws(1), d = ws(1, true);
    d.storage = a.id;
    expect(storageKey(d)).toBe(d.id);
  });
});

describe('storage freed by closing a workspace', () => {
  const three = (): [Workspace, Workspace, Workspace] => [ws(1), ws(1), ws(1)];
  const close = (all: Workspace[], w: Workspace): string[] => { all.splice(all.indexOf(w), 1); return freedStorage(all, w); };
  it('is its own when nobody shares it, and nothing while somebody does', () => {
    const [a, b, c] = three(); const all = [a, b, c];
    shareStorage(b, a);
    expect(close(all, c)).toEqual([c.id]);
    expect(close(all, a)).toEqual([]);
    expect(close(all, b).sort()).toEqual([a.id, b.id].sort());   // the group's storage, and the one b left behind
  });
  it('includes the storage a workspace left behind when it joined another', () => {
    const [a, b] = three(); const all = [a, b];
    shareStorage(b, a);
    expect(close(all, b)).toEqual([b.id]);
    expect(storageKey(a)).toBe(a.id);
  });
  it('covers storage handed out on leaving a group, and never names storage still in use', () => {
    const [a, b, c] = three(); const all = [a, b, c];
    shareStorage(b, a); shareStorage(c, a);
    ownStorage(all, a);                       // a moves to new storage; b and c stay on the one named after a
    const given = storageKey(a);
    expect(close(all, a)).toEqual([given]);
    expect(close(all, b)).toEqual([b.id]);
    expect(close(all, c).sort()).toEqual([a.id, c.id].sort());
  });
  it('is the in-memory one for a disposable workspace', () => {
    const d = ws(1, true); d.storage = 'ws-other';
    expect(freedStorage([ws(1)], d)).toEqual([d.id]);
  });
});

describe('downloads', () => {
  const dl = (id: string, phase: Download['phase'] = 'progress', extra: Partial<Download> = {}): Download => ({ id, storage: 's', tab: '', name: id + '.zip', url: 'https://a.example/' + id, path: '', received: 0, total: 0, phase, ...extra });
  it('adds a new one and replaces a known one in place', () => {
    let list = upsertDownload([], dl('a'));
    list = upsertDownload(list, dl('b'));
    list = upsertDownload(list, dl('a', 'done', { received: 9 }));
    expect(list.map((d) => d.id + ':' + d.phase)).toEqual(['a:done', 'b:progress']);
  });
  it('drops the oldest finished ones past the limit, never one still running', () => {
    let list: Download[] = [dl('running'), dl('held', 'dangerous')];
    for (let i = 0; i < DOWNLOADS_LIMIT + 10; i++) list = upsertDownload(list, dl('f' + i, 'done'));
    expect(list).toHaveLength(DOWNLOADS_LIMIT);
    expect(list.slice(0, 2).map((d) => d.id)).toEqual(['running', 'held']);
    expect(list[list.length - 1]!.id).toBe('f' + (DOWNLOADS_LIMIT + 9));
    expect(list.some((d) => d.id === 'f0')).toBe(false);
  });
  it('describes sizes and progress, with or without a known total', () => {
    expect([0, 512, 1536, 10 * 1024, 5 * 1024 * 1024, 3.25 * 1024 ** 3].map(bytes)).toEqual(['0 B', '512 B', '1.5 KB', '10 KB', '5.0 MB', '3.3 GB']);
    expect(downloadStatus(dl('a', 'progress', { received: 1024, total: 4096 }))).toBe('1.0 KB of 4.0 KB · 25%');
    expect(downloadStatus(dl('a', 'progress', { received: 1024 }))).toBe('1.0 KB');
    expect(downloadStatus(dl('a', 'progress', { received: 9000, total: 4096 }))).toMatch(/100%$/);
    expect(downloadStatus(dl('a', 'dangerous'))).toMatch(/harm/);
  });
});
