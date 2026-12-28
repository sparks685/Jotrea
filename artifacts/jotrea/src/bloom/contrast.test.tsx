import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Welcome } from './Welcome';
import { readFileSync } from 'node:fs';
const styles = readFileSync('src/bloom/bloom.css', 'utf8');

// Measure the rendered foreground/background pair rather than just checking that
// the button's text exists: the original dark mode regression passed a text query.
function luminance(rgb: string) {
  const components = rgb.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
  if (!components) throw new Error(`Expected an opaque RGB color, got ${rgb}`);
  return components.slice(1).reduce((sum, channel, i) => {
    const c = Number(channel) / 255;
    const linear = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    return sum + linear * [0.2126, 0.7152, 0.0722][i];
  }, 0);
}

it.each(['Set up Bloom', 'Set up my pillbox'])('keeps %s legible in dark mode', label => {
  localStorage.setItem('jotrea_joti_intro', label === 'Set up Bloom' ? 'seen' : 'new');
  render(<div className="dark"><style>{styles}</style><Welcome shirt={0} start={() => {}} hide={() => {}} /></div>);
  const button = screen.getByRole('button', { name: label });
  const { color, backgroundColor } = getComputedStyle(button);
  const a = luminance(color), b = luminance(backgroundColor);
  expect((Math.max(a,b) + .05) / (Math.min(a,b) + .05)).toBeGreaterThanOrEqual(4.5);
});
