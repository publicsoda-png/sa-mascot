import {
  CONTRACT_VERSION, HOST_EVENT_TYPES, MASCOT_EVENTS, NS, isBridgeMessage, type BridgeMessage, type HostConfig, type HostEvent,
} from './contract';

/**
 * postMessage-bro. Bruges (1) inde i embed.html (iframe / react-native-webview) og (2) af værten udenfor.
 * Ukendte typer ignoreres stille. Versionsfelt v i alle beskeder.
 */
export function msg<T extends string, P>(type: T, payload: P, id?: string): BridgeMessage<T, P> {
  return { v: CONTRACT_VERSION, ns: NS, type, payload, ...(id ? { id } : {}) };
}

interface MascotLike extends HTMLElement {
  configure(cfg: Partial<HostConfig>): void;
  host(ev: HostEvent): void;
}

/** Indersiden: kobl et <sa-mascot>-element til forælder-vinduet (eller ReactNativeWebView). */
export function attachInnerBridge(el: MascotLike, opts: { targetOrigin?: string; win?: Window } = {}) {
  const win = opts.win || window;
  const rn = (win as any).ReactNativeWebView as { postMessage(s: string): void } | undefined;
  const origin = opts.targetOrigin || '*';
  const send = (m: BridgeMessage) => {
    if (rn) rn.postMessage(JSON.stringify(m));
    else if (win.parent && win.parent !== win) win.parent.postMessage(m, origin);
  };
  for (const name of MASCOT_EVENTS) el.addEventListener(name, (e: Event) => send(msg(name, (e as CustomEvent).detail)));
  const onMsg = (e: MessageEvent) => {
    let d: unknown = e.data;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return; } }
    if (!isBridgeMessage(d)) return;
    if (opts.targetOrigin && opts.targetOrigin !== '*' && e.origin !== opts.targetOrigin) return;
    // 1.1: hvidliste over oprindelser fra configure.trustedOrigins (gælder fra og med beskeden efter den der satte den).
    const allow: string[] = (el as any).trustedOrigins || [];
    if (allow.length && e.origin && !allow.includes(e.origin)) return;
    if (d.type === 'configure') el.configure((d.payload || {}) as Partial<HostConfig>);
    else if ((HOST_EVENT_TYPES as readonly string[]).includes(d.type)) el.host({ type: d.type, payload: d.payload } as HostEvent);
  };
  win.addEventListener('message', onMsg);
  // react-native-webview leverer på document på Android
  document.addEventListener('message' as any, onMsg as any);
  return () => { win.removeEventListener('message', onMsg); document.removeEventListener('message' as any, onMsg as any); };
}

/** Ydersiden: styr en MASCOT i en iframe med samme kontrakt som elementet. */
export class MascotFrame extends EventTarget {
  private onMsg = (e: MessageEvent) => {
    if (e.source !== this.frame.contentWindow) return;
    const d = e.data;
    if (!isBridgeMessage(d)) return;
    this.dispatchEvent(new CustomEvent(d.type, { detail: d.payload }));
  };
  constructor(public frame: HTMLIFrameElement, private origin = '*') {
    super();
    window.addEventListener('message', this.onMsg);
  }
  configure(cfg: Partial<HostConfig>) { this.post(msg('configure', cfg)); }
  host(ev: HostEvent) { this.post(msg(ev.type, ev.payload)); }
  private post(m: BridgeMessage) { this.frame.contentWindow?.postMessage(m, this.origin); }
  destroy() { window.removeEventListener('message', this.onMsg); }
}
