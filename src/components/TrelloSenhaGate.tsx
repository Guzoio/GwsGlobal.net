import React, { useState, useEffect } from 'react';
import { Lock, Eye, EyeOff, KeyRound, AlertCircle, Loader2, X } from 'lucide-react';
import { gerarHashSenha, verificarSenha } from '../utils/security';

// Hash SHA-256 padrão (mesmo esquema de salting de utils/security.ts) para a senha padrão solicitada (0805)
export const TRELLO_HASH_PADRAO = '5b43b8fa76cc0da01e6043d428cc448217c190b84cf44e44563697ac7efad8ef';

interface TrelloSenhaGateProps {
  senhaHashSalvo: string | null;
  carregando: boolean;
  onDesbloquear: () => void;
}

export const TrelloSenhaGate: React.FC<TrelloSenhaGateProps> = ({
  senhaHashSalvo,
  carregando,
  onDesbloquear,
}) => {
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [processando, setProcessando] = useState(false);

  const hashEfetivo = senhaHashSalvo || TRELLO_HASH_PADRAO;

  useEffect(() => {
    setSenha('');
    setErro(null);
  }, [hashEfetivo]);

  if (carregando) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          Verificando acesso aos Quadros Trello...
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    const limpa = senha.trim();
    if (!limpa) {
      setErro('Digite a senha para entrar.');
      return;
    }

    setProcessando(true);
    try {
      const valida = await verificarSenha(limpa, hashEfetivo);
      if (!valida) {
        setErro('Senha incorreta. Tente novamente.');
        return;
      }
      onDesbloquear();
    } catch {
      setErro('Erro ao validar a senha. Tente novamente.');
    } finally {
      setProcessando(false);
    }
  };

  return (
    <div className="min-h-[64vh] flex items-center justify-center px-3 py-8">
      <div className="w-full max-w-sm rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-lg overflow-hidden">
        <div className="h-1.5 w-full bg-[#0F2C59] dark:bg-blue-600" />
        <div className="p-6 space-y-5">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-lg mx-auto flex items-center justify-center bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#0F2C59] dark:text-blue-400">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Quadros Trello protegidos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Digite a senha para acessar os quadros.
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Senha de acesso
              </label>
              <div className="relative">
                <input
                  type={mostrarSenha ? 'text' : 'password'}
                  autoFocus
                  autoComplete="current-password"
                  value={senha}
                  onChange={(e) => {
                    setSenha(e.target.value);
                    if (erro) setErro(null);
                  }}
                  placeholder="Digite a senha..."
                  className="w-full pl-3 pr-10 py-2 text-sm rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/30 dark:focus:ring-blue-500/40 focus:border-[#0F2C59] dark:focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  tabIndex={-1}
                  title={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {mostrarSenha ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {erro && (
              <div className="flex items-start gap-2 px-3 py-2 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{erro}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={processando || !senha.trim()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-xs font-semibold bg-[#0F2C59] dark:bg-blue-600 text-white hover:opacity-95 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              {processando && <Loader2 className="w-4 h-4 animate-spin" />}
              Entrar nos quadros
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

interface TrelloAlterarSenhaModalProps {
  senhaHashAtual: string;
  onSalvarNovaSenha: (novoHash: string) => Promise<void>;
  onFechar: () => void;
}

export const TrelloAlterarSenhaModal: React.FC<TrelloAlterarSenhaModalProps> = ({
  senhaHashAtual,
  onSalvarNovaSenha,
  onFechar,
}) => {
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [mostrar, setMostrar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onFechar]);

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (!senhaAtual.trim()) {
      setErro('Informe a senha atual.');
      return;
    }
    if (novaSenha.trim().length < 4) {
      setErro('A nova senha deve ter pelo menos 4 caracteres.');
      return;
    }
    if (novaSenha.trim() !== confirmar.trim()) {
      setErro('A confirmação não coincide com a nova senha.');
      return;
    }

    setSalvando(true);
    try {
      const ok = await verificarSenha(senhaAtual.trim(), senhaHashAtual);
      if (!ok) {
        setErro('Senha atual incorreta.');
        return;
      }
      const novoHash = await gerarHashSenha(novaSenha.trim());
      await onSalvarNovaSenha(novoHash);
      onFechar();
    } catch {
      setErro('Erro ao atualizar senha na nuvem.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onFechar();
      }}
    >
      <div className="w-full max-w-sm rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
            <KeyRound className="w-4 h-4 text-[#0F2C59] dark:text-blue-400" />
            Alterar senha do Trello
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSalvar(e)} className="p-4 space-y-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Senha atual
            </label>
            <div className="relative">
              <input
                type={mostrar ? 'text' : 'password'}
                autoFocus
                value={senhaAtual}
                onChange={(e) => setSenhaAtual(e.target.value)}
                className="w-full pl-3 pr-9 py-2 text-xs rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/30 dark:focus:ring-blue-500/40"
              />
              <button
                type="button"
                onClick={() => setMostrar((p) => !p)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                {mostrar ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Nova senha
            </label>
            <input
              type={mostrar ? 'text' : 'password'}
              value={novaSenha}
              onChange={(e) => setNovaSenha(e.target.value)}
              placeholder="Mínimo 4 caracteres"
              className="w-full px-3 py-2 text-xs rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/30 dark:focus:ring-blue-500/40"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
              Confirmar nova senha
            </label>
            <input
              type={mostrar ? 'text' : 'password'}
              value={confirmar}
              onChange={(e) => setConfirmar(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F2C59]/30 dark:focus:ring-blue-500/40"
            />
          </div>

          {erro && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{erro}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onFechar}
              className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F2C59] dark:bg-blue-600 text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              {salvando && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Salvar senha
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
