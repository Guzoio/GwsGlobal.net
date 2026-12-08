import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  FileText,
  FileDown,
  Printer,
  Copy,
  Check,
  Building2,
  Calendar,
  Sparkles,
  ShieldCheck,
  ChevronDown,
  Info,
  SlidersHorizontal,
  CheckCircle2,
  Scale,
  Award,
  Users,
  AlertTriangle,
  FileCheck,
  UserCheck,
} from 'lucide-react';
import {
  Licitacao,
  PapelTimbradoConfig,
  Cobranca,
  ItemLicitacao,
  ContatoPrefeitura,
} from '../types';
import {
  TipoNovaDeclaracao,
  DadosNovaDeclaracao,
  obterConfigDeclaracao,
  construirTextoDeclaracao,
  gerarNovaDeclaracaoPdf,
  baixarBlobDeclaracao,
  formatarDataPorExtensoPt,
} from '../utils/novasDeclaracoesPdf';
import { LogoGwsGlobal } from './LogoGwsGlobal';

interface ModalNovasDeclaracoesProps {
  aberto: boolean;
  onFechar: () => void;
  tipoInicial?: TipoNovaDeclaracao;
  licitacoes: Licitacao[];
  licitacaoInicial?: Licitacao | null;
  timbrado: PapelTimbradoConfig;
  cobrancas?: Cobranca[];
  itens?: ItemLicitacao[];
  contatos?: ContatoPrefeitura[];
}

const ABAS_DECLARACOES: {
  tipo: TipoNovaDeclaracao;
  label: string;
  badge: string;
  icone: React.ElementType;
}[] = [
  {
    tipo: 'me_epp',
    label: 'Enquadramento ME/EPP',
    badge: 'LC 123/06',
    icone: Award,
  },
  {
    tipo: 'habilitacao',
    label: 'Cumprimento de Habilitação',
    badge: 'Requisitos',
    icone: ShieldCheck,
  },
  {
    tipo: 'fatos_impeditivos',
    label: 'Inexistência Fatos Impeditivos',
    badge: 'Supervenientes',
    icone: Scale,
  },
  {
    tipo: 'trabalho_infantil',
    label: 'Não Emprego de Menor',
    badge: 'CF Art. 7º XXXIII',
    icone: Users,
  },
  {
    tipo: 'responsabilidade',
    label: 'Declaração de Responsabilidade',
    badge: 'Anexo V • Sujeição & ME',
    icone: FileCheck,
  },
  {
    tipo: 'inexistencia_parentes',
    label: 'Inexistência de Parentes',
    badge: 'Quadro & Servidor Público',
    icone: Users,
  },
  {
    tipo: 'cadastro_responsavel',
    label: 'Cadastro do Responsável',
    badge: 'Legal & Preposto',
    icone: UserCheck,
  },
  {
    tipo: 'notificacao_extrajudicial',
    label: 'Notificação Extrajudicial',
    badge: 'Cobrança / NF',
    icone: AlertTriangle,
  },
];

