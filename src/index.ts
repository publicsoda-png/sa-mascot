/** sa-mascot — offentlig indgang. Importér for at registrere <sa-mascot>. */
import { define } from './ui/element';
export { SaMascotElement, define, VERSION } from './ui/element';
export * from './host/contract';
export { attachInnerBridge, MascotFrame, msg } from './host/bridge';
export { LocalStorageAdapter, MemoryStorage, mergeStates } from './host/storage';
export type { MascotIntent } from './brain/intent';
define();
