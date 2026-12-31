import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/** The sea hides anything drawn before it, so water bursts must be drawn after it. */
describe('water bursts', () => {
  const src = readFileSync('src/gfx/fx.ts', 'utf8'), over = /const OVER = new Set\(\[(.*?)\]\)/.exec(src)![1];
  it('are all drawn over the sea', () => { for (const k of ['splash', 'spray', 'veil']) { expect(src).toContain(`this.burst('${k}'`); expect(over).toContain(`'${k}'`); } });
  it('keep the depth of the hull in front of them', () => expect(src).toContain('setRenderingAutoClearDepthStencil(1, false)'));
});
