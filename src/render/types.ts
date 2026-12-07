import type { Expression, GestureId, PoseId } from '../brain/intent';
import type { Look } from '../core/view';

export type Skin = 'legacy' | 'rig';

/**
 * Ét interface, to implementeringer (plan §3.3). UI'et kender kun dette.
 * setLook() er den tilstandsstyrede standard; setPose() overstyrer midlertidigt (handlinger).
 */
export interface Renderer {
  readonly skin: Skin;
  mount(host: HTMLElement): void;
  setLook(look: Look | 'angry'): void;
  setPose(pose: PoseId | null): void;
  setExpression(e: Partial<Expression>): void;
  playGesture(g: GestureId): Promise<void>;
  /** Pegerposition i figurens koordinater (-1…1), eller null = slip. */
  lookAt(x: number | null, y?: number): void;
  setFacing(dir: 1 | -1): void;
  setReducedMotion(on: boolean): void;
  setScale(s: number): void;
  destroy(): void;
}

export interface RendererOptions { assetBase: string; reducedMotion?: boolean }
