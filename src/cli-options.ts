import fs from 'fs';
import path from 'path';
import minimist from 'minimist';

import { buildOutputFilename } from './file-helper';
import { DEFAULT_THEME } from './config';
import { getSupportedThemes, themesDirectory } from './themes-helper';

export class CliError extends Error {
  constructor(
    message: string,
    public readonly showHelp = false,
  ) {
    super(message);
  }
}

export type CliCommand =
  | { kind: 'help' }
  | { kind: 'version' }
  | { kind: 'list-themes' }
  | {
      kind: 'build';
      source: string;
      target: string;
      theme: string;
      mode: string;
    };

function resolveTheme(argv: minimist.ParsedArgs): string {
  if (argv.p) {
    if (!fs.existsSync(argv.p)) {
      throw new CliError(`Theme file not found: ${argv.p}`);
    }
    return argv.p;
  }
  const themes = getSupportedThemes();
  if (!themes.includes(argv.t)) {
    throw new CliError(
      `Unknown theme "${argv.t}". Available themes: ${themes.join(', ')}`,
    );
  }
  return path.join(themesDirectory, `${argv.t}.css`);
}

export function parseCliOptions(args: string[]): CliCommand {
  const argv = minimist(args, {
    string: ['theme', 'theme-path', 'destination', 'output', 'mode'],
    boolean: ['help', 'version', 'list-themes'],
    alias: {
      h: 'help',
      v: 'version',
      t: 'theme',
      l: 'list-themes',
      p: 'theme-path',
      // `--directory` is the name the README used to document.
      d: ['destination', 'directory'],
      o: 'output',
      m: 'mode',
    },
    default: {
      theme: DEFAULT_THEME,
    },
  });

  if (argv.h) {
    return { kind: 'help' };
  }
  if (argv.v) {
    return { kind: 'version' };
  }
  if (argv.l) {
    return { kind: 'list-themes' };
  }

  const source = argv._[0];
  if (!source) {
    throw new CliError('Missing path to a Markdown file.', true);
  }
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) {
    throw new CliError(`Markdown file not found: ${source}`);
  }

  const destination = argv.d ? path.resolve(argv.d) : path.dirname(source);
  const filename = argv.o ? argv.o : buildOutputFilename(source);
  const mode = ['portrait', 'landscape'].includes(argv.m) ? argv.m : 'portrait';

  return {
    kind: 'build',
    source,
    target: path.join(destination, filename),
    theme: resolveTheme(argv),
    mode,
  };
}
