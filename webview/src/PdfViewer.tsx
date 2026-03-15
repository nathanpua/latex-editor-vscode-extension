import { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';

interface VsCodeApi {
    postMessage: (message: unknown) => void;
    getState: () => unknown;
    setState: (state: unknown) => void;
}

interface PdfViewerProps {
    pdfUri: string;
    onRecompile: () => void;
    vscode: VsCodeApi;
}

export function PdfViewer({ pdfUri, onRecompile, vscode }: PdfViewerProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(0);
    const [scale, setScale] = useState(1.5);
    const [error, setError] = useState<string | null>(null);

    // Set worker path
    useEffect(() => {
        if ((window as any).__PDFJS_WORKER_SRC__) {
            pdfjsLib.GlobalWorkerOptions.workerSrc = (window as any).__PDFJS_WORKER_SRC__;
        }
    }, []);

    // Load PDF
    useEffect(() => {
        const loadPdf = async () => {
            try {
                setError(null);
                const loadingTask = pdfjsLib.getDocument(pdfUri);
                const pdf = await loadingTask.promise;
                setPdfDoc(pdf);
                setTotalPages(pdf.numPages);
                setCurrentPage(1);
            } catch (err) {
                setError(`Failed to load PDF: ${err}`);
                setPdfDoc(null);
            }
        };

        if (pdfUri) {
            loadPdf();
        }
    }, [pdfUri]);

    // Render page
    const renderPage = useCallback(async (pageNum: number) => {
        if (!pdfDoc || !canvasRef.current) return;

        try {
            const page = await pdfDoc.getPage(pageNum);
            const canvas = canvasRef.current;
            const context = canvas.getContext('2d');
            if (!context) return;

            const viewport = page.getViewport({ scale });
            canvas.height = viewport.height;
            canvas.width = viewport.width;

            await page.render({
                canvasContext: context,
                viewport: viewport,
            }).promise;
        } catch (err) {
            console.error('Error rendering page:', err);
        }
    }, [pdfDoc, scale]);

    useEffect(() => {
        renderPage(currentPage);
    }, [currentPage, renderPage]);

    const goToPrevPage = () => {
        if (currentPage > 1) {
            setCurrentPage(currentPage - 1);
        }
    };

    const goToNextPage = () => {
        if (currentPage < totalPages) {
            setCurrentPage(currentPage + 1);
        }
    };

    const zoomIn = () => setScale(Math.min(scale + 0.25, 3));
    const zoomOut = () => setScale(Math.max(scale - 0.25, 0.5));

    const handleOpenExternally = () => {
        vscode.postMessage({ type: 'open-external' });
    };

    if (error) {
        return <div className="pdf-error">{error}</div>;
    }

    return (
        <div className="pdf-viewer">
            <div className="pdf-controls">
                <button onClick={goToPrevPage} disabled={currentPage <= 1}>
                    Previous
                </button>
                <span>{currentPage} / {totalPages}</span>
                <button onClick={goToNextPage} disabled={currentPage >= totalPages}>
                    Next
                </button>
                <button onClick={zoomOut} disabled={scale <= 0.5}>-</button>
                <span>{Math.round(scale * 100)}%</span>
                <button onClick={zoomIn} disabled={scale >= 3}>+</button>
                <button onClick={onRecompile}>Recompile</button>
                <button onClick={handleOpenExternally}>Open Externally</button>
            </div>
            <div className="pdf-canvas-container">
                <canvas ref={canvasRef}></canvas>
            </div>
        </div>
    );
}
