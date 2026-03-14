import { spawn } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';

interface CompileError {
    file: string;
    line: number | null;
    message: string;
    severity: 'error' | 'warning';
}

interface CompileResult {
    success: boolean;
    pdfPath: string | null;
    errors: CompileError[];
    logOutput: string;
}

export class LaTeXCompiler {
    private outputChannel: vscode.OutputChannel;
    private diagnosticCollection: vscode.DiagnosticCollection;
    private tempDir: string;
    private activeProcess: ReturnType<typeof spawn> | null = null;

    constructor(outputChannel: vscode.OutputChannel, diagnosticCollection: vscode.DiagnosticCollection) {
        this.outputChannel = outputChannel;
        this.diagnosticCollection = diagnosticCollection;
        this.tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'latex-preview-'));
    }

    public get outputDirectory(): string {
        return this.tempDir;
    }

    public async compile(texFilePath: string): Promise<CompileResult> {
        // Kill any existing compilation
        if (this.activeProcess) {
            this.activeProcess.kill('SIGTERM');
            this.activeProcess = null;
        }

        const config = vscode.workspace.getConfiguration('latexPreview');
        const pdflatexPath = config.get<string>('pdflatexPath', 'pdflatex');
        const outputDir = config.get<string>('outputDir', '') || this.tempDir;

        // Ensure output directory exists
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        const args = [
            '-interaction=nonstopmode',
            '-halt-on-error',
            `-output-directory=${outputDir}`,
            texFilePath
        ];

        this.outputChannel.appendLine(`\n[${new Date().toLocaleTimeString()}] Compiling: ${texFilePath}`);
        this.outputChannel.appendLine(`Command: ${pdflatexPath} ${args.join(' ')}`);

        return new Promise((resolve) => {
            let stdout = '';
            let stderr = '';

            const proc = spawn(pdflatexPath, args, {
                cwd: path.dirname(texFilePath),
                env: {
                    ...process.env,
                    PATH: `/Library/TeX/texbin:/usr/local/bin:/usr/bin:/bin:${process.env.PATH || ''}`
                }
            });

            this.activeProcess = proc;

            proc.stdout.on('data', (data) => {
                stdout += data.toString();
                this.outputChannel.append(data.toString());
            });

            proc.stderr.on('data', (data) => {
                stderr += data.toString();
                this.outputChannel.append(data.toString());
            });

            proc.on('close', (code) => {
                this.activeProcess = null;

                const fullLog = stdout + stderr;
                const errors = this.parseLog(fullLog, texFilePath);

                const texBasename = path.basename(texFilePath, '.tex');
                const pdfPath = path.join(outputDir, `${texBasename}.pdf`);
                const pdfExists = fs.existsSync(pdfPath);

                // Update diagnostics
                this.updateDiagnostics(errors, texFilePath);

                resolve({
                    success: code === 0 && pdfExists,
                    pdfPath: pdfExists ? pdfPath : null,
                    errors,
                    logOutput: fullLog
                });
            });

            proc.on('error', (err) => {
                this.activeProcess = null;

                let errorMessage = err.message;
                if (err.message.includes('ENOENT')) {
                    errorMessage = `pdflatex not found at "${pdflatexPath}". Install MacTeX: brew install --cask mactex`;
                }

                this.outputChannel.appendLine(`ERROR: ${errorMessage}`);

                resolve({
                    success: false,
                    pdfPath: null,
                    errors: [],
                    logOutput: errorMessage
                });
            });
        });
    }

    private parseLog(log: string, primaryFile: string): CompileError[] {
        const errors: CompileError[] = [];
        const lines = log.split('\n');

        const errorPattern = /^! (.+)/;
        const linePattern = /^l\.(\d+)/;
        const warningPattern = /^LaTeX (?:Warning|Font Warning): (.+)/;
        const filePattern = /^\(([^)]+\.tex)/;

        let currentFile = primaryFile;
        let pendingError: string | null = null;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            // Track current file
            const fileMatch = line.match(filePattern);
            if (fileMatch) {
                currentFile = fileMatch[1];
            }

            // Check for error
            const errorMatch = line.match(errorPattern);
            if (errorMatch) {
                pendingError = errorMatch[1];
                continue;
            }

            // Get line number for pending error
            if (pendingError) {
                const lineMatch = line.match(linePattern);
                if (lineMatch) {
                    errors.push({
                        file: currentFile,
                        line: parseInt(lineMatch[1], 10),
                        message: pendingError,
                        severity: 'error'
                    });
                    pendingError = null;
                }
            }

            // Check for warnings
            const warningMatch = line.match(warningPattern);
            if (warningMatch) {
                errors.push({
                    file: currentFile,
                    line: null,
                    message: warningMatch[1],
                    severity: 'warning'
                });
            }
        }

        return errors;
    }

    private updateDiagnostics(errors: CompileError[], primaryFile: string): void {
        this.diagnosticCollection.clear();

        const diagnosticMap = new Map<string, vscode.Diagnostic[]>();

        for (const error of errors) {
            // Resolve relative file paths
            const filePath = path.isAbsolute(error.file)
                ? error.file
                : path.resolve(path.dirname(primaryFile), error.file);

            const uriString = vscode.Uri.file(filePath).toString();

            if (!diagnosticMap.has(uriString)) {
                diagnosticMap.set(uriString, []);
            }

            const line = error.line != null ? error.line - 1 : 0;
            const range = new vscode.Range(line, 0, line, 999);

            const severity = error.severity === 'error'
                ? vscode.DiagnosticSeverity.Error
                : vscode.DiagnosticSeverity.Warning;

            diagnosticMap.get(uriString)!.push(new vscode.Diagnostic(range, error.message, severity));
        }

        diagnosticMap.forEach((diagnostics, uriString) => {
            this.diagnosticCollection.set(vscode.Uri.parse(uriString), diagnostics);
        });
    }

    public dispose() {
        if (this.activeProcess) {
            this.activeProcess.kill('SIGTERM');
        }

        try {
            fs.rmSync(this.tempDir, { recursive: true, force: true });
        } catch {
            // Ignore cleanup errors
        }
    }
}
