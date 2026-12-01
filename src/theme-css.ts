import fs from 'fs';
import path from 'path';

const IMPORT_RULE =
  /@import\s+(?:url\(\s*)?(?:"([^"]+)"|'([^']+)'|([^\s"');]+))\s*\)?\s*;/g;

function isRemote(href: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//');
}

// Reads a CSS file and inlines its local `@import` rules (recursively).
// The theme is injected into the page as a string, so relative imports
// such as `@import './paper.css'` would otherwise resolve against the
// page URL and not against the theme file.
export function loadThemeCss(
  file: string,
  visited: Set<string> = new Set(),
): string {
  const absolute = path.resolve(file);
  if (visited.has(absolute)) {
    return '';
  }
  visited.add(absolute);

  const css = fs.readFileSync(absolute, 'utf8');
  return css.replace(IMPORT_RULE, (rule, double, single, bare) => {
    const href = double ?? single ?? bare;
    if (isRemote(href)) {
      return rule;
    }
    return loadThemeCss(path.resolve(path.dirname(absolute), href), visited);
  });
}
