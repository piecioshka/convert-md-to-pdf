import path from 'path';
import fs from 'fs';
import { DEFAULT_THEME } from './config';

export const themesDirectory = path.join(__dirname, '..', 'themes');

export function getSupportedThemes(): string[] {
  return fs
    .readdirSync(themesDirectory)
    .filter((file) => path.extname(file) === '.css')
    .map((file) => path.basename(file, '.css'));
}

export function displaySupportedThemes(): void {
  console.log('List of supported themes:');
  getSupportedThemes().forEach((name) => {
    const value = name === DEFAULT_THEME ? `${name} (default)` : name;
    console.log(`- ${value}`);
  });
}
