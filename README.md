# LaTeX Live Preview

A VS Code extension that provides a live PDF preview panel for LaTeX files so i dont have to use overleaf anymore😃

## Requirements

- VS Code 1.85+
- MacTeX: `brew install --cask mactex` (or any TeX distribution with `pdflatex` in PATH)

## Usage

1. Open a `.tex` file
2. Run **LaTeX: Open Preview** from the command palette (Cmd+Shift+P)
3. The preview panel opens to the right and auto-updates on every save

## Configuration

| Setting | Default | Description |
|---------|---------|-------------|
| `latexPreview.pdflatexPath` | `pdflatex` | Full path to pdflatex binary |
| `latexPreview.compileOnSave` | `true` | Auto-recompile on save |
| `latexPreview.outputDir` | `""` | Custom output directory (default: temp) |

## Development

```bash
npm install
cd webview && npm install && cd ..
npm run build:all
# Press F5 in VS Code to launch Extension Development Host
```

## License

MIT
