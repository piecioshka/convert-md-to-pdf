import fs from 'fs';
import os from 'os';
import path from 'path';

import { BASE_CSS, buildPDF, OFFLINE_PROXY_ARG } from './pdf-helper';

interface CapturedCall {
  input: { content?: string; path?: string };
  config: {
    basedir?: string;
    dest?: string;
    css?: string;
    stylesheet?: string[];
    document_title?: string;
    marked_options?: { breaks?: boolean };
    gray_matter_options?: { delimiters?: string };
    pdf_options?: {
      landscape?: boolean;
      scale?: number;
      format?: string;
      displayHeaderFooter?: boolean;
      printBackground?: boolean;
      margin?: Record<string, string>;
    };
    launch_options?: { args?: string[] };
  };
  basedirFiles: string[];
}

let mockError: Error | null = null;
let captured: CapturedCall | null = null;

function listFiles(dir: string): string[] {
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)))
    .sort();
}

jest.mock('md-to-pdf', () => ({
  mdToPdf: jest.fn(async (input, config) => {
    captured = {
      input,
      config,
      basedirFiles: config.basedir ? listFiles(config.basedir) : [],
    };
    if (mockError) {
      throw mockError;
    }
    return { filename: config.dest, content: Buffer.from('') };
  }),
}));

const themesDir = path.join(__dirname, '..', 'themes');
let workDir: string;
let source: string;

function writeSource(markdown: string): void {
  fs.writeFileSync(source, markdown);
}

