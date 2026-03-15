import React, { useState, useEffect, useCallback } from 'react';
import { PdfViewer } from './PdfViewer';

interface CompileError {
    file: string;
    line: number | null;
    message: string;
    severity: 'error' | 'warning';
}

interface VsCodeApi {
    postMessage: (message: unknown) => void;
    getState: () => unknown;
    setState: (state: unknown) => void;
}

declare function acquireVsCodeApi(): VsCodeApi;

const vscode = acquireVsCodeApi();

export default function App() {
    const [isLoading, setIsLoading] = useState(true);
    const [pdfUri, setPdfUri] = useState<string | null>(null);
    const [errors, setErrors] = useState<CompileError[]>([]);
    const [logOutput, setLogOutput] = useState<string>('');

    useEffect(() => {
        const handleMessage = (event: MessageEvent) => {
            const message = event.data;
            switch (message.type) {
                case 'compile-start':
                    setIsLoading(true);
                    setErrors([]);
                    break;
                case 'pdf-ready':
                    setPdfUri(message.pdfUri);
                    setIsLoading(false);
                    setErrors([]);
                    break;
                case 'compile-error':
                    setErrors(message.errors);
                    setLogOutput(message.logOutput);
                    setIsLoading(false);
                    setPdfUri(null);
                    break;
            }
        };

        window.addEventListener('message', handleMessage);

        // Signal ready
        vscode.postMessage({ type: 'ready' });

        return () => window.removeEventListener('message', handleMessage);
    }, []);

    const handleRecompile = useCallback(() => {
        vscode.postMessage({ type: 'request-recompile' });
    }, []);

    if (isLoading) {
        return (
            <div className="loading">
                <div className="spinner"></div>
                <p>Compiling LaTeX...</p>
            </div>
        );
    }

    if (errors.length > 0 && !pdfUri) {
        return (
            <div className="error-panel">
                <h3>Compilation Failed</h3>
                {errors.map((error, index) => (
                    <div key={index} className="error-item">
                        {error.line !== null && (
                            <span className="error-line">Line {error.line}: </span>
                        )}
                        <span className="error-message">{error.message}</span>
                    </div>
                ))}
                <details>
                    <summary>View Full Log</summary>
                    <pre>{logOutput}</pre>
                </details>
            </div>
        );
    }

    if (pdfUri) {
        return <PdfViewer pdfUri={pdfUri} onRecompile={handleRecompile} vscode={vscode} />;
    }

    return (
        <div className="loading">
            <p>No PDF to display</p>
        </div>
    );
}
