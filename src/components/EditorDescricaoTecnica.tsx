import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Bold, Italic, Underline, List, ListOrdered, RemoveFormatting } from 'lucide-react';
import {
  converterTextoParaHtmlEditor,
  extrairTextoPuroDescricao,
  sanitizarHtmlDescricao,
} from '../utils/sanitizarDescricao';

interface EditorDescricaoTecnicaProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

interface EstadoFormatacao {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  unorderedList: boolean;
  orderedList: boolean;
}

export const EditorDescricaoTecnica: React.FC<EditorDescricaoTecnicaProps> = ({
  value,
  onChange,
  placeholder = 'Cole ou digite aqui a descrição técnica do produto...',
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const ultimoValorEmitidoRef = useRef<string>(value);
  const [focado, setFocado] = useState(false);
  const [estado, setEstado] = useState<EstadoFormatacao>({
    bold: false,
    italic: false,
    underline: false,
    unorderedList: false,
    orderedList: false,
  });

  const atualizarEstadoToolbar = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const selection = document.getSelection();
    if (!selection || !selection.anchorNode || !el.contains(selection.anchorNode)) {
      return;
    }
    try {
      setEstado({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        unorderedList: document.queryCommandState('insertUnorderedList'),
        orderedList: document.queryCommandState('insertOrderedList'),
      });
    } catch {
      // Ignora caso algum navegador não suporte queryCommandState no momento
    }
  }, []);

  // Sincroniza valor externo (edição de item, limpar formulário, etc.) sem perder cursor ao digitar
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;

    if (value !== ultimoValorEmitidoRef.current) {
      const htmlInicial = converterTextoParaHtmlEditor(value);
      if (el.innerHTML !== htmlInicial) {
        el.innerHTML = htmlInicial;
      }
      ultimoValorEmitidoRef.current = value;
    } else if (!el.innerHTML && value) {
      const htmlInicial = converterTextoParaHtmlEditor(value);
      el.innerHTML = htmlInicial;
    }
  }, [value]);

  // Monitora mudança de seleção enquanto o foco estiver dentro do editor
  useEffect(() => {
    const onSelectionChange = () => atualizarEstadoToolbar();
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, [atualizarEstadoToolbar]);

  const emitirMudanca = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const textoPuro = extrairTextoPuroDescricao(el.innerHTML).trim();
    const htmlLimpo = textoPuro ? sanitizarHtmlDescricao(el.innerHTML) : '';
    ultimoValorEmitidoRef.current = htmlLimpo;
    onChange(htmlLimpo);
  }, [onChange]);

  const executarComando = (comando: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();

    if (comando === 'removeFormat') {
      document.execCommand('removeFormat', false);
      if (document.queryCommandState('insertUnorderedList')) {
        document.execCommand('insertUnorderedList', false);
      }
      if (document.queryCommandState('insertOrderedList')) {
        document.execCommand('insertOrderedList', false);
      }
    } else {
      document.execCommand(comando, false);
    }

    emitirMudanca();
    atualizarEstadoToolbar();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const dt = e.clipboardData;
    if (!dt) return;

    const temImagem = Array.from(dt.items).some(it => it.type.startsWith('image/'));
    const htmlColado = dt.getData('text/html');
    const textoColado = dt.getData('text/plain');

    // Se for apenas imagem na área de transferência, deixa o listener global da tela capturar a foto do produto
    if (temImagem && !textoColado && !htmlColado) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    if (htmlColado) {
      const htmlSanitizado = sanitizarHtmlDescricao(htmlColado, { preservarEstilosInline: true });
      if (htmlSanitizado) {
        document.execCommand('insertHTML', false, htmlSanitizado);
      }
    } else if (textoColado) {
      const textoEscapado = textoColado
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>');
      document.execCommand('insertHTML', false, textoEscapado);
    }

    emitirMudanca();
    atualizarEstadoToolbar();
  };

  const estaVazio = extrairTextoPuroDescricao(value).trim().length === 0;

  const classeBotao = (ativo: boolean) =>
    `p-1.5 rounded transition-colors cursor-pointer flex items-center justify-center ${
      ativo
        ? 'bg-[#0F2C59] text-white dark:bg-blue-600 dark:text-white shadow-2xs'
        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 hover:text-slate-900 dark:hover:text-white'
    }`;

  return (
    <div
      className={`rounded-md border transition-colors overflow-hidden ${
        focado
          ? 'border-[#0F2C59] dark:border-blue-500 ring-1 ring-[#0F2C59]/15 dark:ring-blue-500/20'
          : 'border-slate-200 dark:border-slate-700'
      } bg-slate-50 dark:bg-slate-900/60`}
    >
      {/* Barra de Formatação estilo Word (sem seletor de fonte) */}
      <div className="flex flex-wrap items-center gap-1 px-2 py-1.5 bg-slate-100/90 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 select-none">
        <button
          type="button"
          onMouseDown={e => {
            e.preventDefault();
            executarComando('bold');
          }}
          className={classeBotao(estado.bold)}
          title="Negrito (Ctrl+B)"
          aria-label="Negrito"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={e => {
            e.preventDefault();
            executarComando('italic');
          }}
          className={classeBotao(estado.italic)}
          title="Itálico (Ctrl+I)"
          aria-label="Itálico"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={e => {
            e.preventDefault();
            executarComando('underline');
          }}
          className={classeBotao(estado.underline)}
          title="Sublinhado (Ctrl+U)"
          aria-label="Sublinhado"
        >
          <Underline className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-slate-300 dark:bg-slate-600 mx-1" />

        <button
          type="button"
          onMouseDown={e => {
            e.preventDefault();
            executarComando('insertUnorderedList');
          }}
          className={classeBotao(estado.unorderedList)}
          title="Lista com marcadores"
          aria-label="Lista com marcadores"
        >
          <List className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onMouseDown={e => {
            e.preventDefault();
            executarComando('insertOrderedList');
          }}
          className={classeBotao(estado.orderedList)}
          title="Lista numerada"
          aria-label="Lista numerada"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-slate-300 dark:bg-slate-600 mx-1" />

        <button
          type="button"
          onMouseDown={e => {
            e.preventDefault();
            executarComando('removeFormat');
          }}
          className={classeBotao(false)}
          title="Limpar formatação do trecho selecionado"
          aria-label="Limpar formatação"
        >
          <RemoveFormatting className="w-3.5 h-3.5" />
        </button>

        <span className="ml-auto text-[10px] text-slate-400 dark:text-slate-500 hidden sm:inline pr-1">
          Ctrl+B Negrito • Ctrl+I Itálico • Ctrl+U Sublinhado
        </span>
      </div>

      {/* Área Editável */}
      <div className="relative">
        {estaVazio && (
          <div className="absolute inset-0 px-3 py-2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none select-none leading-relaxed">
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={emitirMudanca}
          onPaste={handlePaste}
          onFocus={() => {
            setFocado(true);
            atualizarEstadoToolbar();
          }}
          onBlur={() => {
            setFocado(false);
            emitirMudanca();
          }}
          onKeyUp={atualizarEstadoToolbar}
          onMouseUp={atualizarEstadoToolbar}
          className="min-h-[128px] max-h-[320px] overflow-y-auto px-3 py-2 text-xs text-slate-900 dark:text-white leading-relaxed font-sans focus:outline-hidden [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1 [&_li]:my-0.5 [&_p]:mb-1 last:[&_p]:mb-0"
        />
      </div>
    </div>
  );
};
