import fs from 'fs';
import os from 'os';
import path from 'path';

import { CliError, parseCliOptions } from './cli-options';

const themesDir = path.join(__dirname, '..', 'themes');

describe('parseCliOptions', () => {
  let dir: string;
  let source: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'convert-md-to-pdf-cli-'));
    source = path.join(dir, 'doc.md');
    fs.writeFileSync(source, '# Doc');
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('builds next to the source with the default theme', () => {
    const command = parseCliOptions([source]);
    expect(command).toMatchObject({
      kind: 'build',
      source,
      theme: path.join(themesDir, 'paper.css'),
      mode: 'portrait',
    });
    if (command.kind === 'build') {
      expect(path.dirname(command.target)).toEqual(dir);
      expect(command.target).toMatch(/doc-\d{4}-\d\d-\d\d-.*\.pdf$/);
    }
  });

  ['-d', '--destination', '--directory'].forEach((flag) => {
    it(`sets the output directory with ${flag}`, () => {
      const command = parseCliOptions([source, flag, 'out', '-o', 'a.pdf']);
      expect(command).toMatchObject({
        target: path.join(path.resolve('out'), 'a.pdf'),
      });
    });
  });

  it('accepts a built-in theme and the landscape mode', () => {
    expect(
      parseCliOptions([source, '-t', 'nord', '-m', 'landscape']),
    ).toMatchObject({
      theme: path.join(themesDir, 'nord.css'),
      mode: 'landscape',
    });
  });

  it('rejects an unknown theme with the list of themes', () => {
    expect(() => parseCliOptions([source, '-t', 'nonexistent'])).toThrow(
      /Unknown theme "nonexistent"\. Available themes: .*paper/,
    );
  });

  it('rejects a missing custom theme file', () => {
    expect(() =>
      parseCliOptions([source, '-p', path.join(dir, 'missing.css')]),
    ).toThrow(CliError);
  });

  it('rejects a missing source file', () => {
    expect(() => parseCliOptions([path.join(dir, 'missing.md')])).toThrow(
      /Markdown file not found/,
    );
  });

  it('asks for help when the source is missing', () => {
    try {
      parseCliOptions([]);
      throw new Error('expected parseCliOptions to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(CliError);
      expect(error instanceof CliError && error.showHelp).toBe(true);
    }
  });

  it('recognizes --help, --version and --list-themes', () => {
    expect(parseCliOptions(['--help'])).toEqual({ kind: 'help' });
    expect(parseCliOptions(['--version'])).toEqual({ kind: 'version' });
    expect(parseCliOptions(['-v'])).toEqual({ kind: 'version' });
    expect(parseCliOptions(['-l'])).toEqual({ kind: 'list-themes' });
  });
});
