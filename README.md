# LaTeX Live Preview

A VS Code extension that provides a live PDF preview panel for LaTeX files so i dont have to use overleaf anymore😃. Developed with claude code and GLM 5.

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

## Packaging & Installation

### Package the Extension

To create a `.vsix` extension package:

```bash
npm run package
```

This builds both the extension and webview, then creates `latex-live-preview-0.0.1.vsix` in the project root.

### Install in VS Code

1. Open VS Code
2. Go to **Extensions** (Cmd+Shift+X)
3. Click the `...` menu in the top-right of the Extensions panel
4. Select **Install from VSIX...**
5. Choose the generated `.vsix` file

Or via command line:

```bash
code --install-extension latex-live-preview-0.0.1.vsix
```

### Install in Other IDEs

**Cursor:**
```bash
cursor --install-extension latex-live-preview-0.0.1.vsix
```

**VSCodium:**
```bash
codium --install-extension latex-live-preview-0.0.1.vsix
```

**Windsurf:**
```bash
windsurf --install-extension latex-live-preview-0.0.1.vsix
```

After installation, reload your IDE and open a `.tex` file to use the extension.

## License

MIT
