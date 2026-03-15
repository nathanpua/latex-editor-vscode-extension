import * as child_process from 'child_process';
import * as path from 'path';
import * as vscode from 'vscode';
import { LaTeXCompiler } from './compiler';

export class PreviewPanel {
    public static currentPanel: PreviewPanel | undefined;
    public static readonly viewType = 'latexPreview';

    private readonly panel: vscode.WebviewPanel;
    private readonly extensionUri: vscode.Uri;
    private document: vscode.TextDocument;
    private readonly compiler: LaTeXCompiler;
    private disposables: vscode.Disposable[] = [];
    private isCompiling: boolean = false;
    private lastPdfPath: string | null = null;

    private constructor(
        panel: vscode.WebviewPanel,
        extensionUri: vscode.Uri,
        document: vscode.TextDocument,
        compiler: LaTeXCompiler
    ) {
        this.compiler = compiler;
        this.panel = panel;
        this.extensionUri = extensionUri;
        this.document = document;

        // Set initial HTML
        this.panel.webview.html = this.getWebviewHtml();

        // Handle messages from webview
        this.panel.webview.onDidReceiveMessage(
            async (message) => {
                switch (message.type) {
                    case 'ready':
                        this.compile();
                        break;
                    case 'request-recompile':
                        this.compile();
                        break;
                    case 'open-external':
                        await this.handleOpenExternal();
                        break;
                }
            },
            null,
            this.disposables
        );

        // Clean up on panel close
        this.panel.onDidDispose(
            () => this.dispose(),
            null,
            this.disposables
        );
    }

    public static async createOrShow(
        context: vscode.ExtensionContext,
        document: vscode.TextDocument,
        compiler: LaTeXCompiler
    ) {
        const column = vscode.ViewColumn.Beside;

        // If panel already exists, reveal it
        if (PreviewPanel.currentPanel) {
            PreviewPanel.currentPanel.panel.reveal(column);
            await PreviewPanel.currentPanel.updateDocument(document);
            return;
        }

        // Create new panel
        const panel = vscode.window.createWebviewPanel(
            PreviewPanel.viewType,
            'LaTeX Preview',
            column,
            {
                enableScripts: true,
                retainContextWhenHidden: true,
                localResourceRoots: [
                    vscode.Uri.file(compiler.outputDirectory),
                    vscode.Uri.joinPath(context.extensionUri, 'media')
                ]
            }
        );

        PreviewPanel.currentPanel = new PreviewPanel(panel, context.extensionUri, document, compiler);
        await PreviewPanel.currentPanel.compile();
    }

    public async updateDocument(document: vscode.TextDocument) {
        this.document = document;
        this.panel.title = `Preview: ${path.basename(document.fileName)}`;
        await this.compile();
    }

    public async compile() {
        if (this.isCompiling) {
            return;
        }

        this.isCompiling = true;
        this.panel.webview.postMessage({ type: 'compile-start' });

        try {
            const result = await this.compiler.compile(this.document.fileName);

            if (result.success && result.pdfPath) {
                this.lastPdfPath = result.pdfPath;
                const pdfUri = this.panel.webview.asWebviewUri(
                    vscode.Uri.file(result.pdfPath)
                );
                console.log('Sending pdfUri to webview:', pdfUri.toString());
                this.panel.webview.postMessage({
                    type: 'pdf-ready',
                    pdfUri: pdfUri.toString()
                });
            } else {
                this.lastPdfPath = null;
                this.panel.webview.postMessage({
                    type: 'compile-error',
                    errors: result.errors,
                    logOutput: result.logOutput
                });
            }
        } finally {
            this.isCompiling = false;
        }
    }

    private getNonce(): string {
        let text = '';
        const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        for (let i = 0; i < 32; i++) {
            text += possible.charAt(Math.floor(Math.random() * possible.length));
        }
        return text;
    }

    private getWebviewHtml(): string {
        const nonce = this.getNonce();
        const webview = this.panel.webview;

        const scriptUri = webview.asWebviewUri(
            vscode.Uri.joinPath(this.extensionUri, 'media', 'main.js')
        );
        const styleUri = webview.asWebviewUri(
            vscode.Uri.joinPath(this.extensionUri, 'media', 'main.css')
        );
        const workerUri = webview.asWebviewUri(
            vscode.Uri.joinPath(this.extensionUri, 'media', 'pdf.worker.min.js')
        );

        return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy"
    content="
      default-src 'none';
      script-src 'nonce-${nonce}' 'wasm-unsafe-eval' 'module';
      style-src ${webview.cspSource} 'unsafe-inline';
      img-src ${webview.cspSource} data: blob:;
      connect-src ${webview.cspSource} blob:;
      worker-src blob:;
      font-src ${webview.cspSource};
    ">
  <title>LaTeX Preview</title>
  <link rel="stylesheet" href="${styleUri}">
</head>
<body>
  <div id="root"></div>
  <script nonce="${nonce}">
    window.__PDFJS_WORKER_SRC__ = '${workerUri}';
  </script>
  <script type="module" nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
    }

    private async handleOpenExternal() {
        if (!this.lastPdfPath) {
            vscode.window.showErrorMessage('No PDF available to open');
            return;
        }

        // Method 1: Try vscode.env.openExternal
        try {
            const pdfUri = vscode.Uri.file(this.lastPdfPath);
            const opened = await vscode.env.openExternal(pdfUri);
            if (opened) {
                return;
            }
        } catch (e) {
            // Fall through to method 2
        }

        // Method 2: Use system command as fallback
        try {
            const platform = process.platform;
            let command: string;

            if (platform === 'darwin') {
                command = `open "${this.lastPdfPath}"`;
            } else if (platform === 'win32') {
                command = `start "" "${this.lastPdfPath}"`;
            } else {
                command = `xdg-open "${this.lastPdfPath}"`;
            }

            await new Promise<void>((resolve, reject) => {
                child_process.exec(command, (error) => {
                    if (error) {
                        reject(error);
                    } else {
                        resolve();
                    }
                });
            });
        } catch (error) {
            // Method 3: Open in VS Code's built-in viewer as last resort
            try {
                const pdfUri = vscode.Uri.file(this.lastPdfPath);
                await vscode.commands.executeCommand('vscode.open', pdfUri);
            } catch (finalError) {
                vscode.window.showErrorMessage(`Failed to open PDF: ${error}`);
            }
        }
    }

    private dispose() {
        PreviewPanel.currentPanel = undefined;
        this.panel.dispose();
        this.disposables.forEach(d => d.dispose());
        this.disposables = [];
    }
}
