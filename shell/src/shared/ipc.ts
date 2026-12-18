// Commands flow renderer → main; events flow main → renderer. Both sides import this.
import type { BrowserState, Env, Group, Icon } from './model';
import type { UiAction } from './keys';

export interface Rect { x: number; y: number; w: number; h: number; }

export type Command =
  | { type: 'selectWs'; i: number }
  | { type: 'cycleWs'; d: 1 | -1 }
  | { type: 'addWs' }
  | { type: 'addDisposable' }
  | { type: 'renameWs'; i: number; name: string }
  | { type: 'closeWs'; i?: number }
  | { type: 'setWsColor'; hex: string }
  | { type: 'setWsIcon'; icon: Icon | null }
  | { type: 'updateEnv'; patch: Partial<Env>; ws?: number }
  | { type: 'toggleExt'; name: string }
  /** Put the current workspace on another workspace's storage (cookies, logins, extensions, environment), by its id. */
  | { type: 'shareStorage'; with: string }
  /** Take the current workspace off shared storage, back to storage nobody else uses. */
  | { type: 'ownStorage' }
  /** Run an extension's toolbar action in the current workspace: its popup, or a click sent to it. */
  | { type: 'extAction'; id: string }
  | { type: 'applyCfg'; text: string }
  | { type: 'newWsFromCfg'; text: string }
  | { type: 'selectTab'; ws?: number; j: number }
  | { type: 'cycleTab'; d: 1 | -1 }
  | { type: 'newTab'; url?: string; private?: boolean; ws?: number }
  /** Open a link in a new tab next to the current one, without leaving it (or in another workspace). */
  | { type: 'openLink'; url: string; private?: boolean; ws?: number }
  | { type: 'jumpTo'; p: number }
  | { type: 'copyLink'; url: string }
  | { type: 'closeTab'; j?: number; ws?: number }
  /** Close several tabs by id (indices shift as they go), e.g. the accepted close suggestions. */
  | { type: 'closeTabs'; ids: string[]; ws?: number }
  /** Reorder the current workspace's strip by importance (triage.ts); pins keep their order. */
  | { type: 'sortTabs' }
  /** Save the current page's readable text as a Markdown file the user places. */
  | { type: 'savePage' }
  | { type: 'reopen' }
  | { type: 'togglePin'; j?: number }
  | { type: 'setTabIcon'; j?: number; icon: Icon | null }
  | { type: 'newGroup'; j?: number }
  | { type: 'renameGroup'; gid: string; name: string }
  | { type: 'setTabGroup'; j: number; gid: string | null }
  | { type: 'updateGroup'; gid: string; patch: Partial<Group> }
  | { type: 'ungroup'; gid: string }
  | { type: 'closeGroup'; gid: string }
  | { type: 'toggleActiveGroup' }
  | { type: 'navigate'; raw: string }
  | { type: 'back' }
  | { type: 'forward' }
  | { type: 'reload' }
  | { type: 'zoom'; d: 1 | -1 | 0 }
  | { type: 'toggleProtection' }
  | { type: 'clearSiteData' }
  | { type: 'hints' }
  /** Search the current page: a new search (`fresh`), or a step to the next / previous match. Empty text ends it. */
  | { type: 'find'; text: string; forward: boolean; fresh: boolean }
  /** Leave find: the highlights go, the selection stays, focus returns to the page. */
  | { type: 'findStop' }
  /** The system print dialog for the current page (it also saves as PDF). */
  | { type: 'print' }
  /** `forget` only takes a finished download off the list; `discard` also deletes a file kept back as dangerous. */
  | { type: 'download'; id: string; act: 'cancel' | 'open' | 'show' | 'keep' | 'discard' | 'forget' }
  | { type: 'clearDownloads' }
  | { type: 'layout'; rect: Rect }
  | { type: 'overlay'; on: boolean }
  | { type: 'focusPage' }
  | { type: 'uiScale'; v: number }
  | { type: 'key'; key: string; ctrl: boolean; meta: boolean; alt: boolean; code: string; inInput: boolean }
  | { type: 'toast'; text: string }
  | { type: 'openExtensionsDir' }
  | { type: 'openVpnDir' }
  | { type: 'checkUpdates' }
  /** Quit and relaunch on the downloaded version; ignored unless one is ready. */
  | { type: 'installUpdate' }
  /** A still of the live page, so the shell can show it under something that must float over the page. */
  | { type: 'pageShot' };

export interface HudState { leader: boolean; toast: string; hover: string; hinting: boolean; }

export type Event =
  | { type: 'state'; state: BrowserState }
  | { type: 'ui'; action: UiAction }
  | { type: 'cfg'; ok: boolean; text: string }
  | { type: 'shot'; jpeg: Uint8Array | null }
  /** Matches of the running find in the current tab; `active` is 1-based, 0 when there is none. */
  | { type: 'find'; matches: number; active: number }
  | { type: 'hud'; hud: HudState };

export const CH = { command: 'weft:command', event: 'weft:event', state: 'weft:state', hud: 'weft:hud' } as const;

export interface WeftApi {
  getState(): Promise<BrowserState>;
  send(cmd: Command): void;
  on(cb: (e: Event) => void): () => void;
}
