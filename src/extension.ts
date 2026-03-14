import * as vscode from 'vscode';
import { PreviewPanel } from './previewPanel';
import { LaTeXCompiler } from './compiler';

let compiler: LaTeXCompiler;

export function activate(context: vscode.ExtensionContext) {
    const outputChannel = vscode.window.createOutputChannel('LaTeX Preview');
    const diagnosticCollection = vscode.languages.createDiagnosticCollection('latex');

    compiler = new LaTeXCompiler(outputChannel, diagnosticCollection);

    // Register the preview command
    const previewCommand = vscode.commands.registerCommand(
        'latex-preview.openPreview',
        async () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor || !editor.document.fileName.endsWith('.tex')) {
                vscode.window.showErrorMessage('No active .tex file to preview.');
                return;
            }
            await PreviewPanel.createOrShow(context, editor.document, compiler);
        }
    );

    // Auto-switch preview when changing active editor
    const editorChangeListener = vscode.window.onDidChangeActiveTextEditor(
        async (editor) => {
            if (editor?.document.fileName.endsWith('.tex') && PreviewPanel.currentPanel) {
                await PreviewPanel.currentPanel.updateDocument(editor.document);
            }
        }
    );

    // Auto-recompile on save
    const saveListener = vscode.workspace.onDidSaveTextDocument(async (document) => {
        const config = vscode.workspace.getConfiguration('latexPreview');
        const compileOnSave = config.get<boolean>('compileOnSave', true);

        if (compileOnSave && document.fileName.endsWith('.tex') && PreviewPanel.currentPanel) {
            await PreviewPanel.currentPanel.compile();
        }
    });

    context.subscriptions.push(
        previewCommand,
        editorChangeListener,
        saveListener,
        diagnosticCollection,
        outputChannel
    );
}

export function deactivate() {}
