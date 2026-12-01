import fs from 'fs';
import os from 'os';
import path from 'path';

import { copyLocalImages } from './image-helper';

let markdownDir: string;
let basedir: string;
let root: string;

function touch(relative: string): void {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, relative);
}

describe('copyLocalImages', () => {
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'convert-md-to-pdf-img-'));
    markdownDir = path.join(root, 'docs');
    basedir = path.join(root, 'served');
    fs.mkdirSync(markdownDir);
    fs.mkdirSync(basedir);
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('copies Markdown and HTML images to the path the browser requests', () => {
    touch('docs/img/a.png');
    touch('docs/b.jpg');
    touch('shared/c.svg');
    const copied = copyLocalImages(
      [
        '![a](img/a.png)',
        '<img src="b.jpg" alt="">',
        '![c](../shared/c.svg "title")',
      ].join('\n\n'),
      markdownDir,
      basedir,
    );
    expect(copied.sort()).toEqual(
      [path.join('img', 'a.png'), 'b.jpg', path.join('shared', 'c.svg')].sort(),
    );
    expect(
      fs.readFileSync(path.join(basedir, 'shared', 'c.svg'), 'utf8'),
    ).toEqual('shared/c.svg');
  });

  it('decodes URL-encoded names', () => {
    touch('docs/my pic.png');
    expect(copyLocalImages('![](my%20pic.png)', markdownDir, basedir)).toEqual([
      'my pic.png',
    ]);
  });

  it('skips remote, data and missing images', () => {
    const copied = copyLocalImages(
      [
        '![](https://example.com/a.png)',
        '![](//example.com/b.png)',
        '![](data:image/png;base64,AAAA)',
        '![](missing.png)',
      ].join('\n\n'),
      markdownDir,
      basedir,
    );
    expect(copied).toEqual([]);
  });

  it('never copies files that are not images', () => {
    touch('docs/.env');
    touch('docs/notes.md');
    const copied = copyLocalImages(
      '![](.env)\n\n<img src="notes.md">',
      markdownDir,
      basedir,
    );
    expect(copied).toEqual([]);
    expect(fs.readdirSync(basedir)).toEqual([]);
  });

  it('ignores image syntax inside code blocks', () => {
    touch('docs/a.png');
    const copied = copyLocalImages(
      '```md\n![](a.png)\n```\n\n`<img src="a.png">`',
      markdownDir,
      basedir,
    );
    expect(copied).toEqual([]);
  });

  it('never writes outside the served directory', () => {
    touch('docs/a.png');
    const copied = copyLocalImages(
      '![](..%2F..%2Fa.png)',
      markdownDir,
      basedir,
    );
    expect(copied).toEqual([]);
    expect(fs.existsSync(path.join(root, 'a.png'))).toBe(false);
  });
});
