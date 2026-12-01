import fs from 'fs';
import path from 'path';

import { buildPDF } from './pdf-helper';
import { displaySupportedThemes } from './themes-helper';
import { CliError, parseCliOptions } from './cli-options';
import { DEFAULT_THEME } from './config';

function showHelp(): void {
  console.log(`
Usage: convert-md-to-pdf <path/to/file.md> [options]

Options:
  -h, --help           Show help
  -v, --version        Show version
  -t, --theme          Use one of built-in themes (default: ${DEFAULT_THEME})
  -l, --list-themes    Display list of built-in themes
  -p, --theme-path     Path to CSS file which will be applied to build a PDF file
  -d, --destination    Directory for output file (alias: --directory)
  -o, --output         Name of output file
  -m, --mode           Paper orientation, either portrait or landscape

Examples:
  convert-md-to-pdf -l
  convert-md-to-pdf doc.md -d my-files/ -o agreement.pdf
  convert-md-to-pdf doc.md -t nord
  convert-md-to-pdf doc.md -p ~/customs.css
`);
}

function showVersion(): void {
  const pkgPath = path.join(__dirname, '..', 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  console.log(pkg.version);
}

function fail(message: string): never {
  console.error(`Error: ${message}`);
  process.exit(1);
}

async function main(): Promise<void> {
  let command;
  try {
    command = parseCliOptions(process.argv.slice(2));
  } catch (error) {
    if (error instanceof CliError) {
      if (error.showHelp) {
        showHelp();
      }
      fail(error.message);
    }
    throw error;
  }

  if (command.kind === 'help') {
    showHelp();
    return;
  }
  if (command.kind === 'version') {
    showVersion();
    return;
  }
  if (command.kind === 'list-themes') {
    displaySupportedThemes();
    return;
  }

  const { source, target, theme, mode } = command;
  try {
    const file = await buildPDF({ source, target, theme, mode });
    console.log('Created:', file);
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
}

main();