describe('buildPDF', () => {
  beforeEach(() => {
    mockError = null;
    captured = null;
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'convert-md-to-pdf-spec-'));
    source = path.join(workDir, 'example.md');
    writeSource('# Hello World\n');
  });

  afterEach(() => {
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  it('resolves with the target and calls the callback', async () => {
    const cb = jest.fn();
    const target = path.join(workDir, 'out.pdf');
    await expect(buildPDF({ source, target, cb })).resolves.toEqual(target);
    expect(cb).toHaveBeenCalledWith(target);
    expect(captured?.config.dest).toEqual(target);
  });

  it('creates the output directory when it does not exist', async () => {
    const target = path.join(workDir, 'nested', 'dir', 'out.pdf');
    await buildPDF({ source, target });
    expect(fs.statSync(path.dirname(target)).isDirectory()).toBe(true);
  });

  ['clean', 'dark', 'nord', 'orange', 'paper'].forEach((theme) => {
    it(`inlines the CSS of theme=${theme} including paper.css`, async () => {
      await buildPDF({
        source,
        target: path.join(workDir, `${theme}.pdf`),
        theme: path.join(themesDir, `${theme}.css`),
      });
      expect(captured?.config.css).not.toMatch(/@import/);
      expect(captured?.config.css).toContain('padding: 2cm');
      expect(captured?.config.stylesheet).toEqual([]);
    });
  });

  it('uses the paper theme by default', async () => {
    await buildPDF({ source, target: path.join(workDir, 'out.pdf') });
    expect(captured?.config.css).toEqual(
      BASE_CSS + fs.readFileSync(path.join(themesDir, 'paper.css'), 'utf8'),
    );
  });

  it('uses a zero paper margin so CSS padding controls the margin', async () => {
    await buildPDF({ source, target: path.join(workDir, 'out.pdf') });
    expect(captured?.config.pdf_options?.margin).toEqual({
      top: '0',
      right: '0',
      bottom: '0',
      left: '0',
    });
    expect(captured?.config.pdf_options?.printBackground).toBe(true);
  });

  it('keeps the A4 page and the text size of the PhantomJS renderer', async () => {
    await buildPDF({ source, target: path.join(workDir, 'out.pdf') });
    expect(captured?.config.pdf_options?.format).toEqual('a4');
    expect(captured?.config.pdf_options?.scale).toBeCloseTo(4 / 3);
  });

  it('never prints a header or footer (no file path in the PDF)', async () => {
    await buildPDF({ source, target: path.join(workDir, 'out.pdf') });
    expect(captured?.config.pdf_options?.displayHeaderFooter).toBe(false);
    expect(captured?.config.document_title).toEqual('example');
  });

  it('handles the landscape mode', async () => {
    await buildPDF({
      source,
      target: path.join(workDir, 'out.pdf'),
      mode: 'landscape',
    });
    expect(captured?.config.pdf_options?.landscape).toBe(true);
  });

  it('defaults to portrait', async () => {
    await buildPDF({ source, target: path.join(workDir, 'out.pdf') });
    expect(captured?.config.pdf_options?.landscape).toBe(false);
  });

  it('keeps line breaks like the previous renderer', async () => {
    await buildPDF({ source, target: path.join(workDir, 'out.pdf') });
    expect(captured?.config.marked_options?.breaks).toBe(true);
  });

  it('replaces every $$SIGNATURE$$ with the current date', async () => {
    writeSource('Generated on: $$SIGNATURE$$ and $$SIGNATURE$$\n');
    await buildPDF({ source, target: path.join(workDir, 'out.pdf') });
    expect(captured?.input.content).not.toContain('$$SIGNATURE$$');
    expect(captured?.input.content).toMatch(
      /^Generated on: \d{4}-\d\d-\d\d \d\d:\d\d:\d\d and \d{4}/,
    );
  });

  describe('security', () => {
    it('serves a fresh empty directory instead of the working directory', async () => {
      fs.writeFileSync(path.join(workDir, '.env'), 'SECRET=1');
      await buildPDF({ source, target: path.join(workDir, 'out.pdf') });
      const basedir = captured?.config.basedir;
      expect(basedir).toBeDefined();
      expect(basedir).not.toEqual(process.cwd());
      expect(basedir).not.toEqual(workDir);
      expect(captured?.basedirFiles).toEqual([]);
    });

    it('removes the served directory after rendering', async () => {
      await buildPDF({ source, target: path.join(workDir, 'out.pdf') });
      expect(fs.existsSync(captured?.config.basedir ?? '')).toBe(false);
    });

    it('removes the served directory when rendering fails', async () => {
      mockError = new Error('PDF generation failed');
      await expect(
        buildPDF({ source, target: path.join(workDir, 'out.pdf') }),
      ).rejects.toThrow('PDF generation failed');
      expect(fs.existsSync(captured?.config.basedir ?? '')).toBe(false);
    });

    it('launches Chrome without network access', async () => {
      await buildPDF({ source, target: path.join(workDir, 'out.pdf') });
      expect(captured?.config.launch_options?.args).toContain(
        OFFLINE_PROXY_ARG,
      );
      expect(OFFLINE_PROXY_ARG).toEqual('--proxy-server=http://127.0.0.1:9');
    });

    it('passes the content, not the path, so the source folder is not served', async () => {
      await buildPDF({ source, target: path.join(workDir, 'out.pdf') });
      expect(captured?.input.path).toBeUndefined();
      expect(captured?.input.content).toContain('# Hello World');
    });

    it('disables front matter, which could override the config', async () => {
      writeSource('---\nbasedir: /\n---\n# Hello\n');
      await buildPDF({ source, target: path.join(workDir, 'out.pdf') });
      const delimiters = captured?.config.gray_matter_options?.delimiters;
      expect(delimiters).toBeDefined();
      expect(captured?.input.content?.startsWith(delimiters ?? '')).toBe(false);
    });

    it('copies only the referenced local images to the served directory', async () => {
      fs.mkdirSync(path.join(workDir, 'img'));
      fs.writeFileSync(path.join(workDir, 'img', 'logo.png'), 'png');
      fs.writeFileSync(path.join(workDir, 'other.png'), 'png');
      writeSource('# Doc\n\n![logo](img/logo.png)\n');
      await buildPDF({ source, target: path.join(workDir, 'out.pdf') });
      expect(captured?.basedirFiles).toEqual([path.join('img', 'logo.png')]);
    });
  });

  it('rejects when md-to-pdf fails and does not call the callback', async () => {
    mockError = new Error('PDF generation failed');
    const cb = jest.fn();
    await expect(
      buildPDF({ source, target: path.join(workDir, 'out.pdf'), cb }),
    ).rejects.toThrow('PDF generation failed');
    expect(cb).not.toHaveBeenCalled();
  });

  it('adds an install hint when Chrome is missing', async () => {
    mockError = new Error('Could not find Chrome (ver. 140.0.0)');
    await expect(
      buildPDF({ source, target: path.join(workDir, 'out.pdf') }),
    ).rejects.toThrow(/npx puppeteer@\d+\.\d+\.\d+ browsers install chrome/);
  });

  it('rejects when the source file does not exist', async () => {
    await expect(
      buildPDF({
        source: path.join(workDir, 'missing.md'),
        target: path.join(workDir, 'out.pdf'),
      }),
    ).rejects.toThrow(/ENOENT/);
  });

  it('throws when source is not a string', () => {
    expect(() => {
      // @ts-expect-error testing runtime validation with an invalid type
      buildPDF({ source: 123, target: '/dist/example.pdf' });
    }).toThrow('options.source is not a string');
  });

  it('throws when target is not a string', () => {
    expect(() => {
      // @ts-expect-error testing runtime validation with an invalid type
      buildPDF({ source: '/mock/example.md', target: 123 });
    }).toThrow('options.target is not a string');
  });
});
