declare function acquireVsCodeApi(): {
    postMessage: (message: unknown) => void;
    getState: () => unknown;
    setState: (state: unknown) => void;
};

declare module 'pdfjs-dist' {
    export function getDocument(url: string): { promise: Promise<PDFDocumentProxy> };
    export const GlobalWorkerOptions: { workerSrc: string };

    export interface PDFDocumentProxy {
        numPages: number;
        getPage(pageNumber: number): Promise<PDFPageProxy>;
    }

    export interface PDFPageProxy {
        getViewport(options: { scale: number }): { width: number; height: number };
        render(params: {
            canvasContext: CanvasRenderingContext2D;
            viewport: { width: number; height: number };
        }): { promise: Promise<void> };
    }
}
