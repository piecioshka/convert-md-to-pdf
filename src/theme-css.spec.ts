import fs from 'fs';
import os from 'os';
import path from 'path';

import { loadThemeCss } from './theme-css';

describe('loadThemeCss', () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'convert-md-to-pdf-css-'));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('inlines local imports relative to the CSS file', () => {
    fs.mkdirSync(path.join(dir, 'base'));
    fs.writeFileSync(path.join(dir, 'base', 'a.css'), 'a {}');
    fs.writeFileSync(
      path.join(dir, 'theme.css'),
      '@import \'./base/a.css\';\n@import url("base/a.css");\nb {}',
    );
    expect(loadThemeCss(path.join(dir, 'theme.css'))).toEqual('a {}\n\nb {}');
  });

  it('keeps remote imports and survives import cycles', () => {
    fs.writeFileSync(
      path.join(dir, 'a.css'),
      "@import url('https://example.com/x.css');\n@import './b.css';\na {}",
    );
    fs.writeFileSync(path.join(dir, 'b.css'), "@import './a.css';\nb {}");
    expect(loadThemeCss(path.join(dir, 'a.css'))).toEqual(
      "@import url('https://example.com/x.css');\n\nb {}\na {}",
    );
  });

  it('throws when the file does not exist', () => {
    expect(() => loadThemeCss(path.join(dir, 'missing.css'))).toThrow(/ENOENT/);
  });
});
