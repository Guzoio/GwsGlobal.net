import React, { useEffect, useRef, useState } from 'react';
import { Loader2, ZoomIn, ZoomOut, RotateCcw, AlertCircle, Download } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.js?url';

if (typeof window !== 'undefined' && pdfjsLib?.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

interface TrelloPdfPreviewProps {
  bytes: Uint8Array;
  nome: string;
  blobUrl: string;
}

export const TrelloPdfPreview: React.FC<TrelloPdfPreviewProps> = ({ bytes, nome, blobUrl }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPaginas, setNumPaginas] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1.0);

  // Carrega o documento PDF a partir dos bytes (sem iframe/blob bloqueado)
  useEffect(() => {
    let cancelado = false;
    let docAtual: pdfjsLib.PDFDocumentProxy | null = null;

    setCarregando(true);
    setErro(null);
    setPdfDoc(null);
    setNumPaginas(0);

    const carregar = async () => {
      try {
        // Cópia isolada porque o worker do PDF.js pode transferir/detachar o buffer
        const copia = new Uint8Array(bytes.byteLength);
        copia.set(bytes);

        const loadingTask = pdfjsLib.getDocument({ data: copia });
        const doc = await loadingTask.promise;

        if (cancelado) {
          await doc.destroy();
          return;
        }

        docAtual = doc;
        setPdfDoc(doc);
        setNumPaginas(doc.numPages);
      } catch (err) {
        if (!cancelado) {
          console.error('Erro ao renderizar PDF no Trello:', err);
          setErro('Não foi possível exibir este PDF aqui. Você ainda pode baixá-lo normalmente.');
        }
      } finally {
        if (!cancelado) {
          setCarregando(false);
        }
      }
    };

    void carregar();

    return () => {
      cancelado = true;
      if (docAtual) {
        void docAtual.destroy();
      }
    };
  }, [bytes]);

  // Renderiza todas as páginas em canvas com nitidez (DPR)
  useEffect(() => {
    const container = containerRef.current;
    if (!pdfDoc || !container) return;

    let cancelado = false;
    const renderTasks: pdfjsLib.RenderTask[] = [];

    const renderizarTodas = async () => {
      container.innerHTML = '';
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      for (let num = 1; num <= pdfDoc.numPages; num++) {
        if (cancelado) break;

        try {
          const page = await pdfDoc.getPage(num);
          if (cancelado) break;

          const baseViewport = page.getViewport({ scale: 1 });
          const larguraMax = Math.max(320, Math.min(780, (container.clientWidth || 720) - 24));
          const escalaBase = larguraMax / baseViewport.width;
          const viewportCss = page.getViewport({ scale: escalaBase * zoom });
          const viewportCanvas = page.getViewport({ scale: escalaBase * zoom * dpr });

          const wrapper = document.createElement('div');
          wrapper.className = 'flex flex-col items-center gap-1.5';

          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(viewportCanvas.width);
          canvas.height = Math.ceil(viewportCanvas.height);
          canvas.style.width = `${Math.ceil(viewportCss.width)}px`;
          canvas.style.height = `${Math.ceil(viewportCss.height)}px`;
          canvas.className =
            'bg-white rounded shadow-md border border-slate-200 dark:border-slate-700 block max-w-none';

          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

          wrapper.appendChild(canvas);

          if (pdfDoc.numPages > 1) {
            const label = document.createElement('span');
            label.className = 'text-[10px] font-medium text-slate-500 dark:text-slate-400';
            label.textContent = `Página ${num} de ${pdfDoc.numPages}`;
            wrapper.appendChild(label);
          }

          container.appendChild(wrapper);

          const task = page.render({
            canvasContext: ctx,
            viewport: viewportCanvas,
          });
          renderTasks.push(task);
          await task.promise;
        } catch (err) {
          if (!cancelado) {
            const nomeErr = err instanceof Error ? err.name : '';
            if (nomeErr !== 'RenderingCancelledException') {
              console.error(`Erro ao renderizar página ${num} do PDF:`, err);
            }
          }
        }
      }
    };

    void renderizarTodas();

    return () => {
      cancelado = true;
      for (const t of renderTasks) {
        try {
          t.cancel();
        } catch {}
      }
    };
  }, [pdfDoc, zoom]);

  if (carregando) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin text-[#0F2C59] dark:text-blue-400" />
        <span className="text-xs font-medium">Preparando visualização do PDF...</span>
      </div>
    );
  }

  if (erro) {
    return (
      <div className="text-center max-w-sm space-y-3 p-6 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <AlertCircle className="w-9 h-9 mx-auto text-amber-500" />
        <p className="text-xs text-slate-600 dark:text-slate-300">{erro}</p>
        <a
          href={blobUrl}
          download={nome}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-[#0F2C59] dark:bg-blue-600 text-white hover:opacity-95"
        >
          <Download className="w-3.5 h-3.5" />
          Baixar {nome}
        </a>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col min-h-0">
      {/* Barra compacta de zoom e contagem de páginas */}
      <div className="px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 flex items-center justify-between gap-2 shrink-0">
        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
          {numPaginas === 1 ? '1 página' : `${numPaginas} páginas`}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
            className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Diminuir zoom"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200 w-11 text-center tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
            className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Aumentar zoom"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          {zoom !== 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="p-1 ml-0.5 rounded text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Restaurar zoom (100%)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Área rolável das páginas renderizadas */}
      <div
        ref={containerRef}
        className="flex-1 overflow-auto p-4 flex flex-col items-center gap-4 bg-slate-200/70 dark:bg-slate-950"
      />
    </div>
  );
};
