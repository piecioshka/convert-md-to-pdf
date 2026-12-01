# convert-md-to-pdf

<!-- prettier-ignore-start -->
[![cli-available](https://badgen.net/static/cli/available/?icon=terminal)](#cli)
[![node version](https://img.shields.io/node/v/convert-md-to-pdf.svg)](https://www.npmjs.com/package/convert-md-to-pdf)
[![npm version](https://badge.fury.io/js/convert-md-to-pdf.svg)](https://badge.fury.io/js/convert-md-to-pdf)
[![downloads count](https://img.shields.io/npm/dt/convert-md-to-pdf.svg)](https://www.npmjs.com/package/convert-md-to-pdf)
[![size](https://packagephobia.com/badge?p=convert-md-to-pdf)](https://packagephobia.com/result?p=convert-md-to-pdf)
[![license](https://img.shields.io/npm/l/convert-md-to-pdf.svg)](https://piecioshka.mit-license.org)
[![github-ci](https://github.com/piecioshka/convert-md-to-pdf/actions/workflows/ci.yml/badge.svg)](https://github.com/piecioshka/convert-md-to-pdf/actions/workflows/ci.yml)
![typescript](https://img.shields.io/badge/built%20with-TypeScript-3178c6.svg)
<!-- prettier-ignore-end -->

🔨 Convert Markdown file to PDF file

![](demo/convert-md-to-pdf.gif)

> Give a ⭐️ if this project helped you!

## Features

- ✅ Build PDF file form Markdown file
- ✅ Generate a PDF file in the same directory as the Markdown file
- ✅ Use one of the built-in themes
- ✅ Support custom path to a theme file
- ✅ Support set output directory and output file name
- ✅ Support paper orientation (portrait, landscape)
- ✅ Support local images (`![](img/logo.png)`, `<img src="img/logo.png">`)
- ✅ Render offline in headless Chrome (no network access, no PhantomJS)

## Themes

Five built-in themes are available via the `-t, --theme` option. Previews are rendered from [`mock/example.md`](mock/example.md).

| Theme | Preview |
| --- | --- |
| `paper` _(default)_ | <img src="docs/themes/paper.png" alt="paper theme preview" width="320" /> |
| `clean` | <img src="docs/themes/clean.png" alt="clean theme preview" width="320" /> |
| `dark` | <img src="docs/themes/dark.png" alt="dark theme preview" width="320" /> |
| `nord` | <img src="docs/themes/nord.png" alt="nord theme preview" width="320" /> |
| `orange` | <img src="docs/themes/orange.png" alt="orange theme preview" width="320" /> |

## Requirements

- Node.js 22.12 or newer
- Chrome for Puppeteer: the PDF is rendered by [md-to-pdf](https://github.com/simonhaenisch/md-to-pdf) in headless Chrome

npm 11.19 and newer blocks install scripts of dependencies by default, so the `postinstall` script of `puppeteer`, which downloads Chrome, is skipped. Use one of these:

```bash
# global install: allow the puppeteer install script
npm install -g --allow-scripts=puppeteer convert-md-to-pdf

# local install: approve the script in your package.json and run it
npm install-scripts approve puppeteer --no-allow-scripts-pin
npm rebuild puppeteer

# or download Chrome yourself (the error message prints the exact version)
npx puppeteer browsers install chrome
```

## Usage

Installation:

```bash
npm install convert-md-to-pdf
```

`buildPDF` returns a Promise with the path of the created file. The `cb` option is still supported.

```js
const { buildPDF } = require('convert-md-to-pdf');

await buildPDF({
  source: '/tmp/source.md',
  target: '/tmp/document.pdf',
  theme: '/path/to/theme.css', // optional, default: built-in paper theme
  mode: 'landscape', // optional, default: portrait
});
```

## CLI

Installation:

```bash
npm install -g convert-md-to-pdf
```

### ➡️ Use case: Regular usage

```bash
convert-md-to-pdf /tmp/source.md
```

### ➡️ Use case: Display list of built-in themes

```bash
convert-md-to-pdf -l
```

### ➡️ Use case: Change theme (built-in)

```bash
convert-md-to-pdf /tmp/source.md -t clean
convert-md-to-pdf /tmp/source.md -t dark
convert-md-to-pdf /tmp/source.md -t paper
convert-md-to-pdf /tmp/source.md -t nord
convert-md-to-pdf /tmp/source.md -t orange
```

### ➡️ Use case: Custom theme

```bash
convert-md-to-pdf /tmp/source.md -p ~/custom-theme.css
convert-md-to-pdf /tmp/source.md --theme-path ~/custom-theme.css
```

### ➡️ Use case: Set directory for output file

```bash
convert-md-to-pdf /tmp/source.md -d my-files/
convert-md-to-pdf /tmp/source.md --destination my-files/
```

`--directory` still works as an alias of `--destination`.

### ➡️ Use case: Set name of output file

```bash
convert-md-to-pdf /tmp/source.md -o agreement.pdf
convert-md-to-pdf /tmp/source.md --output agreement.pdf
```

### ➡️ Use case: Change paper orientation _(default: portrait)_

```bash
convert-md-to-pdf /tmp/source.md -m landscape
convert-md-to-pdf /tmp/source.md --mode landscape
```

### ➡️ Use case: Display the date of generation in the output file

During the conversion, the following phrase will be replaced with date & time. For example:

```md
Generated on: $$SIGNATURE$$
```

It will be replaced with:

```md
Generated on: 2023-09-08 23:16:35
```

## 🔒 Security and offline rendering

- Chrome renders the document without network access. Remote images, fonts and stylesheets (`https://...`) are not loaded, so a document cannot call home while it is converted.
- md-to-pdf serves a folder over HTTP while it renders. convert-md-to-pdf gives it a fresh temporary folder that holds only the local images the document references (files with an image extension) and removes it afterwards, so files such as `.env` from the current directory are never exposed.
- Front matter (`---` at the top of the file) is not interpreted, it is rendered as regular Markdown, as before.
- The PDF has no header or footer, so it never contains the path of the source file.

## 🛠️ Development

The package is written in TypeScript (sources live in `src/`) and is published as compiled CommonJS in `dist/`.

```bash
npm install   # install dependencies
npm run build # compile TypeScript to dist/
npm run lint  # run ESLint
npm test      # run unit tests
```

## 🤝 Contributing

Contributions, issues and feature requests are welcome!<br /> Feel free to check [issues page](/issues/).

## Related

- [convert-md-to-html](https://github.com/piecioshka/convert-md-to-html) - 🔨 Convert Markdown file to HTML file

## Credits

Thanks to the authors of [md-to-pdf](https://github.com/simonhaenisch/md-to-pdf) and, for versions up to 3.x, [markdown-pdf](https://github.com/alanshaw/markdown-pdf)

## License

[The MIT License](https://piecioshka.mit-license.org) @ 2026
