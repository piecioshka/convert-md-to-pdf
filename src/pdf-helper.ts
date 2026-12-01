import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';

import { mdToPdf } from 'md-to-pdf';

import { getFormattedDate } from './date-helper';
import { DEFAULT_THEME } from './config';
import { copyLocalImages } from './image-helper';
import { loadThemeCss } from './theme-css';

export interface BuildPDFOptions {
  source: string;
  target: string;
  mode?: string;
  theme?: string;
  cb?: (file: string) => void;
}

// Chrome is launched with a proxy that points to a closed local port, so the
// page cannot reach the network. md-to-pdf loads the page from its own local
// file server, and Chrome never sends loopback traffic through a proxy, so the
// render itself keeps working.
export const OFFLINE_PROXY_ARG = '--proxy-server=http://127.0.0.1:9';

// Front matter is parsed by md-to-pdf and merged into its config, so a
// Markdown file could override `basedir`, `launch_options` or `script`.
// A delimiter that cannot appear in the content disables that parsing.
const FRONT_MATTER_DISABLED = `${String.fromCodePoint(0)}convert-md-to-pdf: front matter disabled`;

// The default 8px `body` margin plus `height: 100%` in the themes would push
// an empty page at the end. Themes can still override it.
export const BASE_CSS = 'html, body { margin: 0; }\n';

// PhantomJS (used up to v3) printed CSS pixels at 72 dpi, Chrome prints them
// at 96 dpi. Scaling by 4/3 keeps the size of text and margins unchanged.
const PHANTOMJS_SCALE = 4 / 3;

const SIGNATURE_PLACEHOLDER = '$$SIGNATURE$$';

function getChromeInstallCommand(): string {
  try {
    const { version } = JSON.parse(
      fs.readFileSync(require.resolve('puppeteer/package.json'), 'utf8'),
    );
    return `npx puppeteer@${version} browsers install chrome`;
  } catch {
    return 'npx puppeteer browsers install chrome';
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function prepareMarkdown(markdown: string): string {
  // A NUL character is rendered as U+FFFD by Markdown anyway.
  return markdown
    .split(String.fromCodePoint(0))
    .join(String.fromCodePoint(0xfffd))
    .split(SIGNATURE_PLACEHOLDER)
    .join(getFormattedDate());
}

function withChromeHint(error: unknown): unknown {
  if (error instanceof Error && /Could not find Chrome/i.test(error.message)) {
    error.message = `${error.message}\n\nChrome for Puppeteer is not installed. Run "${getChromeInstallCommand()}" and try again.`;
  }
  return error;
}

async function renderPDF(options: BuildPDFOptions): Promise<string> {
  const { source, target } = options;
  const themePath =
    options.theme ||
    path.join(__dirname, '..', 'themes', `${DEFAULT_THEME}.css`);
  const landscape = options.mode === 'landscape';

  const markdown = prepareMarkdown(await fs.promises.readFile(source, 'utf8'));
  const css = BASE_CSS + loadThemeCss(themePath);
  await fs.promises.mkdir(path.dirname(path.resolve(target)), {
    recursive: true,
  });

  // md-to-pdf serves `basedir` over HTTP on all network interfaces while it
  // renders. Serve a fresh directory that holds nothing but the local images
  // referenced by the document.
  const basedir = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), 'convert-md-to-pdf-'),
  );

  try {
    copyLocalImages(markdown, path.dirname(path.resolve(source)), basedir);

    await mdToPdf(
      { content: markdown },
      {
        basedir,
        dest: target,
        stylesheet: [],
        css,
        document_title: escapeHtml(path.basename(source, path.extname(source))),
        marked_options: { breaks: true },
        gray_matter_options: { delimiters: FRONT_MATTER_DISABLED },
        pdf_options: {
          format: 'a4',
          scale: PHANTOMJS_SCALE,
          landscape,
          printBackground: true,
          displayHeaderFooter: false,
          // The page margin lives in CSS as `body` padding, so the theme
          // background covers it (see themes/paper.css, issue #3).
          margin: { top: '0', right: '0', bottom: '0', left: '0' },
        },
        launch_options: { args: [OFFLINE_PROXY_ARG] },
      },
    );
  } catch (error) {
    throw withChromeHint(error);
  } finally {
    await fs.promises.rm(basedir, { recursive: true, force: true });
  }

  return target;
}

// -----------------------------------------------------------------------------

export function buildPDF(options: BuildPDFOptions): Promise<string> {
  assert(typeof options.source === 'string', 'options.source is not a string');
  assert(typeof options.target === 'string', 'options.target is not a string');

  return renderPDF(options).then((file) => {
    if (typeof options.cb === 'function') {
      options.cb(file);
    }
    return file;
  });
}
