import { RigRenderer } from './rig';
import { SpriteRenderer } from './sprite';
import type { Renderer, RendererOptions, Skin } from './types';

export type { Renderer, Skin } from './types';
export function createRenderer(skin: Skin, opts: RendererOptions): Renderer {
  return skin === 'rig' ? new RigRenderer(opts) : new SpriteRenderer(opts);
}
