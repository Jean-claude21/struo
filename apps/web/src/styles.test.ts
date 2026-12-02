// Spec 091: two features once gave the same class name two meanings (`.site-card`, `.check-row`,
// `.site-group`): the second rule silently restyled the first screen. This guard lists the classes
// that open a rule more than once at the top level of styles.css; a new one fails until it is either
// renamed or added here on purpose (when the second rule only completes the first).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const KNOWN = new Set<string>(JSON.parse(readFileSync(new URL('./styles.known-repeats.json', import.meta.url), 'utf8')) as string[]);

function repeatedClasses(css: string): string[] {
  const seen = new Map<string, number>();
  let depth = 0;
  for (const line of css.replace(/\/\*[\s\S]*?\*\//gu, '').split('\n')) {
    const trimmed = line.trim();
    if (depth === 0) {
      const match = /^\.([a-z][a-z0-9-]*)\s*\{/u.exec(trimmed);
      if (match) seen.set(match[1]!, (seen.get(match[1]!) ?? 0) + 1);
    }
    depth += (line.match(/\{/gu) ?? []).length - (line.match(/\}/gu) ?? []).length;
  }
  return [...seen].filter(([, count]) => count > 1).map(([name]) => name).sort();
}

describe('styles.css', () => {
  it('gives no new class two separate definitions', () => {
    const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');
    const added = repeatedClasses(css).filter((name) => !KNOWN.has(name));
    expect(added, 'a class defined twice: rename the new one, or list it in styles.known-repeats.json').toEqual([]);
  });
});
