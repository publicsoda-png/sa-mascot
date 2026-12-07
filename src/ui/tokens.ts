/** Design-tokens. Kun to farver på skærmen (BRAND-LOCK §3). Afdæmpet = opacitet på hvid. */
export const COLOR = { ink: '#000000', paper: '#FFFFFF' } as const;
export const DUR = { fast: 120, base: 240, slow: 600 } as const;
export const EASE = { out: 'cubic-bezier(.2,.8,.2,1)', inOut: 'cubic-bezier(.6,0,.4,1)' } as const;
/** Opaciteter til afdæmpede tilstande. */
export const DIM = { soft: 0.6, faint: 0.35, ghost: 0.14 } as const;
