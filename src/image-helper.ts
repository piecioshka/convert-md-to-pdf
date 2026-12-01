import fs from 'fs';
import path from 'path';

import { marked } from 'marked';

const IMAGE_EXTENSIONS = new Set([
  '.apng',
  '.avif',
  '.bmp',
  '.gif',
  '.ico',
  '.jpeg',
  '.jpg',
  '.png',
  '.svg',
  '.webp',
]);

const HTML_IMG_SRC =
  /<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi;

// The page rendered by md-to-pdf lives at the root of its file server.
const PAGE_URL = 'http://localhost/index.html';

function collectImageSources(markdown: string): string[] {
  const sources: string[] = [];
  marked.walkTokens(marked.lexer(markdown), (token) => {
    if (token.type === 'image' && typeof token.href === 'string') {
      sources.push(token.href);
    }
    if (token.type === 'html') {
      for (const match of token.raw.matchAll(HTML_IMG_SRC)) {
        sources.push(match[1] ?? match[2] ?? match[3]);
      }
    }
  });
  return sources;
}

function isLocalReference(src: string): boolean {
  // Skip `http:`, `data:`, `file:` and other schemes, and `//host/...`.
  return (
    src !== '' && !/^[a-z][a-z0-9+.-]*:/i.test(src) && !src.startsWith('//')
  );
}

function isInside(directory: string, file: string): boolean {
  return file.startsWith(directory + path.sep);
}

interface ImageCopy {
  filePath: string;
  destination: string;
}

function resolveImage(
  src: string,
  markdownDir: string,
  basedir: string,
): ImageCopy | null {
  if (!isLocalReference(src)) {
    return null;
  }

  let requestPath: string;
  let filePath: string;
  try {
    requestPath = decodeURIComponent(new URL(src, PAGE_URL).pathname);
    filePath = path.resolve(
      markdownDir,
      decodeURIComponent(src.replace(/[?#].*$/, '')),
    );
  } catch {
    return null;
  }

  const destination = path.resolve(basedir, `.${requestPath}`);
  const isImageFile =
    IMAGE_EXTENSIONS.has(path.extname(filePath).toLowerCase()) &&
    fs.existsSync(filePath) &&
    fs.statSync(filePath).isFile();

  return isImageFile && isInside(basedir, destination)
    ? { filePath, destination }
    : null;
}

// Copies the local images referenced by the Markdown (`![](img.png)` and
// `<img src="img.png">`) into `basedir`, at the path the browser requests
// them from. Only existing files with an image extension are copied, so a
// reference such as `![](.env)` never ends up on the md-to-pdf file server.
// References inside code blocks are ignored.
//
// @returns the list of copied files, relative to `basedir`.
export function copyLocalImages(
  markdown: string,
  markdownDir: string,
  basedir: string,
): string[] {
  const copied: string[] = [];

  collectImageSources(markdown).forEach((src) => {
    const image = resolveImage(src, markdownDir, basedir);
    if (!image || fs.existsSync(image.destination)) {
      return;
    }
    fs.mkdirSync(path.dirname(image.destination), { recursive: true });
    fs.copyFileSync(image.filePath, image.destination);
    copied.push(path.relative(basedir, image.destination));
  });

  return copied;
}