function renderTextoComNegritoPreview(texto: string) {
  const partes = texto.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return partes.map((parte, idx) => {
    if (parte.startsWith('**') && parte.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-slate-950">
          {parte.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{parte}</React.Fragment>;
  });
}

function extrairMunicipioUfSugerido(
  orgao: string,
  uf?: string,
  contatos?: ContatoPrefeitura[],
  licId?: number
): string {
  const contatoMatch = (contatos || []).find(
    c =>
      (licId && Number(c.licitacaoId) === Number(licId)) ||
      (orgao && c.prefeitura?.trim().toLowerCase() === orgao.trim().toLowerCase())
  );
  if (contatoMatch?.cidadeUf?.trim()) {
    return contatoMatch.cidadeUf.trim();
  }
  const ufLimpo = (uf || '').trim().toUpperCase();
  const matchCidade = orgao.match(
    /(?:prefeitura\s+municipal\s+de|munic[íi]pio\s+de|c[âa]mara\s+municipal\s+de)\s+([A-Za-zÀ-ÿ\s'´`-]+)/i
  );
  if (matchCidade && matchCidade[1]) {
    const cidadeExtraida = matchCidade[1].replace(/\s*[-–/]\s*[A-Z]{2}$/i, '').trim();
    if (cidadeExtraida && ufLimpo) return `${cidadeExtraida}/${ufLimpo}`;
    if (cidadeExtraida) return cidadeExtraida;
  }
  return ufLimpo;
}

export const ModalNovasDeclaracoes: React.FC<ModalNovasDeclaracoesProps> = ({
  aberto,
  onFechar,
  tipoInicial = 'me_epp',
  licitacoes,
  licitacaoInicial,
  timbrado,
  cobrancas = [],
  itens = [],
  contatos = [],
}) => {
  const [tipoAtivo, setTipoAtivo] = useState<TipoNovaDeclaracao>(tipoInicial);
  const [licitacaoVinculadaId, setLicitacaoVinculadaId] = useState<number | ''>('');
  const [modalidade, setModalidade] = useState<string>('PREGÃO ELETRÔNICO');
  const [processoEdital, setProcessoEdital] = useState<string>('');
  const [orgaoPublico, setOrgaoPublico] = useState<string>('');
  const [comissaoLicitacao, setComissaoLicitacao] = useState<string>(
    'Comissão Municipal de Licitações'
  );
  const [objetoLicitacao, setObjetoLicitacao] = useState<string>('');
  const [dataEmissao, setDataEmissao] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [cidadeEmissao, setCidadeEmissao] = useState<string>(
    timbrado.cidadeEmissao || 'TIMOTEO - MG'
  );

  // Específicos para Anexos (Não Emprego de Menor / Declaração de Responsabilidade)
  const [numeroAnexo, setNumeroAnexo] = useState<string>('ANEXO VIII');
  const [ressalvaAprendiz, setRessalvaAprendiz] = useState<boolean>(true); // Padrão conforme imagem modelo

  // Qualificação do representante
  const [estadoCivil, setEstadoCivil] = useState<string>('solteiro');
  const [profissao, setProfissao] = useState<string>('empresário');
  const [orgaoExpedidorRg, setOrgaoExpedidorRg] = useState<string>('PC MG');

  // Campos específicos: Termo de Cadastro de Responsável Legal e Preposto
  const [cargoResponsavel, setCargoResponsavel] = useState<string>(
    timbrado.cargoRepresentante || 'Sócio-Administrador'
  );
  const [emailResponsavel, setEmailResponsavel] = useState<string>(timbrado.email || '');
  const [prepostoNome, setPrepostoNome] = useState<string>('');
  const [prepostoCpf, setPrepostoCpf] = useState<string>('');
  const [prepostoRg, setPrepostoRg] = useState<string>('');
  const [prepostoCargo, setPrepostoCargo] = useState<string>('Sócio-Administrador / Preposto');
  const [prepostoTelefone, setPrepostoTelefone] = useState<string>(timbrado.telefone || '');
  const [prepostoEmail, setPrepostoEmail] = useState<string>(timbrado.email || '');
  const [prepostoOrigemAssinatura, setPrepostoOrigemAssinatura] = useState<'socio1' | 'socio2' | 'nenhuma'>('socio1');

  // Campos específicos: Notificação Extrajudicial de Cobrança
  const [cobrancaVinculadaId, setCobrancaVinculadaId] = useState<string>('');
  const [secretariaResponsavel, setSecretariaResponsavel] = useState<string>('');
  const [municipioUfNotificacao, setMunicipioUfNotificacao] = useState<string>('');
  const [numeroNotaFiscal, setNumeroNotaFiscal] = useState<string>('');
  const [dataEmissaoNf, setDataEmissaoNf] = useState<string>('');
  const [valorNotaFiscal, setValorNotaFiscal] = useState<string>('');
  const [descricaoProdutoNotif, setDescricaoProdutoNotif] = useState<string>('');
  const [dataEntregaNotif, setDataEntregaNotif] = useState<string>('');
  const [processoAdministrativo, setProcessoAdministrativo] = useState<string>('');
  const [contratoOuAta, setContratoOuAta] = useState<string>('');
  const [empenhoOuAf, setEmpenhoOuAf] = useState<string>('');
  const [prazoRespostaNotif, setPrazoRespostaNotif] = useState<string>('5 dias úteis');
  const [camposFaltantesModal, setCamposFaltantesModal] = useState<string[] | null>(null);

  // Ajustes avançados e estados de UI
  const [mostrarAjusteManual, setMostrarAjusteManual] = useState<boolean>(false);
  const [textoEditado, setTextoEditado] = useState<string>('');
  const [modoEdicaoLivre, setModoEdicaoLivre] = useState<boolean>(false);
  const [gerandoPdf, setGerandoPdf] = useState<boolean>(false);
  const [copiado, setCopiado] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const printRef = useRef<HTMLDivElement>(null);

  // Atualiza tipo ativo quando tipoInicial mudar externamente
  useEffect(() => {
    if (tipoInicial) {
      setTipoAtivo(tipoInicial);
      if (tipoInicial === 'responsabilidade') {
        setNumeroAnexo('ANEXO V');
      } else if (tipoInicial === 'trabalho_infantil') {
        setNumeroAnexo('ANEXO VIII');
      }
    }
  }, [tipoInicial, aberto]);

  const preencherComCobranca = (cob: Cobranca) => {
    setCobrancaVinculadaId(String(cob.id));
    if (cob.prefeitura) setOrgaoPublico(cob.prefeitura);
    if (cob.processo) setProcessoEdital(cob.processo);
    if (cob.ordemFornecimento) setEmpenhoOuAf(cob.ordemFornecimento);
    if (cob.numeroNota) setNumeroNotaFiscal(cob.numeroNota);
    if (cob.dataEnvioNota) setDataEmissaoNf(cob.dataEnvioNota);
    if (cob.dataRealEntrega || cob.dataPrevisaoEntrega) {
      setDataEntregaNotif(cob.dataRealEntrega || cob.dataPrevisaoEntrega || '');
    }
    if (cob.produto) {
      const desc =
        cob.quantidade && cob.quantidade > 0
          ? `${cob.produto} (${cob.quantidade} un.)`
          : cob.produto;
      setDescricaoProdutoNotif(desc);
    }
    if (cob.valorNota && Number(cob.valorNota) > 0) {
      setValorNotaFiscal(
        Number(cob.valorNota).toLocaleString('pt-BR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      );
    }
    const licRelacionada =
      (cob.licitacaoId && licitacoes.find(l => Number(l.id) === Number(cob.licitacaoId))) ||
      licitacoes.find(
        l =>
          cob.prefeitura &&
          l.orgao.trim().toLowerCase() === cob.prefeitura.trim().toLowerCase()
      );
    if (licRelacionada) {
      setLicitacaoVinculadaId(Number(licRelacionada.id));
      if (licRelacionada.modalidade) setModalidade(licRelacionada.modalidade);
      const munSug = extrairMunicipioUfSugerido(
        licRelacionada.orgao,
        licRelacionada.uf,
        contatos,
        licRelacionada.id
      );
      if (munSug) setMunicipioUfNotificacao(munSug);
    } else if (cob.prefeitura) {
      const munSug = extrairMunicipioUfSugerido(cob.prefeitura, undefined, contatos);
      if (munSug) setMunicipioUfNotificacao(munSug);
    }
  };

  // Função para sincronizar campos com uma licitação selecionada
  const preencherComLicitacao = (lic: Licitacao) => {
    const mod = lic.modalidade?.trim() || 'PREGÃO ELETRÔNICO';
    setModalidade(mod);

    const numEdital = lic.processo_pregao || '';
    setProcessoEdital(numEdital);

    const orgao = lic.orgao || '';
    setOrgaoPublico(orgao);

    const licComObjeto = lic as unknown as { objeto?: string };
    if (licComObjeto.objeto) {
      setObjetoLicitacao(licComObjeto.objeto);
    }

    const munSug = extrairMunicipioUfSugerido(orgao, lic.uf, contatos, lic.id);
    setMunicipioUfNotificacao(munSug);

    // Verifica se há cobrança vinculada a esta licitação para alimentar NF/Produto/Valor/Entrega
    const cobMatch = cobrancas.find(
      c =>
        (c.licitacaoId && Number(c.licitacaoId) === Number(lic.id)) ||
        (numEdital && c.processo?.trim().toLowerCase() === numEdital.trim().toLowerCase()) ||
        (orgao && c.prefeitura?.trim().toLowerCase() === orgao.trim().toLowerCase())
    );

    if (cobMatch) {
      setCobrancaVinculadaId(String(cobMatch.id));
      setEmpenhoOuAf(cobMatch.ordemFornecimento || '');
      setNumeroNotaFiscal(cobMatch.numeroNota || '');
      setDataEmissaoNf(cobMatch.dataEnvioNota || '');
      setDataEntregaNotif(cobMatch.dataRealEntrega || cobMatch.dataPrevisaoEntrega || '');
      setDescricaoProdutoNotif(
        cobMatch.produto
          ? cobMatch.quantidade && cobMatch.quantidade > 0
            ? `${cobMatch.produto} (${cobMatch.quantidade} un.)`
            : cobMatch.produto
          : ''
      );
      setValorNotaFiscal(
        cobMatch.valorNota && Number(cobMatch.valorNota) > 0
          ? Number(cobMatch.valorNota).toLocaleString('pt-BR', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })
          : ''
      );
      return;
    }

    setCobrancaVinculadaId('');
    setEmpenhoOuAf('');
    setNumeroNotaFiscal('');
    setDataEmissaoNf('');
    setDataEntregaNotif('');

    // Se não houver cobrança vinculada, busca produtos e valor estimado nos itens da licitação
    const itensDaLic = itens.filter(i => Number(i.licitacao_id) === Number(lic.id));
    const itensGanhos = itensDaLic.filter(i => Number(i.valor_ganho) > 0);
    const itensRef =
      itensGanhos.length > 0
        ? itensGanhos
        : itensDaLic.filter(i => i.selecionado !== false);

    if (itensRef.length > 0) {
      const resumoProdutos = itensRef
        .slice(0, 3)
        .map(i => `${i.descricao_curta}${i.quantidade ? ` (${i.quantidade} un.)` : ''}`)
        .join(', ');
      const sufixoMais = itensRef.length > 3 ? ` e mais ${itensRef.length - 3} item(ns)` : '';
      setDescricaoProdutoNotif(`${resumoProdutos}${sufixoMais}`);

      const somaValor = itensRef.reduce((acc, i) => {
        const unit =
          Number(i.valor_ganho) > 0
            ? Number(i.valor_ganho)
            : Number(i.valor_unitario) || 0;
        const qtd = Number(i.quantidade) || 1;
        return acc + unit * qtd;
      }, 0);
      setValorNotaFiscal(
        somaValor > 0
          ? somaValor.toLocaleString('pt-BR', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })
          : ''
      );
    } else {
      setDescricaoProdutoNotif('');
      setValorNotaFiscal('');
    }
  };

  // Carrega licitação inicial ou a primeira disponível
  useEffect(() => {
    if (!aberto) {
      setCamposFaltantesModal(null);
      return;
    }

    const lic =
      licitacaoInicial ||
      (licitacoes.length > 0 ? licitacoes[0] : null);

    if (lic) {
      setLicitacaoVinculadaId(Number(lic.id));
      preencherComLicitacao(lic);
    } else {
      setLicitacaoVinculadaId('');
      setModalidade('PREGÃO ELETRÔNICO');
      setProcessoEdital('');
      setOrgaoPublico('');
      setObjetoLicitacao('');
      setMunicipioUfNotificacao('');
      setDescricaoProdutoNotif('');
      setValorNotaFiscal('');
    }

    // Sincroniza Responsável Legal e Preposto com os sócios configurados no Papel Timbrado
    setCargoResponsavel(timbrado.cargoRepresentante || 'Sócio-Administrador');
    setEmailResponsavel(timbrado.email || '');
    const temSocio2 = Boolean(timbrado.nomeRepresentante2?.trim());
    if (temSocio2) {
      setPrepostoNome(timbrado.nomeRepresentante2 || '');
      setPrepostoCpf(timbrado.cpfRepresentante2 || '');
      setPrepostoRg(timbrado.rgRepresentante2 || '');
      setPrepostoCargo(timbrado.cargoRepresentante2 || 'Sócio-Administrador / Preposto');
      setPrepostoOrigemAssinatura('socio2');
    } else {
      setPrepostoNome(timbrado.nomeRepresentante || '');
      setPrepostoCpf(timbrado.cpfRepresentante || '');
      setPrepostoRg(timbrado.rgRepresentante || '');
      setPrepostoCargo('Sócio-Administrador / Preposto');
      setPrepostoOrigemAssinatura('socio1');
    }
    setPrepostoTelefone(timbrado.telefone || '');
    setPrepostoEmail(timbrado.email || '');
  }, [aberto, licitacaoInicial, licitacoes, timbrado]);

  const handleTrocarAba = (tipo: TipoNovaDeclaracao) => {
    setTipoAtivo(tipo);
    setCamposFaltantesModal(null);
    if (tipo === 'responsabilidade' && (!numeroAnexo || numeroAnexo === 'ANEXO VIII')) {
      setNumeroAnexo('ANEXO V');
    } else if (tipo === 'trabalho_infantil' && (!numeroAnexo || numeroAnexo === 'ANEXO V')) {
      setNumeroAnexo('ANEXO VIII');
    }
  };

  // Ao trocar de licitação no select
  const handleSelecionarLicitacao = (idStr: string) => {
    if (!idStr) {
      setLicitacaoVinculadaId('');
      return;
    }
    const numId = Number(idStr);
    setLicitacaoVinculadaId(numId);
    const lic = licitacoes.find(l => Number(l.id) === numId);
    if (lic) {
      preencherComLicitacao(lic);
    }
  };

  // Dados compilados para o gerador
  const dadosDeclaracao: DadosNovaDeclaracao = useMemo(() => {
    return {
      tipo: tipoAtivo,
      modalidade,
      processoEdital,
      orgaoPublico,
      comissaoLicitacao,
      objetoLicitacao,
      dataEmissao,
      cidadeEmissao,
      numeroAnexo,
      ressalvaAprendiz,
      estadoCivil,
      profissao,
      orgaoExpedidorRg,
      cargoResponsavel,
      emailResponsavel,
      prepostoNome,
      prepostoCpf,
      prepostoRg,
      prepostoCargo,
      prepostoTelefone,
      prepostoEmail,
      prepostoOrigemAssinatura,
      secretariaResponsavel,
      municipioUfNotificacao,
      numeroNotaFiscal,
      dataEmissaoNf,
      valorNotaFiscal,
      descricaoProdutoNotif,
      dataEntregaNotif,
      processoAdministrativo,
      contratoOuAta,
      empenhoOuAf,
      prazoRespostaNotif,
      textoPersonalizado: modoEdicaoLivre && textoEditado.trim() ? textoEditado : undefined,
    };
  }, [
    tipoAtivo,
    modalidade,
    processoEdital,
    orgaoPublico,
    comissaoLicitacao,
    objetoLicitacao,
    dataEmissao,
    cidadeEmissao,
    numeroAnexo,
    ressalvaAprendiz,
    estadoCivil,
    profissao,
    orgaoExpedidorRg,
    cargoResponsavel,
    emailResponsavel,
    prepostoNome,
    prepostoCpf,
    prepostoRg,
    prepostoCargo,
    prepostoTelefone,
    prepostoEmail,
    prepostoOrigemAssinatura,
    secretariaResponsavel,
    municipioUfNotificacao,
    numeroNotaFiscal,
    dataEmissaoNf,
    valorNotaFiscal,
    descricaoProdutoNotif,
    dataEntregaNotif,
    processoAdministrativo,
    contratoOuAta,
    empenhoOuAf,
    prazoRespostaNotif,
    modoEdicaoLivre,
    textoEditado,
  ]);

  const configAtiva = useMemo(() => obterConfigDeclaracao(tipoAtivo), [tipoAtivo]);
  const textoCompilado = useMemo(
    () => construirTextoDeclaracao(tipoAtivo, dadosDeclaracao, timbrado),
    [tipoAtivo, dadosDeclaracao, timbrado]
  );

  const camposFaltantesNotificacao = useMemo(() => {
    if (tipoAtivo !== 'notificacao_extrajudicial') return [];
    const faltantes: string[] = [];
    if (!orgaoPublico.trim()) faltantes.push('orgaoPublico');
    if (!processoEdital.trim()) faltantes.push('processoEdital');
    if (!secretariaResponsavel.trim()) faltantes.push('secretariaResponsavel');
    if (!municipioUfNotificacao.trim()) faltantes.push('municipioUfNotificacao');
    if (!numeroNotaFiscal.trim()) faltantes.push('numeroNotaFiscal');
    if (!dataEmissaoNf.trim()) faltantes.push('dataEmissaoNf');
    if (!valorNotaFiscal.trim()) faltantes.push('valorNotaFiscal');
    if (!descricaoProdutoNotif.trim()) faltantes.push('descricaoProdutoNotif');
    if (!dataEntregaNotif.trim()) faltantes.push('dataEntregaNotif');
    return faltantes;
  }, [
    tipoAtivo,
    orgaoPublico,
    processoEdital,
    secretariaResponsavel,
    municipioUfNotificacao,
    numeroNotaFiscal,
    dataEmissaoNf,
    valorNotaFiscal,
    descricaoProdutoNotif,
    dataEntregaNotif,
  ]);

  // Inicializa o texto livre caso o usuário queira editar
  useEffect(() => {
    if (!modoEdicaoLivre) {
      setTextoEditado(textoCompilado.paragrafos.join('\n\n'));
    }
  }, [tipoAtivo, modoEdicaoLivre, textoCompilado]);

  if (!aberto) return null;

  const executarDownloadPdf = async () => {
    try {
      setGerandoPdf(true);
      setFeedback('Gerando documento em alta definição...');
      const blob = await gerarNovaDeclaracaoPdf(dadosDeclaracao, timbrado);
      const sanitizado = configAtiva.nomeMenu.toLowerCase().replace(/[^a-z0-9]/g, '_');
      const editalSanit = processoEdital ? `_${processoEdital.replace(/[^a-z0-9]/gi, '_')}` : '';
      const nomeArquivo = `${sanitizado}${editalSanit}_GWS_GLOBAL.pdf`;
      baixarBlobDeclaracao(blob, nomeArquivo);
      setFeedback('PDF gerado e baixado com sucesso!');
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      console.error('Erro ao gerar PDF da declaração:', err);
      setFeedback('Erro ao gerar PDF. Verifique os dados e tente novamente.');
    } finally {
      setGerandoPdf(false);
    }
  };

  // Handler para baixar o PDF (pede campos faltantes na Notificação Extrajudicial antes de gerar)
  const handleBaixarPdf = async () => {
    if (tipoAtivo === 'notificacao_extrajudicial' && camposFaltantesNotificacao.length > 0) {
      setCamposFaltantesModal(camposFaltantesNotificacao);
      return;
    }
    await executarDownloadPdf();
  };

  // Handler para imprimir diretamente a Folha A4
  const handleImprimir = () => {
    window.print();
  };

  // Handler para copiar o texto
  const handleCopiarTexto = () => {
    const titulo = configAtiva.tituloDoc;
    const dataExtenso = formatarDataPorExtensoPt(dataEmissao, cidadeEmissao);
    const rep = timbrado.nomeRepresentante || 'Gustavo Henrique Severino Pinto';

    let textoCompleto = '';
    if (tipoAtivo === 'notificacao_extrajudicial' && textoCompilado.notificacaoExtrajudicial) {
      const n = textoCompilado.notificacaoExtrajudicial;
      const tabelaTxt = n.tabelaIdentificacao
        .map(r => `${r.referencia}: ${r.identificacao}`)
        .join('\n');
      const corpoNotif =
        modoEdicaoLivre && textoEditado.trim()
          ? textoEditado
          : textoCompilado.paragrafos.join('\n\n');
      textoCompleto = `${titulo}\n\nÀ ${n.destinatarioOrgao}\nA/C ${n.destinatarioSecretaria} e do Setor Financeiro\n${n.destinatarioMunicipioUf}\n\nAssunto — Regularização de pagamento da Nota Fiscal nº ${n.assuntoNf}\n\n${tabelaTxt}\n\n${corpoNotif}\n\n${n.cidadeDataLinha}\n\nAtenciosamente,\n\n${n.nomeRepresentante}\n${n.razaoSocial}\nCNPJ nº ${n.cnpj}\n${n.contatoLinha}`;
    } else if (tipoAtivo === 'cadastro_responsavel' && textoCompilado.secoesCadastro) {
      const blocos = textoCompilado.secoesCadastro
        .map(s => `${s.titulo}\n${s.linhas.map(l => `${l.label} ${l.valor}`).join('\n')}`)
        .join('\n\n');
      const desig =
        modoEdicaoLivre && textoEditado.trim()
          ? textoEditado
          : textoCompilado.declaracaoDesignacao || '';
      const prepAss = textoCompilado.prepostoAssinaturaNome || prepostoNome || rep;
      textoCompleto = `${titulo}\n\n${blocos}\n\n4. DECLARAÇÃO DE DESIGNAÇÃO\n${desig}\n\n${dataExtenso}\n\n${rep}\nResponsável Legal / ${cargoResponsavel || 'Sócio-Administrador'}\n\n${prepAss}\nPreposto Designado (Ciente)`;
    } else {
      const corpo = modoEdicaoLivre && textoEditado.trim() ? textoEditado : textoCompilado.paragrafos.join('\n\n');
      const ressalva = textoCompilado.ressalvaTexto ? `\n\n${textoCompilado.ressalvaTexto}` : '';
      textoCompleto = `${titulo}\n\n${orgaoPublico ? `Órgão: ${orgaoPublico}\n` : ''}${
        processoEdital ? `Processo/Edital: ${modalidade} ${processoEdital}\n` : ''
      }\n${corpo}${ressalva}\n\n${dataExtenso}\n\n${rep}\n${timbrado.razaoSocial || 'GWS GLOBAL LIMITADA'}`;
    }

    navigator.clipboard.writeText(textoCompleto).then(() => {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    });
  };

  const dataPorExtenso = formatarDataPorExtensoPt(dataEmissao, cidadeEmissao);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-[#0F172A] text-slate-800 dark:text-slate-100 rounded-lg border border-slate-200 dark:border-slate-800 w-full max-w-6xl max-h-[96vh] flex flex-col overflow-hidden">
        {/* Cabeçalho do Modal */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-md bg-[#0F2C59] dark:bg-blue-600 text-white shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                  Declarações Oficiais da Empresa
                </h2>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-[#0F2C59] dark:text-blue-300 shrink-0">
                  Papel Timbrado Oficial
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Emissão conforme exigências editalícias, com timbre, dados do promotor e assinaturas cadastradas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onFechar}
              className="p-2 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Abas das 8 Declarações & Documentos Oficiais */}
        <div className="px-4 sm:px-6 pt-3 pb-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ABAS_DECLARACOES.map(item => {
              const Icone = item.icone;
              const ativa = tipoAtivo === item.tipo;
              return (
                <button
                  key={item.tipo}
                  type="button"
                  onClick={() => handleTrocarAba(item.tipo)}
                  className={`flex items-center gap-2 p-2 rounded-md border text-left transition-colors cursor-pointer ${
                    ativa
                      ? 'bg-[#0F2C59] dark:bg-blue-600 text-white border-[#0F2C59] dark:border-blue-600 font-semibold'
                      : 'bg-white dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <Icone
                    className={`w-3.5 h-3.5 shrink-0 ${
                      ativa ? 'text-white' : 'text-[#0F2C59] dark:text-blue-400'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] truncate font-bold leading-tight">{item.label}</div>
                    <div
                      className={`text-[9px] truncate ${
                        ativa ? 'text-blue-100' : 'text-slate-400 dark:text-slate-400'
                      }`}
                    >
                      {item.badge}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Feedback flutuante / informativo */}
        {feedback && (
          <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{feedback}</span>
            </div>
            <button
              onClick={() => setFeedback(null)}
              className="text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {/* Corpo: Painel de Parâmetros à esquerda e Pré-visualização da Folha A4 à direita */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Coluna Esquerda: Parâmetros do Processo & Edição (4 colunas) */}
          <div className="lg:col-span-5 space-y-4">
            {/* Bloco 1: Vinculação com Licitação / Edital */}
            <div className="p-4 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <Building2 className="w-4 h-4 text-[#0F2C59] dark:text-blue-400" />
                  <span>Vincular com Licitação Salva</span>
                </div>
                <span className="text-[10px] text-slate-400">Preenchimento automático</span>
              </div>

              <select
                value={licitacaoVinculadaId}
                onChange={e => handleSelecionarLicitacao(e.target.value)}
                className="w-full text-xs p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 cursor-pointer"
              >
                <option value="">-- Preenchimento Manual Livre --</option>
                {licitacoes.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.processo_pregao || 'Processo s/n'} • {l.orgao || 'Órgão s/n'}
                  </option>
                ))}
              </select>
            </div>

            {/* Bloco 2: Dados do Promotor e Processo (solicitados pelo usuário) */}
            <div className="p-4 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center justify-between">
                <span>Dados do Edital & Promotor</span>
                <span className="text-[10px] font-normal lowercase text-[#0F2C59] dark:text-blue-400">
                  aparece no cabeçalho e texto
                </span>
              </div>

              <div className="space-y-2">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                    Órgão / Prefeitura / Promotor da Licitação
                  </label>
                  <input
                    type="text"
                    value={orgaoPublico}
                    onChange={e => setOrgaoPublico(e.target.value)}
                    placeholder="Ex: PREFEITURA MUNICIPAL DE MOREIRA SALES - PR"
                    className="w-full text-xs p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                      Modalidade
                    </label>
                    <input
                      type="text"
                      value={modalidade}
                      onChange={e => setModalidade(e.target.value)}
                      placeholder="PREGÃO ELETRÔNICO"
                      className="w-full text-xs p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                      Número do Edital / Processo
                    </label>
                    <input
                      type="text"
                      value={processoEdital}
                      onChange={e => setProcessoEdital(e.target.value)}
                      placeholder="Nº 26/2026"
                      className="w-full text-xs p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                      Data da Declaração
                    </label>
                    <input
                      type="date"
                      value={dataEmissao}
                      onChange={e => setDataEmissao(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                      Cidade e UF
                    </label>
                    <input
                      type="text"
                      value={cidadeEmissao}
                      onChange={e => setCidadeEmissao(e.target.value)}
                      placeholder="TIMOTEO - MG"
                      className="w-full text-xs p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Bloco 3: Opções específicas de Não Emprego de Menor */}
            {tipoAtivo === 'trabalho_infantil' && (
              <div className="p-4 rounded-md border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/20 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0F2C59] dark:text-blue-300">
                  <Users className="w-4 h-4 text-[#0F2C59] dark:text-blue-400" />
                  <span>Opções de Menor Aprendiz & Anexo</span>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                      Título do Anexo no Topo
                    </label>
                    <input
                      type="text"
                      value={numeroAnexo}
                      onChange={e => setNumeroAnexo(e.target.value)}
                      placeholder="Ex: ANEXO VIII"
                      className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={ressalvaAprendiz}
                      onChange={e => setRessalvaAprendiz(e.target.checked)}
                      className="w-4 h-4 mt-0.5 rounded text-blue-600 focus:outline-hidden border-slate-300"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-200 block">
                        Assinalar ressalva de Menor Aprendiz com ( X )
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Marca a cláusula &quot;emprega menor, a partir de quatorze anos, na condição de aprendiz&quot;
                      </span>
                    </div>
                  </label>
                </div>
              </div>
            )}

            {/* Bloco 3.1: Opções específicas de Declaração de Responsabilidade (Anexo V) */}
            {tipoAtivo === 'responsabilidade' && (
              <div className="p-4 rounded-md border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/20 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0F2C59] dark:text-blue-300">
                  <FileCheck className="w-4 h-4 text-[#0F2C59] dark:text-blue-400" />
                  <span>Configurações do Anexo V (Responsabilidade)</span>
                </div>

                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                        Título do Anexo no Topo
                      </label>
                      <input
                        type="text"
                        value={numeroAnexo}
                        onChange={e => setNumeroAnexo(e.target.value)}
                        placeholder="Ex: ANEXO V"
                        className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                        Comissão de Licitações
                      </label>
                      <input
                        type="text"
                        value={comissaoLicitacao}
                        onChange={e => setComissaoLicitacao(e.target.value)}
                        placeholder="Ex: Comissão Municipal de Licitações"
                        className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                      Objeto do Edital (Cláusula 2)
                    </label>
                    <textarea
                      rows={2}
                      value={objetoLicitacao}
                      onChange={e => setObjetoLicitacao(e.target.value)}
                      placeholder="Ex: AQUISIÇÃO DE MATERIAIS ESPORTIVOS, UNIFORMES E EQUIPAMENTOS..."
                      className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Bloco 3.2: Opções específicas do Cadastro do Responsável Legal e Preposto */}
            {tipoAtivo === 'cadastro_responsavel' && (
              <div className="p-4 rounded-md border border-teal-200 dark:border-teal-800/60 bg-teal-50 dark:bg-teal-950/20 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-teal-900 dark:text-teal-300">
                    <UserCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>Responsável Legal & Preposto</span>
                  </div>
                  <div className="flex items-center gap-1 flex-wrap justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setPrepostoNome(timbrado.nomeRepresentante || '');
                        setPrepostoCpf(timbrado.cpfRepresentante || '');
                        setPrepostoRg(timbrado.rgRepresentante || '');
                        setPrepostoCargo(timbrado.cargoRepresentante || 'Sócio-Administrador / Preposto');
                        setPrepostoTelefone(timbrado.telefone || '');
                        setPrepostoEmail(timbrado.email || '');
                        setPrepostoOrigemAssinatura('socio1');
                      }}
                      className={`text-[10px] px-2 py-0.5 rounded font-semibold cursor-pointer transition-colors ${
                        prepostoOrigemAssinatura === 'socio1'
                          ? 'bg-teal-600 text-white'
                          : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      1º Sócio
                    </button>
                    {timbrado.nomeRepresentante2?.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          setPrepostoNome(timbrado.nomeRepresentante2 || '');
                          setPrepostoCpf(timbrado.cpfRepresentante2 || '');
                          setPrepostoRg(timbrado.rgRepresentante2 || '');
                          setPrepostoCargo(timbrado.cargoRepresentante2 || 'Sócio-Administrador / Preposto');
                          setPrepostoTelefone(timbrado.telefone || '');
                          setPrepostoEmail(timbrado.email || '');
                          setPrepostoOrigemAssinatura('socio2');
                        }}
                        className={`text-[10px] px-2 py-0.5 rounded font-semibold cursor-pointer transition-colors ${
                          prepostoOrigemAssinatura === 'socio2'
                            ? 'bg-teal-600 text-white'
                            : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        2º Sócio
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPrepostoOrigemAssinatura('nenhuma');
                      }}
                      className={`text-[10px] px-2 py-0.5 rounded font-semibold cursor-pointer transition-colors ${
                        prepostoOrigemAssinatura === 'nenhuma'
                          ? 'bg-teal-600 text-white'
                          : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      Outro Preposto
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                      Cargo do Responsável Legal
                    </label>
                    <input
                      type="text"
                      value={cargoResponsavel}
                      onChange={e => setCargoResponsavel(e.target.value)}
                      placeholder="Sócio-Administrador"
                      className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-teal-600 dark:focus:border-teal-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                      E-mail do Responsável Legal
                    </label>
                    <input
                      type="email"
                      value={emailResponsavel}
                      onChange={e => setEmailResponsavel(e.target.value)}
                      placeholder="email@empresa.com"
                      className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-teal-600 dark:focus:border-teal-500"
                    />
                  </div>
                </div>

                <div className="border-t border-teal-200 dark:border-teal-800/50 pt-2.5 space-y-2">
                  <div className="text-[11px] font-bold text-teal-800 dark:text-teal-300">
                    Dados do Preposto Designado
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 block mb-0.5">
                      Nome Completo do Preposto
                    </label>
                    <input
                      type="text"
                      value={prepostoNome}
                      onChange={e => setPrepostoNome(e.target.value)}
                      placeholder="Nome completo"
                      className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-teal-600 dark:focus:border-teal-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 block mb-0.5">
                        CPF do Preposto
                      </label>
                      <input
                        type="text"
                        value={prepostoCpf}
                        onChange={e => setPrepostoCpf(e.target.value)}
                        placeholder="000.000.000-00"
                        className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-mono focus:outline-hidden focus:border-teal-600 dark:focus:border-teal-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 block mb-0.5">
                        RG / Órgão Emissor
                      </label>
                      <input
                        type="text"
                        value={prepostoRg}
                        onChange={e => setPrepostoRg(e.target.value)}
                        placeholder="00.000.000 / PC MG"
                        className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-mono focus:outline-hidden focus:border-teal-600 dark:focus:border-teal-500"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 block mb-0.5">
                        Cargo / Função
                      </label>
                      <input
                        type="text"
                        value={prepostoCargo}
                        onChange={e => setPrepostoCargo(e.target.value)}
                        placeholder="Preposto"
                        className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-teal-600 dark:focus:border-teal-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 block mb-0.5">
                        Telefone / WhatsApp
                      </label>
                      <input
                        type="text"
                        value={prepostoTelefone}
                        onChange={e => setPrepostoTelefone(e.target.value)}
                        placeholder="(31) 99999-9999"
                        className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-mono focus:outline-hidden focus:border-teal-600 dark:focus:border-teal-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 block mb-0.5">
                      E-mail do Preposto
                    </label>
                    <input
                      type="email"
                      value={prepostoEmail}
                      onChange={e => setPrepostoEmail(e.target.value)}
                      placeholder="preposto@empresa.com"
                      className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-teal-600 dark:focus:border-teal-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Bloco 3.3: Opções específicas da Notificação Extrajudicial de Cobrança */}
            {tipoAtivo === 'notificacao_extrajudicial' && (
              <div className="p-4 rounded-md border border-rose-200 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/20 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-900 dark:text-rose-200">
                    <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span>Dados da Notificação Extrajudicial</span>
                  </div>
                  {camposFaltantesNotificacao.length > 0 ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-700">
                      {camposFaltantesNotificacao.length} campo(s) pendente(s)
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-700">
                      Tudo preenchido
                    </span>
                  )}
                </div>

                {cobrancas.length > 0 && (
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                      Puxar Automaticamente de Cobrança Cadastrada (Opcional)
                    </label>
                    <select
                      value={cobrancaVinculadaId}
                      onChange={e => {
                        const val = e.target.value;
                        setCobrancaVinculadaId(val);
                        const cob = cobrancas.find(c => String(c.id) === val);
                        if (cob) preencherComCobranca(cob);
                      }}
                      className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-rose-600 cursor-pointer"
                    >
                      <option value="">-- Selecionar Cobrança / NF Salva --</option>
                      {cobrancas.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.numeroNota ? `NF ${c.numeroNota} • ` : ''}
                          {c.prefeitura} • R$ {(Number(c.valorNota) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-between mb-1">
                      <span>Secretaria Responsável (A/C)</span>
                      {!secretariaResponsavel.trim() && (
                        <span className="text-[9px] text-amber-700 dark:text-amber-300 font-bold">Preencher</span>
                      )}
                    </label>
                    <input
                      type="text"
                      value={secretariaResponsavel}
                      onChange={e => setSecretariaResponsavel(e.target.value)}
                      placeholder="Ex: Secretaria de Fazenda / Administração"
                      className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-rose-600"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-between mb-1">
                      <span>Município / UF do Órgão</span>
                      {!municipioUfNotificacao.trim() && (
                        <span className="text-[9px] text-amber-700 dark:text-amber-300 font-bold">Preencher</span>
                      )}
                    </label>
                    <input
                      type="text"
                      value={municipioUfNotificacao}
                      onChange={e => setMunicipioUfNotificacao(e.target.value)}
                      placeholder="Ex: Moreira Sales / PR"
                      className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-rose-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-between mb-1">
                      <span>Nº Nota Fiscal</span>
                      {!numeroNotaFiscal.trim() && (
                        <span className="text-[9px] text-amber-700 dark:text-amber-300 font-bold">*</span>
                      )}
                    </label>
                    <input
                      type="text"
                      value={numeroNotaFiscal}
                      onChange={e => setNumeroNotaFiscal(e.target.value)}
                      placeholder="Ex: 000125"
                      className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-mono focus:outline-hidden focus:border-rose-600"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-between mb-1">
                      <span>Emissão da NF</span>
                      {!dataEmissaoNf.trim() && (
                        <span className="text-[9px] text-amber-700 dark:text-amber-300 font-bold">*</span>
                      )}
                    </label>
                    <input
                      type="date"
                      value={dataEmissaoNf}
                      onChange={e => setDataEmissaoNf(e.target.value)}
                      className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-rose-600"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-between mb-1">
                      <span>Valor (R$)</span>
                      {!valorNotaFiscal.trim() && (
                        <span className="text-[9px] text-amber-700 dark:text-amber-300 font-bold">*</span>
                      )}
                    </label>
                    <input
                      type="text"
                      value={valorNotaFiscal}
                      onChange={e => setValorNotaFiscal(e.target.value)}
                      placeholder="Ex: 4.850,00"
                      className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 font-mono focus:outline-hidden focus:border-rose-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-between mb-1">
                      <span>Data da Entrega</span>
                      {!dataEntregaNotif.trim() && (
                        <span className="text-[9px] text-amber-700 dark:text-amber-300 font-bold">*</span>
                      )}
                    </label>
                    <input
                      type="date"
                      value={dataEntregaNotif}
                      onChange={e => setDataEntregaNotif(e.target.value)}
                      className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-rose-600"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                      Prazo Formal de Resposta
                    </label>
                    <input
                      type="text"
                      value={prazoRespostaNotif}
                      onChange={e => setPrazoRespostaNotif(e.target.value)}
                      placeholder="5 dias úteis"
                      className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-rose-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-between mb-1">
                    <span>Descrição do Produto / Fornecimento</span>
                    {!descricaoProdutoNotif.trim() && (
                      <span className="text-[9px] text-amber-700 dark:text-amber-300 font-bold">Preencher</span>
                    )}
                  </label>
                  <textarea
                    rows={2}
                    value={descricaoProdutoNotif}
                    onChange={e => setDescricaoProdutoNotif(e.target.value)}
                    placeholder="Ex: Equipamentos de informática conforme itens entregues"
                    className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-rose-600"
                  />
                </div>

                <div className="pt-2 border-t border-rose-200/80 dark:border-rose-800/50 space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Identificação Complementar (Opcional)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={processoAdministrativo}
                      onChange={e => setProcessoAdministrativo(e.target.value)}
                      placeholder="Proc. Adm. (opcional)"
                      className="w-full text-[11px] p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-rose-600"
                    />
                    <input
                      type="text"
                      value={contratoOuAta}
                      onChange={e => setContratoOuAta(e.target.value)}
                      placeholder="Contrato / Ata (opcional)"
                      className="w-full text-[11px] p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-rose-600"
                    />
                    <input
                      type="text"
                      value={empenhoOuAf}
                      onChange={e => setEmpenhoOuAf(e.target.value)}
                      placeholder="Empenho / AF (opcional)"
                      className="w-full text-[11px] p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-rose-600"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Bloco 4: Sanfona de Ajuste Manual de Qualificação */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
              <button
                type="button"
                onClick={() => setMostrarAjusteManual(prev => !prev)}
                className="w-full flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#0F2C59] dark:text-blue-400" />
                  <span>Personalizar Qualificação & Texto Livre</span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    mostrarAjusteManual ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {mostrarAjusteManual && (
                <div className="p-4 space-y-3 bg-white dark:bg-slate-900/40 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                        Estado Civil
                      </label>
                      <input
                        type="text"
                        value={estadoCivil}
                        onChange={e => setEstadoCivil(e.target.value)}
                        className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                        Profissão
                      </label>
                      <input
                        type="text"
                        value={profissao}
                        onChange={e => setProfissao(e.target.value)}
                        className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                        Órgão RG
                      </label>
                      <input
                        type="text"
                        value={orgaoExpedidorRg}
                        onChange={e => setOrgaoExpedidorRg(e.target.value)}
                        className="w-full text-xs p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="pt-2">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        Edição Direta do Texto Legal:
                      </label>
                      <label className="flex items-center gap-1.5 text-[10px] text-[#0F2C59] dark:text-blue-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={modoEdicaoLivre}
                          onChange={e => setModoEdicaoLivre(e.target.checked)}
                          className="w-3.5 h-3.5 rounded text-blue-600 focus:outline-hidden"
                        />
                        <span>Habilitar edição livre</span>
                      </label>
                    </div>

                    {modoEdicaoLivre ? (
                      <textarea
                        rows={6}
                        value={textoEditado}
                        onChange={e => setTextoEditado(e.target.value)}
                        className="w-full text-xs p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 leading-relaxed font-mono focus:outline-hidden focus:border-[#0F2C59] dark:focus:border-blue-500"
                      />
                    ) : (
                      <p className="text-[11px] text-slate-400 italic">
                        O texto legal é gerado de acordo com as imagens de referência dos anexos. Marque &quot;Habilitar edição livre&quot; caso precise alterar alguma cláusula específica.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Ações Rápidas na coluna lateral */}
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={handleBaixarPdf}
                disabled={gerandoPdf}
                className="w-full py-2.5 px-4 rounded-md bg-[#0F2C59] hover:bg-[#163C78] dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                <FileDown className="w-4 h-4" />
                <span>{gerandoPdf ? 'Gerando Documento...' : 'Gerar e Baixar PDF Oficial'}</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleImprimir}
                  className="py-2 px-3 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-slate-500" />
                  <span>Imprimir Folha</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopiarTexto}
                  className="py-2 px-3 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {copiado ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" />
                      <span className="text-emerald-600 font-bold">Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-slate-500" />
                      <span>Copiar Texto</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Coluna Direita: Folha A4 Realística (7 colunas) */}
          <div className="lg:col-span-7 flex flex-col items-center">
            <div className="w-full flex items-center justify-between pb-2 px-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#0F2C59] dark:text-blue-400" />
                Pré-visualização da Folha A4 Timbrada
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                Padrão A4 • Papel Timbrado Oficial
              </span>
            </div>

            {/* Container da Folha A4 */}
            <div className="w-full overflow-x-auto pb-4 flex justify-center">
              <div
                ref={printRef}
                className="manter-branco w-[210mm] min-h-[297mm] bg-white text-slate-900 p-[20mm] relative flex flex-col justify-between font-sans border border-slate-300 select-text"
                style={{
                  boxSizing: 'border-box',
                }}
              >
                {/* Marca d'água no centro da folha */}
                <div
                  className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-10 select-none z-0"
                  aria-hidden="true"
                >
                  <div className="w-72 h-72 rounded-full border-[10px] border-[#0F2C59] flex flex-col items-center justify-center">
                    <span className="text-5xl font-black text-[#0F2C59]">GWS</span>
                    <span className="text-xl font-bold tracking-widest text-[#0F2C59] mt-1">
                      GLOBAL
                    </span>
                  </div>
                </div>

                {/* Topo da Folha: Cabeçalho Timbrado */}
                <div className="relative z-10">
                  {timbrado.cabecalhoImagem && timbrado.cabecalhoImagem.startsWith('data:image') ? (
                    <div className="w-full mb-6">
                      <img
                        src={timbrado.cabecalhoImagem}
                        alt="Cabeçalho Timbrado"
                        className="w-full object-contain max-h-[35mm]"
                      />
                    </div>
                  ) : (
                    <div className="border-b border-slate-300 pb-4 mb-6 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <LogoGwsGlobal className="w-14 h-14" />
                        <div>
                          <div className="text-sm font-black text-[#0F2C59] uppercase tracking-wide">
                            {timbrado.razaoSocial || 'GWS GLOBAL LIMITADA'}
                          </div>
                          <div className="text-[11px] text-slate-600 font-mono">
                            CNPJ: {timbrado.cnpj || '53.080.207/0001-80'}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {timbrado.endereco || 'Rua Alpercata, Nº 261, Ana Malaquias'} •{' '}
                            {timbrado.cidadeEmissao || 'TIMOTEO - MG'}
                          </div>
                        </div>
                      </div>
                      <div className="text-right text-[10px] text-slate-500 font-medium">
                        <div>{timbrado.telefone || '(31) 98694-9588'}</div>
                        <div>{timbrado.email || 'gwsgloballimitada@gmail.com'}</div>
                      </div>
                    </div>
                  )}

                  {/* Identificação de Processo / Promotor (Pedido do Usuário - para declarações normais) */}
                  {(orgaoPublico || processoEdital) &&
                    tipoAtivo !== 'responsabilidade' &&
                    tipoAtivo !== 'notificacao_extrajudicial' && (
                    <div className="mb-6 p-2.5 rounded border border-slate-200 bg-slate-50/70 text-xs text-slate-800">
                      {processoEdital && (
                        <div className="font-bold text-[#0F2C59] text-xs">
                          {modalidade} {processoEdital.toUpperCase().startsWith('N') ? processoEdital : `Nº ${processoEdital}`}
                        </div>
                      )}
                      {orgaoPublico && (
                        <div className="font-bold text-slate-700 text-[11px] mt-0.5">
                          ÓRGÃO / PROMOTOR: {orgaoPublico.toUpperCase()}
                        </div>
                      )}
                    </div>
                  )}

                  {tipoAtivo === 'notificacao_extrajudicial' && textoCompilado.notificacaoExtrajudicial ? (
                    <div className="space-y-4 text-slate-900 font-sans text-[12px] leading-relaxed">
                      <h1 className="text-lg sm:text-xl font-bold uppercase text-slate-950 tracking-tight">
                        {configAtiva.tituloDoc}
                      </h1>

                      <div className="text-[12px] font-bold text-slate-800 leading-snug space-y-0.5">
                        <div>À {textoCompilado.notificacaoExtrajudicial.destinatarioOrgao}</div>
                        <div>
                          A/C {textoCompilado.notificacaoExtrajudicial.destinatarioSecretaria} e do Setor Financeiro
                        </div>
                        <div>{textoCompilado.notificacaoExtrajudicial.destinatarioMunicipioUf}</div>
                      </div>

                      <div className="text-[12px] font-bold text-slate-950 pt-1">
                        Assunto — Regularização de pagamento da Nota Fiscal nº{' '}
                        {textoCompilado.notificacaoExtrajudicial.assuntoNf}
                      </div>

                      {/* Tabela Referência | Identificação */}
                      <div className="pt-1 pb-2">
                        <table className="w-full border-collapse text-left text-[11.5px]">
                          <thead>
                            <tr className="border-b border-slate-400">
                              <th className="py-1.5 pr-3 font-bold text-slate-900 w-[48%]">Referência</th>
                              <th className="py-1.5 pl-2 font-bold text-slate-900">Identificação</th>
                            </tr>
                          </thead>
                          <tbody>
                            {textoCompilado.notificacaoExtrajudicial.tabelaIdentificacao.map((row, rIdx) => (
                              <tr key={rIdx} className="border-b border-slate-200">
                                <td className="py-2 pr-3 text-slate-700 align-top">{row.referencia}</td>
                                <td className="py-2 pl-2 text-slate-900 font-medium align-top">
                                  {row.identificacao}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {modoEdicaoLivre && textoEditado.trim() ? (
                        <div className="space-y-3 text-justify">
                          {textoEditado.split('\n\n').map((p, idx) => (
                            <p key={idx}>{renderTextoComNegritoPreview(p)}</p>
                          ))}
                        </div>
                      ) : (
                        <div className="space-y-3 text-[12px] text-slate-900 leading-relaxed">
                          <p>Prezados Senhores,</p>
                          <p>
                            {renderTextoComNegritoPreview(
                              textoCompilado.notificacaoExtrajudicial.paragrafoAberturaComMarcadores
                            )}
                          </p>
                          <p>
                            {renderTextoComNegritoPreview(
                              textoCompilado.notificacaoExtrajudicial.paragrafoEntregaComMarcadores
                            )}
                          </p>
                          <p>{textoCompilado.notificacaoExtrajudicial.introSolicitacao}</p>
                          <ol className="list-decimal pl-7 space-y-2">
                            {textoCompilado.notificacaoExtrajudicial.itensSolicitadosComMarcadores.map(
                              (itemTxt, iIdx) => (
                                <li key={iIdx}>{renderTextoComNegritoPreview(itemTxt)}</li>
                              )
                            )}
                          </ol>
                          <p>
                            {renderTextoComNegritoPreview(
                              textoCompilado.notificacaoExtrajudicial.paragrafoPrazoComMarcadores
                            )}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Anexo se houver (como Anexo V ou Anexo VIII) */}
                      {textoCompilado.anexoCabecalho && (
                        <div className="text-center font-bold text-sm tracking-wider text-black mb-3">
                          {textoCompilado.anexoCabecalho.toUpperCase()}
                        </div>
                      )}

                      {/* Título Oficial da Declaração */}
                      <div
                        className={`text-center font-black uppercase text-black tracking-tight leading-snug px-2 ${
                          tipoAtivo === 'responsabilidade'
                            ? 'text-[11px] sm:text-xs mb-3'
                            : 'text-sm sm:text-base mb-6'
                        }`}
                      >
                        {configAtiva.tituloDoc}
                      </div>

                      {/* Sub-bloco de Identificação para Declaração de Responsabilidade (conforme modelo Anexo V) */}
                      {tipoAtivo === 'responsabilidade' && textoCompilado.cabecalhoSubBloco && (
                        <div className="mb-4 text-xs font-bold text-slate-900 leading-tight">
                          {textoCompilado.cabecalhoSubBloco.orgao && (
                            <div>{textoCompilado.cabecalhoSubBloco.orgao}</div>
                          )}
                          {textoCompilado.cabecalhoSubBloco.comissao && (
                            <div>{textoCompilado.cabecalhoSubBloco.comissao}</div>
                          )}
                          {textoCompilado.cabecalhoSubBloco.processo && (
                            <div>{textoCompilado.cabecalhoSubBloco.processo}</div>
                          )}
                        </div>
                      )}

                      {/* Corpo Textual da Declaração */}
                      {tipoAtivo === 'cadastro_responsavel' && textoCompilado.secoesCadastro ? (
                        <div className="space-y-4 text-xs text-slate-900 font-sans">
                          {textoCompilado.secoesCadastro.map((secao, idx) => (
                            <div key={idx} className="space-y-1.5">
                              <div className="font-bold text-[#0F2C59] text-xs border-b border-slate-300 pb-0.5 uppercase tracking-wide">
                                {secao.titulo}
                              </div>
                              <div className="space-y-1 text-[11.5px] leading-snug">
                                {secao.linhas.map((linha, lIdx) => (
                                  <div key={lIdx} className="flex flex-wrap gap-1">
                                    <span className="font-bold text-slate-800">{linha.label}</span>
                                    <span className="text-slate-900">{linha.valor}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}

                          <div className="space-y-1.5 pt-1">
                            <div className="font-bold text-[#0F2C59] text-xs border-b border-slate-300 pb-0.5 uppercase tracking-wide">
                              4. DECLARAÇÃO DE DESIGNAÇÃO
                            </div>
                            <p className="font-serif text-[12px] leading-relaxed text-justify text-slate-900">
                              {modoEdicaoLivre && textoEditado.trim()
                                ? textoEditado
                                : textoCompilado.declaracaoDesignacao}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`text-justify text-slate-900 ${
                            tipoAtivo === 'responsabilidade'
                              ? 'space-y-2 text-[10px] sm:text-[11px] leading-snug'
                              : 'space-y-4 text-xs sm:text-[13px] leading-relaxed'
                          }`}
                        >
                          {(modoEdicaoLivre && textoEditado.trim()
                            ? textoEditado.split('\n\n')
                            : textoCompilado.paragrafos
                          ).map((p, idx) => {
                            const isBullet = p.startsWith('➤');
                            return (
                              <p
                                key={idx}
                                className={`font-serif ${
                                  isBullet
                                    ? 'pl-3 -indent-3 mb-2'
                                    : tipoAtivo === 'inexistencia_parentes'
                                    ? 'mb-2'
                                    : 'indent-8'
                                }`}
                              >
                                {p}
                              </p>
                            );
                          })}

                          {/* Bloco de Ressalva para Menor Aprendiz */}
                          {textoCompilado.ressalvaTexto && (
                            <div className="pt-3 font-serif pl-8 space-y-1">
                              <div className="font-bold text-slate-900 text-xs">
                                Ressalva: emprega menor, a partir de quatorze anos, na condição de aprendiz ( {ressalvaAprendiz ? 'X' : '   '} )
                              </div>
                              <div className="text-[11px] text-slate-600 italic">
                                (assinalar com &quot;x&quot; a ressalva acima, caso verdadeira)
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Base da Folha: Local, Data e Assinaturas */}
                {tipoAtivo === 'notificacao_extrajudicial' && textoCompilado.notificacaoExtrajudicial ? (
                  <div className="relative z-10 pt-5 mt-5">
                    <div className="font-bold text-[12px] text-slate-950 mb-4">
                      {textoCompilado.notificacaoExtrajudicial.cidadeDataLinha}
                    </div>
                    <div className="text-[12px] text-slate-900 mb-2">Atenciosamente,</div>
                    {timbrado.assinaturaImagem && timbrado.assinaturaImagem.startsWith('data:image') && (
                      <div className="h-14 flex items-end mb-1.5">
                        <img
                          src={timbrado.assinaturaImagem}
                          alt="Assinatura"
                          className="max-h-14 max-w-[190px] object-contain"
                        />
                      </div>
                    )}
                    <div className="text-[11.5px] font-bold text-slate-950 leading-snug space-y-0.5">
                      <div className="uppercase">
                        {textoCompilado.notificacaoExtrajudicial.nomeRepresentante}
                      </div>
                      <div>{textoCompilado.notificacaoExtrajudicial.razaoSocial}</div>
                      <div>CNPJ nº {textoCompilado.notificacaoExtrajudicial.cnpj}</div>
                      <div>{textoCompilado.notificacaoExtrajudicial.contatoLinha}</div>
                    </div>

                    {/* Rodapé Oficial */}
                    <div className="mt-6 pt-3 border-t border-slate-200 text-center text-[10px] text-slate-400">
                      {timbrado.rodapeImagem && timbrado.rodapeImagem.startsWith('data:image') ? (
                        <img
                          src={timbrado.rodapeImagem}
                          alt="Rodapé Timbrado"
                          className="w-full object-contain max-h-[18mm]"
                        />
                      ) : (
                        <span>
                          Documento emitido eletronicamente via Sistema GWS GLOBAL • CNPJ{' '}
                          {timbrado.cnpj || '53.080.207/0001-80'}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                <div
                  className={`relative z-10 pt-4 ${
                    tipoAtivo === 'responsabilidade' || tipoAtivo === 'cadastro_responsavel' ? 'mt-6' : 'mt-12'
                  }`}
                >
                  {/* Local e Datação */}
                  <div
                    className={`text-xs font-serif text-slate-900 ${
                      tipoAtivo === 'cadastro_responsavel' ? 'mb-5' : 'pl-8'
                    } ${
                      tipoAtivo === 'responsabilidade' ? 'mb-4' : tipoAtivo !== 'cadastro_responsavel' ? 'mb-8' : ''
                    }`}
                  >
                    {tipoAtivo === 'trabalho_infantil' ? '(Local e data) ' : ''}
                    {dataPorExtenso}
                  </div>

                  {/* Bloco de Assinatura Oficial com a Imagem configurada */}
                  {tipoAtivo === 'cadastro_responsavel' ? (
                    <div className="grid grid-cols-2 gap-6 items-end text-center">
                      {/* Assinatura Responsável Legal */}
                      <div className="flex flex-col items-center">
                        {timbrado.assinaturaImagem && timbrado.assinaturaImagem.startsWith('data:image') ? (
                          <div className="h-14 flex items-end justify-center mb-1">
                            <img
                              src={timbrado.assinaturaImagem}
                              alt="Assinatura Responsável Legal"
                              className="max-h-14 max-w-[170px] object-contain"
                            />
                          </div>
                        ) : (
                          <div className="h-12" />
                        )}
                        <div className="w-full max-w-[230px] border-t border-slate-900 pt-1.5">
                          <div className="text-[11px] font-bold text-slate-900 uppercase">
                            {timbrado.nomeRepresentante || 'Gustavo Henrique Severino Pinto'}
                          </div>
                          <div className="text-[10px] text-slate-600 font-sans">
                            Responsável Legal / {cargoResponsavel || timbrado.cargoRepresentante || 'Sócio-Administrador'}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            CPF: {timbrado.cpfRepresentante || '020.313.066-93'}
                          </div>
                        </div>
                      </div>

                      {/* Assinatura Preposto Designado */}
                      <div className="flex flex-col items-center">
                        {(() => {
                          const imgPrep =
                            prepostoOrigemAssinatura === 'socio1'
                              ? timbrado.assinaturaImagem
                              : prepostoOrigemAssinatura === 'socio2'
                              ? timbrado.assinaturaImagem2
                              : '';
                          return imgPrep && imgPrep.startsWith('data:image') ? (
                            <div className="h-14 flex items-end justify-center mb-1">
                              <img
                                src={imgPrep}
                                alt="Assinatura Preposto Designado"
                                className="max-h-14 max-w-[170px] object-contain"
                              />
                            </div>
                          ) : (
                            <div className="h-14" />
                          );
                        })()}
                        <div className="w-full max-w-[230px] border-t border-slate-900 pt-1.5">
                          <div className="text-[11px] font-bold text-slate-900 uppercase">
                            {textoCompilado.prepostoAssinaturaNome || prepostoNome || timbrado.nomeRepresentante}
                          </div>
                          <div className="text-[10px] text-slate-600 font-sans">
                            Preposto Designado (Ciente)
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            CPF: {textoCompilado.prepostoAssinaturaCpf || prepostoCpf || timbrado.cpfRepresentante}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center text-center">
                      {timbrado.assinaturaImagem && timbrado.assinaturaImagem.startsWith('data:image') ? (
                        <div className="h-16 flex items-end justify-center mb-1">
                          <img
                            src={timbrado.assinaturaImagem}
                            alt="Assinatura"
                            className="max-h-16 max-w-[200px] object-contain"
                          />
                        </div>
                      ) : (
                        <div className="h-12" />
                      )}

                      <div className="w-72 border-t border-slate-900 pt-1.5">
                        <div className="text-xs font-bold text-slate-900 uppercase">
                          {timbrado.nomeRepresentante || 'Gustavo Henrique Severino Pinto'}
                        </div>
                        <div className="text-[11px] text-slate-600 font-sans">
                          CPF: {timbrado.cpfRepresentante || '020.313.066-93'} •{' '}
                          {(timbrado.cargoRepresentante || 'Representante Legal').toUpperCase()}
                        </div>
                        <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider mt-0.5">
                          {timbrado.razaoSocial || 'GWS GLOBAL LIMITADA'}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Rodapé Oficial */}
                  <div className="mt-8 pt-4 border-t border-slate-200 text-center text-[10px] text-slate-400">
                    {timbrado.rodapeImagem && timbrado.rodapeImagem.startsWith('data:image') ? (
                      <img
                        src={timbrado.rodapeImagem}
                        alt="Rodapé Timbrado"
                        className="w-full object-contain max-h-[18mm]"
                      />
                    ) : (
                      <span>
                        Documento emitido eletronicamente via Sistema GWS GLOBAL • CNPJ{' '}
                        {timbrado.cnpj || '53.080.207/0001-80'}
                      </span>
                    )}
                  </div>
                </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal solicitado na hora de baixar quando faltam dados na Notificação Extrajudicial */}
      {camposFaltantesModal && camposFaltantesModal.length > 0 && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/70 flex items-center justify-center p-4"
          onClick={() => setCamposFaltantesModal(null)}
        >
          <div
            className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-lg max-w-lg w-full overflow-hidden shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-rose-950 dark:bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold">Complete as informações para baixar</h3>
                  <p className="text-[11px] text-slate-300">
                    Os dados abaixo não constavam no sistema e são necessários para finalizar a Notificação.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCamposFaltantesModal(null)}
                className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 max-h-[65vh] overflow-y-auto text-xs">
              {camposFaltantesModal.includes('orgaoPublico') && (
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                    Prefeitura ou Órgão Contratante
                  </label>
                  <input
                    type="text"
                    value={orgaoPublico}
                    onChange={e => setOrgaoPublico(e.target.value)}
                    placeholder="Ex: Prefeitura Municipal de Moreira Sales - PR"
                    className="w-full p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-rose-600"
                  />
                </div>
              )}

              {camposFaltantesModal.includes('processoEdital') && (
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                    Número do Processo / Pregão
                  </label>
                  <input
                    type="text"
                    value={processoEdital}
                    onChange={e => setProcessoEdital(e.target.value)}
                    placeholder="Ex: Nº 14/2026"
                    className="w-full p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-rose-600"
                  />
                </div>
              )}

              {camposFaltantesModal.includes('secretariaResponsavel') && (
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                    Secretaria Responsável (A/C)
                  </label>
                  <input
                    type="text"
                    value={secretariaResponsavel}
                    onChange={e => setSecretariaResponsavel(e.target.value)}
                    placeholder="Ex: Secretaria Municipal de Administração"
                    className="w-full p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-rose-600"
                  />
                </div>
              )}

              {camposFaltantesModal.includes('municipioUfNotificacao') && (
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                    Município / UF do Órgão
                  </label>
                  <input
                    type="text"
                    value={municipioUfNotificacao}
                    onChange={e => setMunicipioUfNotificacao(e.target.value)}
                    placeholder="Ex: Moreira Sales / PR"
                    className="w-full p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-rose-600"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {camposFaltantesModal.includes('numeroNotaFiscal') && (
                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                      Número da Nota Fiscal
                    </label>
                    <input
                      type="text"
                      value={numeroNotaFiscal}
                      onChange={e => setNumeroNotaFiscal(e.target.value)}
                      placeholder="Ex: 000125"
                      className="w-full p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono focus:outline-hidden focus:border-rose-600"
                    />
                  </div>
                )}

                {camposFaltantesModal.includes('valorNotaFiscal') && (
                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                      Valor da Nota Fiscal (R$)
                    </label>
                    <input
                      type="text"
                      value={valorNotaFiscal}
                      onChange={e => setValorNotaFiscal(e.target.value)}
                      placeholder="Ex: 4.850,00"
                      className="w-full p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono focus:outline-hidden focus:border-rose-600"
                    />
                  </div>
                )}

                {camposFaltantesModal.includes('dataEmissaoNf') && (
                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                      Data de Emissão da NF
                    </label>
                    <input
                      type="date"
                      value={dataEmissaoNf}
                      onChange={e => setDataEmissaoNf(e.target.value)}
                      className="w-full p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-rose-600"
                    />
                  </div>
                )}

                {camposFaltantesModal.includes('dataEntregaNotif') && (
                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                      Data da Entrega
                    </label>
                    <input
                      type="date"
                      value={dataEntregaNotif}
                      onChange={e => setDataEntregaNotif(e.target.value)}
                      className="w-full p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-rose-600"
                    />
                  </div>
                )}
              </div>

              {camposFaltantesModal.includes('descricaoProdutoNotif') && (
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                    Descrição do Produto / Fornecimento
                  </label>
                  <textarea
                    rows={2}
                    value={descricaoProdutoNotif}
                    onChange={e => setDescricaoProdutoNotif(e.target.value)}
                    placeholder="Descreva os itens/produtos fornecidos..."
                    className="w-full p-2.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-rose-600"
                  />
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={async () => {
                  setCamposFaltantesModal(null);
                  await executarDownloadPdf();
                }}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                Baixar mesmo sem preencher
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCamposFaltantesModal(null)}
                  className="px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setCamposFaltantesModal(null);
                    await executarDownloadPdf();
                  }}
                  className="px-4 py-2 rounded-md bg-[#0F2C59] hover:bg-[#163C78] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Confirmar e Baixar PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
