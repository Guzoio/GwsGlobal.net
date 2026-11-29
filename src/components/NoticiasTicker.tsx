import React, { useEffect, useState, useCallback } from 'react';
import { ExternalLink } from 'lucide-react';

interface NoticiaItem {
  id: string;
  titulo: string;
  link: string;
  fonte: string;
  publicadoEm?: string;
}

function urlSeguraParaAbrir(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const NoticiasTicker: React.FC = () => {
  const [noticias, setNoticias] = useState<NoticiaItem[]>([]);
  const [carregando, setCarregando] = useState<boolean>(true);
  const [erro, setErro] = useState<boolean>(false);

  const carregarNoticias = useCallback(async () => {
    try {
      const resp = await fetch('/api/noticias');
      if (!resp.ok) throw new Error('Falha ao buscar notícias');
      const data = await resp.json();
      if (Array.isArray(data?.itens) && data.itens.length > 0) {
        const validas = data.itens.filter(
          (item: NoticiaItem) => item && item.titulo && urlSeguraParaAbrir(item.link)
        );
        if (validas.length > 0) {
          setNoticias(validas);
          setErro(false);
        }
      }
    } catch {
      setErro(true);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregarNoticias();
    const interval = setInterval(carregarNoticias, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [carregarNoticias]);

  // Duração confortável para leitura em fonte maior e destacada
  const duracaoSegundos = Math.max(65, noticias.length * 10);

  return (
    <div
      className="hidden sm:flex flex-1 min-w-0 max-w-4xl h-9 sm:h-10 rounded-md border border-[#C4170C]/35 dark:border-[#C4170C]/60 bg-[#FFFFFF] dark:bg-[#131C2E] items-center overflow-hidden select-none"
      title="Notícias filtradas que impactam licitações, tributos, orçamento público e logística (passe o mouse para pausar)"
    >
      {/* Bloco visual estilo G1 à esquerda */}
      <div className="h-full px-3 bg-gradient-to-r from-[#A81107] to-[#C4170C] text-white flex items-center gap-2 shrink-0 border-r border-[#930E05]">
        <span className="text-[17px] font-black tracking-tighter leading-none">
          g1
        </span>
        <span className="hidden lg:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/20 text-[9px] font-extrabold uppercase tracking-wider leading-none">
          <span className="w-1.5 h-1.5 rounded-full bg-white" />
          Licitações
        </span>
      </div>

      {/* Trilha deslizante com gradiente suave nas bordas */}
      <div className="flex-1 min-w-0 h-full flex items-center overflow-hidden relative gws-ticker-container">
        <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-4 bg-gradient-to-r from-[#FFFFFF] dark:from-[#131C2E] to-transparent z-10" />
        <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-6 bg-gradient-to-l from-[#FFFFFF] dark:from-[#131C2E] to-transparent z-10" />

        {noticias.length > 0 ? (
          <div
            className="gws-ticker-track items-center"
            style={{ '--ticker-duration': `${duracaoSegundos}s` } as React.CSSProperties}
          >
            {[0, 1].map(copiaIdx => (
              <div
                key={copiaIdx}
                className="flex items-center shrink-0"
                aria-hidden={copiaIdx === 1}
              >
                {noticias.map((item, idx) => (
                  <React.Fragment key={`${copiaIdx}-${item.id}-${idx}`}>
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      tabIndex={copiaIdx === 1 ? -1 : 0}
                      className="inline-flex items-center gap-1.5 px-3.5 text-[13px] sm:text-sm font-bold tracking-tight text-slate-900 dark:text-white hover:text-[#C4170C] dark:hover:text-[#FF7A73] hover:underline whitespace-nowrap transition-colors"
                    >
                      {item.fonte && item.fonte !== 'G1' && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-extrabold uppercase tracking-wide text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {item.fonte}
                        </span>
                      )}
                      <span>{item.titulo}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#C4170C]/70 dark:text-[#FF7A73]/80 shrink-0" />
                    </a>
                    <span className="inline-flex items-center px-1 text-[#C4170C] dark:text-[#F87171] font-black text-sm select-none">
                      ▪
                    </span>
                  </React.Fragment>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div className="px-4 text-xs sm:text-[13px] font-semibold text-slate-600 dark:text-slate-300 truncate">
            {carregando
              ? 'Carregando últimas notícias do g1...'
              : erro
              ? 'Feed de notícias g1 temporariamente indisponível'
              : 'Nenhuma notícia disponível no momento'}
          </div>
        )}
      </div>
    </div>
  );
};
