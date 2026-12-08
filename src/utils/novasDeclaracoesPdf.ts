import jsPDF from 'jspdf';
import { PapelTimbradoConfig } from '../types';
import { renderizarImagemProporcional } from './pdfImageHelper';

export type TipoNovaDeclaracao =
  | 'me_epp'
  | 'habilitacao'
  | 'fatos_impeditivos'
  | 'trabalho_infantil'
  | 'responsabilidade'
  | 'inexistencia_parentes'
  | 'cadastro_responsavel'
  | 'notificacao_extrajudicial';

export interface DadosNovaDeclaracao {
  tipo: TipoNovaDeclaracao;
  modalidade: string; // Ex: "PREGÃO ELETRÔNICO"
  processoEdital: string; // Ex: "Nº 14/2026"
  orgaoPublico: string; // Ex: "Prefeitura Municipal de NOVA SANTA BARBARA"
  comissaoLicitacao?: string; // Ex: "Comissão Municipal de Licitações"
  objetoLicitacao?: string; // Ex: "AQUISIÇÃO DE MATERIAIS ESPORTIVOS, UNIFORMES E EQUIPAMENTOS DIVERSOS..."
  dataEmissao?: string; // Ex: "2026-04-23" ou "23/04/2026"
  cidadeEmissao?: string; // Ex: "Timóteo - MG"
  numeroAnexo?: string; // Ex: "ANEXO V" ou "ANEXO VIII"
  ressalvaAprendiz?: boolean; // Marca "X" na condição de menor aprendiz
  estadoCivil?: string; // Ex: "solteiro"
  profissao?: string; // Ex: "empresário"
  orgaoExpedidorRg?: string; // Ex: "PC MG"
  textoPersonalizado?: string; // Permite edição livre pelo usuário se desejar
  // Campos do Termo de Cadastro de Responsável Legal e Preposto
  cargoResponsavel?: string;
  emailResponsavel?: string;
  prepostoNome?: string;
  prepostoCpf?: string;
  prepostoRg?: string;
  prepostoCargo?: string;
  prepostoTelefone?: string;
  prepostoEmail?: string;
  prepostoOrigemAssinatura?: 'socio1' | 'socio2' | 'nenhuma';
  // Campos da Notificação Extrajudicial de Cobrança
  secretariaResponsavel?: string;
  municipioUfNotificacao?: string;
  numeroNotaFiscal?: string;
  dataEmissaoNf?: string;
  valorNotaFiscal?: string;
  descricaoProdutoNotif?: string;
  dataEntregaNotif?: string;
  processoAdministrativo?: string;
  contratoOuAta?: string;
  empenhoOuAf?: string;
  prazoRespostaNotif?: string;
}

/**
 * Marca d'água central transparente com o emblema da GWS Global
 */
function gerarMarcaDaguaCanvas(): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, 600, 600);

  // Círculo externo suave
  ctx.strokeStyle = 'rgba(15, 44, 89, 0.08)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(300, 270, 220, 0, Math.PI * 2);
  ctx.stroke();

  // Emblema interno estilizado
  ctx.strokeStyle = 'rgba(15, 44, 89, 0.09)';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(280, 250, 110, Math.PI * 0.75, Math.PI * 1.85);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(320, 290, 110, Math.PI * 1.75, Math.PI * 0.85);
  ctx.stroke();

  // Texto GWS Global
  ctx.fillStyle = 'rgba(15, 44, 89, 0.11)';
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GWS Global', 300, 530);

  return canvas.toDataURL('image/png');
}

/**
 * Logotipo tipográfico elegante para fallback quando não há imagem de cabeçalho
 */
function gerarLogoGwsCanvas(): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 300;
  canvas.height = 200;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, 300, 200);

  const grad = ctx.createLinearGradient(70, 20, 230, 140);
  grad.addColorStop(0, '#0F2C59');
  grad.addColorStop(1, '#021B3A');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(150, 75, 55, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#0F2C59';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(142, 68, 28, Math.PI * 0.8, Math.PI * 1.85);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(158, 82, 28, Math.PI * 1.8, Math.PI * 0.85);
  ctx.stroke();

  ctx.fillStyle = '#0F2C59';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GWS Global', 150, 165);

  return canvas.toDataURL('image/png');
}

/**
 * Formata data oficial por extenso (ex: "TIMÓTEO - MG, 23 de Abril de 2026")
 */
export function formatarDataPorExtensoPt(dataStr?: string, cidade = 'Timóteo - MG'): string {
  let d = new Date();
  if (dataStr) {
    if (dataStr.includes('-')) {
      const partes = dataStr.split('-');
      if (partes.length === 3) {
        d = new Date(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]));
      }
    } else if (dataStr.includes('/')) {
      const partes = dataStr.split('/');
      if (partes.length === 3) {
        d = new Date(Number(partes[2]), Number(partes[1]) - 1, Number(partes[0]));
      }
    }
  }

  const dia = String(d.getDate()).padStart(2, '0');
  const meses = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ];
  const mes = meses[d.getMonth()];
  const ano = d.getFullYear();
  const cidadeLimpa = cidade.replace(/,\s*em\s*$/, '').trim().toUpperCase();
  return `${cidadeLimpa}, ${dia} de ${mes} de ${ano}.`;
}

/**
 * Retorna título oficial e identificação visual do documento
 */
export function obterConfigDeclaracao(tipo: TipoNovaDeclaracao) {
  switch (tipo) {
    case 'me_epp':
      return {
        id: 'me_epp' as TipoNovaDeclaracao,
        nomeMenu: 'Enquadramento ME/EPP',
        tituloDoc: 'MODELO DE DECLARAÇÃO - ME/EPP/MEI',
        subtitulo: 'Comprovação de Microempresa e EPP (LC 123/2006)',
        badge: 'ME / EPP',
      };
    case 'habilitacao':
      return {
        id: 'habilitacao' as TipoNovaDeclaracao,
        nomeMenu: 'Cumprimento de Habilitação',
        tituloDoc: 'DECLARAÇÃO DE CUMPRIMENTO DOS REQUISITOS DE HABILITAÇÃO',
        subtitulo: 'Atendimento pleno às condições editalícias e técnicas',
        badge: 'Habilitação',
      };
    case 'fatos_impeditivos':
      return {
        id: 'fatos_impeditivos' as TipoNovaDeclaracao,
        nomeMenu: 'Inexistência de Fatos Impeditivos',
        tituloDoc: 'DECLARAÇÃO INEXISTÊNCIA DE FATO SUPERVENIENTE IMPEDITIVO',
        subtitulo: 'Declaração de ausência de impedimento legal ou suspensão',
        badge: 'Fatos Impeditivos',
      };
    case 'trabalho_infantil':
      return {
        id: 'trabalho_infantil' as TipoNovaDeclaracao,
        nomeMenu: 'Não Emprego de Menor',
        tituloDoc: 'DECLARAÇÃO QUE NÃO EMPREGA MENOR DE IDADE, SALVO NA CONDIÇÃO DE APRENDIZ',
        subtitulo: 'Constituição Federal Art. 7º XXXIII e Lei 14.133/2021',
        badge: 'Mão de Obra Infantil',
      };
    case 'responsabilidade':
      return {
        id: 'responsabilidade' as TipoNovaDeclaracao,
        nomeMenu: 'Declaração de Responsabilidade',
        tituloDoc:
          'DECLARAÇÃO DE SUJEIÇÃO ÀS CONDIÇÕES ESTABELECIDAS NO EDITAL E DE INEXISTÊNCIA DE FATOS SUPERVENIENTES IMPEDITIVOS DA HABILITAÇÃO/ DECLARAÇÃO DE QUE CUMPRE PLENAMENTE OS REQUISITOS DA HABILITAÇÃO E DECLARAÇÃO DE MICRO EMPRESAS QUE NO ANO-CALENDÁRIO DE REALIZAÇÃO DA LICITAÇÃO, AINDA NÃO TENHAM CELEBRADO CONTRATOS COM A ADMINISTRAÇÃO PÚBLICA CUJO VALORES SOMADOS EXTRAPOLEM A RECEITA BRUTA MÁXIMA ADMITIDA PARA FINS DE ENQUADRAMENTO COMO EMPRESA DE PEQUENO PORTE.',
        subtitulo: 'Sujeição ao edital, requisitos de habilitação e limite de receita ME/EPP',
        badge: 'Responsabilidade',
      };
    case 'inexistencia_parentes':
      return {
        id: 'inexistencia_parentes' as TipoNovaDeclaracao,
        nomeMenu: 'Inexistência de Parentes',
        tituloDoc: 'DECLARAÇÃO QUE NÃO POSSUI SERVIDOR PÚBLICO EM SEU QUADRO DE PESSOAL',
        subtitulo: 'Ausência de servidores públicos da ativa e parentesco até 3º grau',
        badge: 'Sem Parentesco',
      };
    case 'cadastro_responsavel':
      return {
        id: 'cadastro_responsavel' as TipoNovaDeclaracao,
        nomeMenu: 'Cadastro do Responsável',
        tituloDoc: 'TERMO DE CADASTRO DE RESPONSÁVEL LEGAL E PREPOSTO',
        subtitulo: 'Cadastro da Empresa, Responsável Legal e Preposto Designado',
        badge: 'Preposto',
      };
    case 'notificacao_extrajudicial':
      return {
        id: 'notificacao_extrajudicial' as TipoNovaDeclaracao,
        nomeMenu: 'Notificação Extrajudicial',
        tituloDoc: 'NOTIFICAÇÃO EXTRAJUDICIAL DE COBRANÇA',
        subtitulo: 'Cobrança formal de Nota Fiscal em atraso e ordem cronológica (Lei 14.133/2021)',
        badge: 'Cobrança / NF',
      };
  }
}

export interface SecaoCadastroResponsavel {
  titulo: string;
  linhas: { label: string; valor: string }[];
}

export interface NotificacaoExtrajudicialEstruturada {
  destinatarioOrgao: string;
  destinatarioSecretaria: string;
  destinatarioMunicipioUf: string;
  assuntoNf: string;
  tabelaIdentificacao: { referencia: string; identificacao: string }[];
  paragrafoAberturaComMarcadores: string;
  paragrafoEntregaComMarcadores: string;
  introSolicitacao: string;
  itensSolicitadosComMarcadores: string[];
  paragrafoPrazoComMarcadores: string;
  cidadeDataLinha: string;
  nomeRepresentante: string;
  razaoSocial: string;
  cnpj: string;
  contatoLinha: string;
}

export function formatarDataSimplesPtBr(dataStr?: string): string {
  if (!dataStr) return '';
  const limpo = dataStr.trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(limpo)) return limpo;
  if (/^\d{4}-\d{2}-\d{2}/.test(limpo)) {
    const [ano, mes, dia] = limpo.slice(0, 10).split('-');
    return `${dia}/${mes}/${ano}`;
  }
  return limpo;
}

export function formatarValorMoedaSemSimbolo(valorStr?: string): string {
  if (!valorStr) return '';
  const limpo = valorStr.replace(/R\$/gi, '').trim();
  if (!limpo) return '';
  // Se já estiver no formato 1.234,56
  if (/^\d{1,3}(\.\d{3})*,\d{2}$/.test(limpo)) return limpo;
  // Converte string numérica (pt-BR ou en-US)
  const normalizado = limpo.includes(',')
    ? limpo.replace(/\./g, '').replace(',', '.')
    : limpo;
  const num = Number(normalizado);
  if (!Number.isFinite(num) || num <= 0) return limpo;
  return num.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Constrói o texto legal padrão correspondente a cada declaração
 */
export function construirTextoDeclaracao(
  tipo: TipoNovaDeclaracao,
  dados: DadosNovaDeclaracao,
  timbrado: PapelTimbradoConfig
): {
  paragrafos: string[];
  ressalvaTexto?: string;
  anexoCabecalho?: string;
  cabecalhoSubBloco?: {
    orgao?: string;
    comissao?: string;
    processo?: string;
  };
  secoesCadastro?: SecaoCadastroResponsavel[];
  declaracaoDesignacao?: string;
  responsavelAssinaturaNome?: string;
  responsavelAssinaturaCargo?: string;
  responsavelAssinaturaCpf?: string;
  prepostoAssinaturaNome?: string;
  prepostoAssinaturaCpf?: string;
  notificacaoExtrajudicial?: NotificacaoExtrajudicialEstruturada;
} {
  const razaoSocial = (timbrado.razaoSocial || 'GWS GLOBAL LIMITADA').toUpperCase();
  const cnpj = timbrado.cnpj || '53.080.207/0001-80';
  const enderecoEmpresa = [
    timbrado.endereco || 'Rua Alpercata, Nº 261, Ana Malaquias',
    timbrado.cidadeEmissao || 'TIMOTEO - MG',
  ]
    .filter(Boolean)
    .join(', ');

  const nomeRep = timbrado.nomeRepresentante || 'Gustavo Henrique Severino Pinto';
  const rgRep = timbrado.rgRepresentante || '20035238';
  const orgaoRg = dados.orgaoExpedidorRg || 'PC MG';
  const cpfRep = timbrado.cpfRepresentante || '020.313.066-93';
  const enderecoRep = timbrado.enderecoRepresentante || 'Rua Estrelinha, Nº 180, TIMOTEO/MG';
  const estadoCivil = dados.estadoCivil || 'solteiro';
  const profissao = dados.profissao || 'empresário';

  const promotor = (dados.orgaoPublico || '').trim();
  const edital = (dados.processoEdital || '').trim();
  const modalidade = (dados.modalidade || '').trim();

  const identificacaoProcesso = [
    modalidade,
    edital ? (edital.toUpperCase().startsWith('N') ? edital : `Nº ${edital}`) : '',
  ]
    .filter(Boolean)
    .join(' ');

  switch (tipo) {
    case 'me_epp': {
      const p1 = `${razaoSocial} , estabelecida na ${enderecoEmpresa}, por seu representante legal ${nomeRep}, brasileiro(a), ${estadoCivil}, ${profissao}, RG: ${rgRep}, CPF: ${cpfRep} , residente na ${enderecoRep}, declara, sob as penas da lei penal e civil${
        promotor ? `, perante o(a) ${promotor}` : ''
      }${
        identificacaoProcesso ? `, no âmbito do ${identificacaoProcesso}` : ''
      }, que a ora declarante está classificada como Microempresa — ME, Empresa de Pequeno Porte — EPP ou Microempreendedor Individual - MEI, perante (Receita Federal e/ou Secretaria da Fazenda do Estado), comprometendo-se ainda a informar caso deixe de ser enquadrada na condição de Microempresa — ME, Empresa de Pequeno Porte — EPP ou Microempreendedor Individual — MEI, nos termos da lei.`;
      return { paragrafos: [p1] };
    }

    case 'habilitacao': {
      const p1 = `${razaoSocial} , inscrita no CNPJ sob o nº ${cnpj}, com sede na ${enderecoEmpresa}, neste ato representada pelo Senhor(a) ${nomeRep}, RG nº ${rgRep} ${orgaoRg}, CPF nº ${cpfRep}${
        promotor ? `, perante o(a) ${promotor}` : ''
      }${identificacaoProcesso ? `, referente ao Processo / Edital ${identificacaoProcesso}` : ''}:`;
      const p2 = `DECLARA, expressamente o cumprimento dos requisitos de habilitação.`;
      return { paragrafos: [p1, p2] };
    }

    case 'fatos_impeditivos': {
      const p1 = `NOME DA EMPRESA ${razaoSocial}, com o CNPJ ${cnpj} SEDIADA ${enderecoEmpresa}${
        promotor ? `, perante o(a) ${promotor}` : ''
      }${
        identificacaoProcesso ? `, no âmbito do Processo / Edital ${identificacaoProcesso}` : ''
      }, declara, sob as penas da lei, que até a presente data inexistem fatos supervenientes impeditivos para sua habilitação no presente processo licitatório, ciente da obrigatoriedade de declarar ocorrências posteriores.`;
      return { paragrafos: [p1] };
    }

    case 'trabalho_infantil': {
      const p1 = `${razaoSocial}, inscrita no CNPJ sob nº ${cnpj}, por intermédio de seu representante legal, Sr.(a) ${nomeRep}, portador(a) da Carteira de Identidade nº ${rgRep} Órgão expedidor ${orgaoRg} e do C.P.F nº ${cpfRep}${
        promotor ? `, perante o(a) ${promotor}` : ''
      }${
        identificacaoProcesso ? `, Processo / Edital ${identificacaoProcesso}` : ''
      }, DECLARA, para fins de cumprimento do disposto no inciso XXXIII do Art. 7º da Constituição Federal, que não emprega menor de dezoito anos em trabalho noturno, perigoso ou insalubre e que não emprega menor de dezesseis anos.`;

      const ressalvaMarcada = dados.ressalvaAprendiz ? 'X' : ' ';
      const ressalva = `Ressalva: emprega menor, a partir de quatorze anos, na condição de aprendiz ( ${ressalvaMarcada} )\n(assinalar com "x" a ressalva acima, caso verdadeira)`;

      return {
        paragrafos: [p1],
        ressalvaTexto: ressalva,
        anexoCabecalho: dados.numeroAnexo?.trim() || 'ANEXO VIII',
      };
    }

    case 'responsabilidade': {
      const comissaoTexto = dados.comissaoLicitacao?.trim() || 'Comissão Municipal de Licitações';
      const objetoTexto =
        dados.objetoLicitacao?.trim() ||
        'AQUISIÇÃO DE MATERIAIS ESPORTIVOS, UNIFORMES E EQUIPAMENTOS DIVERSOS EM ATENDIMENTO A SECRETARIA MUNICIPAL DE ESPORTES E LAZER, conforme descrição constante do ANEXO I';

      const lead = `A empresa ${razaoSocial}, inscrita no CNPJ sob o nº ${cnpj}, sediada na ${enderecoEmpresa}, neste ato representado(a) por ${nomeRep}, portador(a) do documento de identidade RG nº ${rgRep} expedido pela ${orgaoRg}, inscrito(a) no CPF nº ${cpfRep}, residente e domiciliado na ${enderecoRep}, declara que:`;

      const topico1 = `➤ Que se sujeita às condições estabelecidas no Edital acima citado e que acatará integralmente qualquer decisão que venha a ser tomada pelo licitador quanto à qualificação apenas das proponentes que tenham atendido às condições estabelecidas no Edital e que demonstrem integral capacidade de executar o fornecimento do bem previsto. DECLARA, ainda, para todos os fins de direito, a inexistência de fatos supervenientes impeditivos da habilitação ou que comprometa a idoneidade da proponente nos termos do inciso I do art. 63º da Lei nº 14.133, de 1 de abril de 2021;`;

      const topico2 = `➤ Conforme preceitua o art. 63, inciso I, da Lei N.º 14.133/2021, cumpre plenamente os requisitos de habilitação para o ${identificacaoProcesso || 'PREGÃO ELETRÔNICO'}, cujo objeto é ${objetoTexto}.`;

      const topico3 = `➤ Sob as penas da Lei, que a mesma está estabelecida sob o regime legal de MICROEMPRESA, conforme conceito legal e fiscal de nosso ordenamento pátrio, podendo usufruir os benefícios da Lei Complementar nº 123/2006, sendo que: a) a receita bruta anual da empresa não ultrapassa o disposto nos incisos I (ME) e II (EPP) do artigo 3º da Lei Complementar nº 123/2006; b) não tem nenhum dos impedimentos do parágrafo 4º do artigo 3º da mesma lei, ciente da obrigatoriedade de declarar ocorrências posteriores.a) Não fomos declarados inidôneos para licitar ou contratar com o Poder Público, em qualquer de suas esferas.`;

      return {
        paragrafos: [lead, topico1, topico2, topico3],
        anexoCabecalho: dados.numeroAnexo?.trim() || 'ANEXO V',
        cabecalhoSubBloco: {
          orgao: promotor || 'Prefeitura Municipal',
          comissao: comissaoTexto,
          processo: identificacaoProcesso || 'PREGÃO ELETRÔNICO',
        },
      };
    }

    case 'inexistencia_parentes': {
      const p1 = `Eu, ${nomeRep},`;
      const p2 = `Responsável legal da empresa ${razaoSocial},`;
      const p3 = `Inscrita no CNPJ sob o n. ${cnpj}, DECLARO, sob as penas da lei, que a empresa ${razaoSocial}, não possui em seu quadro societário servidor público da ativa, ou empregado de empresa pública ou de sociedade de economia mista, bem como não ter relação de parentesco, em linha reta, colateral, ou por afinidade, até o terceiro grau, com servidores ou agentes políticos envolvidos no processo licitatório e com poder decisório capaz de influenciar no resultado${promotor ? `, perante o(a) ${promotor}` : ''}${identificacaoProcesso ? `, referente ao ${identificacaoProcesso}` : ''}.`;

      return {
        paragrafos: [p1, p2, p3],
      };
    }

    case 'cadastro_responsavel': {
      const endBase = (timbrado.endereco || 'Rua Alpercata, Nº 261, Ana Malaquias').trim();
      const cidUf = (timbrado.cidadeEmissao || 'Timóteo - MG').trim();
      const jaContemCidade =
        cidUf && endBase.toLowerCase().includes(cidUf.split('-')[0].trim().toLowerCase());
      const enderecoCompleto = jaContemCidade || !cidUf ? endBase : `${endBase}, ${cidUf}`;

      const telefoneEmpresa = timbrado.telefone || '(31) 98694-9588';
      const emailEmpresa = timbrado.email || 'gwsgloballimitada@gmail.com';

      const rgRepFormatado = /pc|expedido|ssp|mg/i.test(rgRep) ? rgRep : `${rgRep} / ${orgaoRg}`;
      const cargoResp =
        dados.cargoResponsavel?.trim() || timbrado.cargoRepresentante?.trim() || 'Sócio-Administrador';
      const emailResp = dados.emailResponsavel?.trim() || emailEmpresa;

      const temSocio2 = Boolean(timbrado.nomeRepresentante2?.trim());
      const prepostoNome =
        dados.prepostoNome?.trim() ||
        (temSocio2 ? timbrado.nomeRepresentante2!.trim() : nomeRep);
      const prepostoCpf =
        dados.prepostoCpf?.trim() ||
        (temSocio2 ? timbrado.cpfRepresentante2?.trim() || cpfRep : cpfRep);
      const rawRgPrep =
        dados.prepostoRg?.trim() ||
        (temSocio2 ? timbrado.rgRepresentante2?.trim() || rgRep : rgRep);
      const prepostoRg = rawRgPrep
        ? /pc|expedido|ssp|mg/i.test(rawRgPrep)
          ? rawRgPrep
          : `${rawRgPrep} / ${orgaoRg}`
        : '-';
      const prepostoCargo =
        dados.prepostoCargo?.trim() ||
        (temSocio2 ? timbrado.cargoRepresentante2?.trim() || 'Sócio-Administrador / Preposto' : 'Sócio-Administrador / Preposto');
      const prepostoTel = dados.prepostoTelefone?.trim() || telefoneEmpresa;
      const prepostoEmail = dados.prepostoEmail?.trim() || emailEmpresa;

      const orgaoDesignacao = promotor || '[Nome do Órgão / Empresa Contratante]';
      const processoDesignacao = identificacaoProcesso || '[Processo / Contrato / Edital]';

      const declaracaoDesignacao = `Pelo presente instrumento, a empresa acima qualificada, por meio de seu Responsável Legal, nomeia e cadastra o(a) Sr.(a) ${prepostoNome} como seu PREPOSTO(A) para representá-la perante ${orgaoDesignacao}, no âmbito do ${processoDesignacao}, conferindo-lhe poderes para acompanhar rotinas administrativas, receber notificações, prestar esclarecimentos e praticar os atos necessários ao fiel cumprimento desta representação.`;

      const secoesCadastro: SecaoCadastroResponsavel[] = [
        {
          titulo: '1. DADOS DA EMPRESA',
          linhas: [
            { label: 'Razão Social:', valor: razaoSocial },
            { label: 'CNPJ:', valor: cnpj },
            { label: 'Endereço:', valor: enderecoCompleto },
            { label: 'Telefone / E-mail:', valor: `${telefoneEmpresa}  |  ${emailEmpresa}` },
          ],
        },
        {
          titulo: '2. DADOS DO RESPONSÁVEL LEGAL',
          linhas: [
            { label: 'Nome Completo:', valor: nomeRep },
            { label: 'CPF / RG:', valor: `CPF: ${cpfRep}  |  RG: ${rgRepFormatado}` },
            { label: 'Cargo:', valor: cargoResp },
            { label: 'E-mail:', valor: emailResp },
          ],
        },
        {
          titulo: '3. DADOS DO PREPOSTO',
          linhas: [
            { label: 'Nome Completo:', valor: prepostoNome },
            { label: 'CPF / RG:', valor: `CPF: ${prepostoCpf}  |  RG: ${prepostoRg}` },
            { label: 'Cargo/Função:', valor: prepostoCargo },
            { label: 'Telefone / WhatsApp:', valor: prepostoTel },
            { label: 'E-mail:', valor: prepostoEmail },
          ],
        },
      ];

      return {
        paragrafos: [declaracaoDesignacao],
        secoesCadastro,
        declaracaoDesignacao,
        responsavelAssinaturaNome: nomeRep,
        responsavelAssinaturaCargo: cargoResp,
        responsavelAssinaturaCpf: cpfRep,
        prepostoAssinaturaNome: prepostoNome,
        prepostoAssinaturaCpf: prepostoCpf,
      };
    }

    case 'notificacao_extrajudicial': {
      const orgaoDest = promotor || '[PREFEITURA OU ÓRGÃO CONTRATANTE]';
      const secDest =
        dados.secretariaResponsavel?.trim() || '[SECRETARIA RESPONSÁVEL]';
      const munUfDest =
        dados.municipioUfNotificacao?.trim() || '[MUNICÍPIO/UF]';
      const numNf = dados.numeroNotaFiscal?.trim() || '[NÚMERO DA NF]';
      const dataEmissaoNfFmt =
        formatarDataSimplesPtBr(dados.dataEmissaoNf) || '[DATA DE EMISSÃO]';
      const valorFmt =
        formatarValorMoedaSemSimbolo(dados.valorNotaFiscal) || '[VALOR]';
      const produtoDesc =
        dados.descricaoProdutoNotif?.trim() || '[DESCRIÇÃO DO PRODUTO]';
      const dataEntregaFmt =
        formatarDataSimplesPtBr(dados.dataEntregaNotif) || '[DATA DA ENTREGA]';
      const dataNotifFmt =
        formatarDataSimplesPtBr(dados.dataEmissao) ||
        formatarDataSimplesPtBr(new Date().toISOString().split('T')[0]);
      const prazoResp = dados.prazoRespostaNotif?.trim() || '5 dias úteis';

      const tabelaIdentificacao: { referencia: string; identificacao: string }[] = [
        {
          referencia: 'Órgão Público / Contratante',
          identificacao: orgaoDest,
        },
        {
          referencia: 'Edital / Pregão / Dispensa',
          identificacao: identificacaoProcesso || '[MODALIDADE E Nº/ANO]',
        },
      ];

      if (dados.processoAdministrativo?.trim()) {
        tabelaIdentificacao.push({
          referencia: 'Processo administrativo',
          identificacao: dados.processoAdministrativo.trim(),
        });
      }
      if (dados.contratoOuAta?.trim()) {
        tabelaIdentificacao.push({
          referencia: 'Contrato ou Ata de Registro de Preços',
          identificacao: dados.contratoOuAta.trim(),
        });
      }
      if (dados.empenhoOuAf?.trim()) {
        tabelaIdentificacao.push({
          referencia: 'Empenho ou autorização de fornecimento',
          identificacao: dados.empenhoOuAf.trim(),
        });
      }

      const paragrafoAberturaComMarcadores = `A **${razaoSocial}**, inscrita no CNPJ nº **${cnpj}**, por seu representante legal, solicita a regularização do pagamento referente ao fornecimento de **${produtoDesc}**, conforme **Nota Fiscal nº ${numNf}**, emitida em **${dataEmissaoNfFmt}**, no valor de **R$ ${valorFmt}**.`;

      const paragrafoEntregaComMarcadores = `O fornecimento foi entregue em **${dataEntregaFmt}**, conforme comprovante anexo. Até **${dataNotifFmt}**, a empresa não identificou o crédito do valor acima.`;

      const introSolicitacao = `Diante disso, a ${razaoSocial} solicita:`;

      const itensSolicitadosComMarcadores = [
        `**A regularização do pagamento** e a confirmação da data prevista para o crédito. Caso o pagamento já tenha sido realizado, solicita-se o envio do comprovante.`,
        `**A confirmação da situação da nota fiscal**, com indicação da data do ateste e da liquidação, se já realizados, e da data de vencimento considerada pelo órgão. Caso exista alguma pendência, solicita-se que ela seja identificada e que se informe como resolvê-la.`,
        `**A indicação da posição do crédito na ordem cronológica de pagamentos** da fonte de recursos e da categoria contratual correspondentes, com envio do relatório ou do link para consulta. Caso tenha havido alteração da ordem que afete o crédito, solicita-se a justificativa correspondente, nos termos do art. 141 da Lei nº 14.133/2021.`,
      ];

      const paragrafoPrazoComMarcadores = `Solicita-se **resposta formal em até ${prazoResp}**, contados do recebimento desta notificação, com indicação das providências adotadas. Na ausência de resposta ou de regularização, a empresa se reserva o direito de adotar as medidas administrativas e judiciais cabíveis.`;

      const cidadeLinha = (dados.cidadeEmissao || timbrado.cidadeEmissao || 'Timóteo - MG').trim();
      const cidadeDataLinha = formatarDataPorExtensoPt(dados.dataEmissao, cidadeLinha);

      const telefoneEmpresa = timbrado.telefone || '(31) 98694-9588';
      const emailEmpresa = timbrado.email || 'gwsgloballimitada@gmail.com';

      const limparMarcadores = (s: string) => s.replace(/\*\*/g, '');

      return {
        paragrafos: [
          'Prezados Senhores,',
          limparMarcadores(paragrafoAberturaComMarcadores),
          limparMarcadores(paragrafoEntregaComMarcadores),
          introSolicitacao,
          ...itensSolicitadosComMarcadores.map((item, idx) => `${idx + 1}. ${limparMarcadores(item)}`),
          limparMarcadores(paragrafoPrazoComMarcadores),
        ],
        notificacaoExtrajudicial: {
          destinatarioOrgao: orgaoDest,
          destinatarioSecretaria: secDest,
          destinatarioMunicipioUf: munUfDest,
          assuntoNf: numNf,
          tabelaIdentificacao,
          paragrafoAberturaComMarcadores,
          paragrafoEntregaComMarcadores,
          introSolicitacao,
          itensSolicitadosComMarcadores,
          paragrafoPrazoComMarcadores,
          cidadeDataLinha,
          nomeRepresentante: nomeRep,
          razaoSocial,
          cnpj,
          contatoLinha: `${emailEmpresa} | ${telefoneEmpresa}`,
        },
      };
    }
  }
}

/**
 * Gera documento PDF com layout profissional idêntico aos modelos enviados
 */
export async function gerarNovaDeclaracaoPdf(
  dados: DadosNovaDeclaracao,
  timbrado: PapelTimbradoConfig
): Promise<Blob> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210 mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297 mm
  const marginLeft = 22;
  const marginRight = 22;
  const contentWidth = pageWidth - marginLeft - marginRight; // 166 mm

  const config = obterConfigDeclaracao(dados.tipo);
  const textoCompilado = construirTextoDeclaracao(dados.tipo, dados, timbrado);

  // 1. MARCA D'ÁGUA CENTRAL
  try {
    const watermark = gerarMarcaDaguaCanvas();
    if (watermark) {
      const wmSize = 135;
      const wmX = (pageWidth - wmSize) / 2;
      const wmY = 85;
      doc.addImage(watermark, 'PNG', wmX, wmY, wmSize, wmSize, undefined, 'FAST');
    }
  } catch (err) {
    console.warn('Aviso watermark:', err);
  }

  // 2. CABEÇALHO DO PAPEL TIMBRADO
  let currentY = 12;
  if (timbrado.cabecalhoImagem && timbrado.cabecalhoImagem.startsWith('data:image')) {
    try {
      const headerH = timbrado.alturaCabecalhoMm || 26;
      doc.addImage(timbrado.cabecalhoImagem, 'PNG', 0, 0, pageWidth, headerH, undefined, 'FAST');
      currentY = headerH + 8;
    } catch {
      currentY = desenharCabecalhoTipografico();
    }
  } else {
    currentY = desenharCabecalhoTipografico();
  }

  function desenharCabecalhoTipografico(): number {
    try {
      const logoGws = gerarLogoGwsCanvas();
      if (logoGws) {
        doc.addImage(logoGws, 'PNG', marginLeft - 2, 7, 28, 19, undefined, 'FAST');
      }
    } catch {}

    const razaoSocial = timbrado.razaoSocial || 'GWS GLOBAL LIMITADA';
    const cnpj = timbrado.cnpj || '53.080.207/0001-80';
    const endereco = timbrado.endereco || 'Rua Alpercata, nº 261, Bairro Ana Malaquias';
    const cidade = timbrado.cidadeEmissao || 'Timóteo - MG';
    const telefone = timbrado.telefone || '(31) 98694-9588';
    const email = timbrado.email || 'gwsgloballimitada@gmail.com';

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);

    const infoX = marginLeft + 32;
    const infoWidth = contentWidth - 32;

    doc.text(`${razaoSocial} • CNPJ: ${cnpj}`, infoX + infoWidth / 2, 11, { align: 'center' });
    doc.text(`Endereço: ${endereco} - ${cidade}`, infoX + infoWidth / 2, 15.5, { align: 'center' });
    doc.setFontSize(7.5);
    doc.text(`Contato: ${telefone}   |   E-mail: ${email}`, infoX + infoWidth / 2, 19.5, {
      align: 'center',
    });

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(marginLeft, 23, pageWidth - marginRight, 23);

    return 30;
  }

  // Layout dedicado para Notificação Extrajudicial de Cobrança (conforme modelo visual)
  if (dados.tipo === 'notificacao_extrajudicial' && textoCompilado.notificacaoExtrajudicial) {
    const notif = textoCompilado.notificacaoExtrajudicial;
    const footerReserve = timbrado.rodapeImagem ? (timbrado.alturaRodapeMm || 18) + 8 : 16;
    const maxY = pageHeight - footerReserve;

    const desenharRodapePagina = () => {
      if (timbrado.rodapeImagem && timbrado.rodapeImagem.startsWith('data:image')) {
        try {
          const footerH = timbrado.alturaRodapeMm || 18;
          doc.addImage(
            timbrado.rodapeImagem,
            'PNG',
            0,
            pageHeight - footerH,
            pageWidth,
            footerH,
            undefined,
            'FAST'
          );
        } catch {}
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(148, 163, 184);
        doc.text(
          `Documento emitido eletronicamente via Sistema GWS GLOBAL • ${new Date().toLocaleDateString('pt-BR')}`,
          pageWidth / 2,
          pageHeight - 8,
          { align: 'center' }
        );
      }
    };

    const garantirEspaco = (alturaNecessaria: number) => {
      if (currentY + alturaNecessaria > maxY) {
        desenharRodapePagina();
        doc.addPage();
        currentY = 18;
      }
    };

    const renderTextoComMarcadores = (
      textoComMarcadores: string,
      x: number,
      larguraMax: number,
      fontSize: number,
      lineHeight: number
    ) => {
      const partes = textoComMarcadores.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
      const tokens: { text: string; bold: boolean }[] = [];
      for (const parte of partes) {
        const isBold = parte.startsWith('**') && parte.endsWith('**');
        const conteudo = isBold ? parte.slice(2, -2) : parte;
        const pedacos = conteudo.split(/(\s+)/);
        for (const p of pedacos) {
          if (p) tokens.push({ text: p, bold: isBold });
        }
      }

      doc.setFontSize(fontSize);
      doc.setTextColor(15, 23, 42);

      let linhas: { text: string; bold: boolean }[][] = [[]];
      let larguraAtual = 0;

      for (const tk of tokens) {
        doc.setFont('helvetica', tk.bold ? 'bold' : 'normal');
        const w = doc.getTextWidth(tk.text);
        const ehEspaco = /^\s+$/.test(tk.text);
        if (ehEspaco && linhas[linhas.length - 1].length === 0) continue;

        if (larguraAtual + w > larguraMax && linhas[linhas.length - 1].length > 0 && !ehEspaco) {
          linhas.push([]);
          larguraAtual = 0;
        }
        linhas[linhas.length - 1].push(tk);
        larguraAtual += w;
      }

      for (const linha of linhas) {
        garantirEspaco(lineHeight + 1);
        let cursorX = x;
        for (let i = 0; i < linha.length; i++) {
          const tk = linha[i];
          if (i === linha.length - 1 && /^\s+$/.test(tk.text)) continue;
          doc.setFont('helvetica', tk.bold ? 'bold' : 'normal');
          doc.text(tk.text, cursorX, currentY);
          cursorX += doc.getTextWidth(tk.text);
        }
        currentY += lineHeight;
      }
    };

    // Título principal alinhado à esquerda (conforme imagem modelo)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text(config.tituloDoc, marginLeft, currentY);
    currentY += 6.5;

    // Bloco Destinatário
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    const linhasOrgao = doc.splitTextToSize(`À ${notif.destinatarioOrgao}`, contentWidth);
    doc.text(linhasOrgao, marginLeft, currentY);
    currentY += linhasOrgao.length * 4.4;

    const linhasSec = doc.splitTextToSize(
      `A/C ${notif.destinatarioSecretaria} e do Setor Financeiro`,
      contentWidth
    );
    doc.text(linhasSec, marginLeft, currentY);
    currentY += linhasSec.length * 4.4;

    doc.text(notif.destinatarioMunicipioUf, marginLeft, currentY);
    currentY += 6.5;

    // Assunto
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    const assuntoTxt = `Assunto — Regularização de pagamento da Nota Fiscal nº ${notif.assuntoNf}`;
    const linhasAssunto = doc.splitTextToSize(assuntoTxt, contentWidth);
    doc.text(linhasAssunto, marginLeft, currentY);
    currentY += linhasAssunto.length * 4.5 + 4;

    // Tabela Referência | Identificação
    const colRefW = contentWidth * 0.48;
    const colIdW = contentWidth - colRefW;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text('Referência', marginLeft + 1, currentY);
    doc.text('Identificação', marginLeft + colRefW + 2, currentY);
    currentY += 2.2;
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.35);
    doc.line(marginLeft, currentY, pageWidth - marginRight, currentY);
    currentY += 4.5;

    for (const row of notif.tabelaIdentificacao) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(30, 41, 59);
      const lRef = doc.splitTextToSize(row.referencia, colRefW - 4);
      const lId = doc.splitTextToSize(row.identificacao, colIdW - 4);
      const qtdLinhas = Math.max(lRef.length, lId.length);
      garantirEspaco(qtdLinhas * 4.1 + 4);
      doc.text(lRef, marginLeft + 1, currentY);
      doc.text(lId, marginLeft + colRefW + 2, currentY);
      currentY += qtdLinhas * 4.1 + 1.5;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.2);
      doc.line(marginLeft, currentY, pageWidth - marginRight, currentY);
      currentY += 4;
    }

    currentY += 2;

    if (dados.textoPersonalizado?.trim()) {
      const paragrafosLivres = dados.textoPersonalizado.split('\n\n');
      for (const p of paragrafosLivres) {
        renderTextoComMarcadores(p, marginLeft, contentWidth, 9.3, 4.4);
        currentY += 3;
      }
    } else {
      // Saudação
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text('Prezados Senhores,', marginLeft, currentY);
      currentY += 5.5;

      // Parágrafo de abertura
      renderTextoComMarcadores(notif.paragrafoAberturaComMarcadores, marginLeft, contentWidth, 9.3, 4.4);
      currentY += 2.8;

      // Parágrafo entrega
      renderTextoComMarcadores(notif.paragrafoEntregaComMarcadores, marginLeft, contentWidth, 9.3, 4.4);
      currentY += 2.8;

      // Diante disso...
      garantirEspaco(6);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.3);
      doc.setTextColor(15, 23, 42);
      doc.text(notif.introSolicitacao, marginLeft, currentY);
      currentY += 5;

      // Itens enumerados 1, 2, 3
      notif.itensSolicitadosComMarcadores.forEach((itemTxt, idx) => {
        garantirEspaco(10);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.3);
        doc.setTextColor(15, 23, 42);
        doc.text(`${idx + 1}.`, marginLeft + 5, currentY);
        renderTextoComMarcadores(itemTxt, marginLeft + 11, contentWidth - 11, 9.3, 4.3);
        currentY += 2.2;
      });

      currentY += 1.5;
      renderTextoComMarcadores(notif.paragrafoPrazoComMarcadores, marginLeft, contentWidth, 9.3, 4.4);
      currentY += 4;
    }

    // Local, Data, Fechamento e Assinatura
    garantirEspaco(46);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(notif.cidadeDataLinha, marginLeft, currentY);
    currentY += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text('Atenciosamente,', marginLeft, currentY);
    currentY += 3;

    if (timbrado.assinaturaImagem && timbrado.assinaturaImagem.startsWith('data:image')) {
      try {
        renderizarImagemProporcional(doc, timbrado.assinaturaImagem, marginLeft, currentY, 48, 16);
        currentY += 17;
      } catch {
        currentY += 5;
      }
    } else {
      currentY += 5;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    doc.text(notif.nomeRepresentante.toUpperCase(), marginLeft, currentY);
    currentY += 4.3;
    doc.text(notif.razaoSocial, marginLeft, currentY);
    currentY += 4.3;
    doc.text(`CNPJ nº ${notif.cnpj}`, marginLeft, currentY);
    currentY += 4.3;
    doc.text(notif.contatoLinha, marginLeft, currentY);

    desenharRodapePagina();
    return doc.output('blob');
  }

  // 3. BLOCO DE IDENTIFICAÇÃO DO PROCESSO LICITATÓRIO E ÓRGÃO PROMOTOR (Solicitado pelo usuário)
  const promotor = (dados.orgaoPublico || '').trim().toUpperCase();
  let edital = (dados.processoEdital || '').trim();
  let modalidade = (dados.modalidade || 'PREGÃO ELETRÔNICO').trim().toUpperCase();
  if (edital && !edital.toUpperCase().startsWith('Nº') && !edital.toUpperCase().startsWith('NO')) {
    edital = `Nº ${edital}`;
  }

  // Para a declaração de responsabilidade, o bloco de promotor/comissão/processo fica abaixo do título (conforme modelo Anexo V)
  if (dados.tipo !== 'responsabilidade' && (promotor || edital)) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 44, 89); // Azul corporativo GWS

    if (modalidade || edital) {
      doc.text(`${modalidade} ${edital}`.trim(), marginLeft, currentY);
      currentY += 5;
    }
    if (promotor) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      doc.text(`ÓRGÃO / PROMOTOR: ${promotor}`, marginLeft, currentY);
      currentY += 6;
    }

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    doc.line(marginLeft, currentY, pageWidth - marginRight, currentY);
    currentY += 8;
  } else if (dados.tipo !== 'responsabilidade') {
    currentY += 4;
  }

  // 4. ANEXO (SE APLICÁVEL, COMO ANEXO V OU ANEXO VIII)
  if (textoCompilado.anexoCabecalho) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(0, 0, 0);
    doc.text(textoCompilado.anexoCabecalho.toUpperCase(), pageWidth / 2, currentY, {
      align: 'center',
    });
    currentY += 6;
  }

  // 5. TÍTULO PRINCIPAL DA DECLARAÇÃO (Centralizado, em Negrito)
  doc.setFont('helvetica', 'bold');
  const fontSizeTitulo = dados.tipo === 'responsabilidade' ? 9.5 : 11.5;
  const lineSpacingTitulo = dados.tipo === 'responsabilidade' ? 4 : 5;
  doc.setFontSize(fontSizeTitulo);
  doc.setTextColor(0, 0, 0);

  const linhasTitulo = doc.splitTextToSize(config.tituloDoc, contentWidth);
  doc.text(linhasTitulo, pageWidth / 2, currentY, { align: 'center' });
  currentY += linhasTitulo.length * lineSpacingTitulo + 6;

  // 5.1 SUB-BLOCO DE IDENTIFICAÇÃO DO PROCESSO (Abaixo do título no modelo Anexo V)
  if (dados.tipo === 'responsabilidade' && textoCompilado.cabecalhoSubBloco) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(0, 0, 0);

    if (textoCompilado.cabecalhoSubBloco.orgao) {
      doc.text(textoCompilado.cabecalhoSubBloco.orgao, marginLeft, currentY);
      currentY += 4.2;
    }
    if (textoCompilado.cabecalhoSubBloco.comissao) {
      doc.text(textoCompilado.cabecalhoSubBloco.comissao, marginLeft, currentY);
      currentY += 4.2;
    }
    if (textoCompilado.cabecalhoSubBloco.processo) {
      doc.text(textoCompilado.cabecalhoSubBloco.processo, marginLeft, currentY);
      currentY += 6;
    }
  }

  // 6. CORPO DO TEXTO
  if (dados.tipo === 'cadastro_responsavel' && textoCompilado.secoesCadastro) {
    for (const secao of textoCompilado.secoesCadastro) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 44, 89);
      doc.text(secao.titulo, marginLeft, currentY);
      currentY += 1.5;
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.25);
      doc.line(marginLeft, currentY, pageWidth - marginRight, currentY);
      currentY += 4.5;

      for (const item of secao.linhas) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.8);
        doc.setTextColor(30, 41, 59);
        const labelTxt = `${item.label} `;
        const labelW = doc.getTextWidth(labelTxt);
        doc.text(labelTxt, marginLeft, currentY);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(15, 23, 42);
        const valLines = doc.splitTextToSize(item.valor || '-', Math.max(40, contentWidth - labelW));
        doc.text(valLines, marginLeft + labelW, currentY);
        currentY += Math.max(1, valLines.length) * 4.3;
      }
      currentY += 3.5;
    }

    // 4. DECLARAÇÃO DE DESIGNAÇÃO
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 44, 89);
    doc.text('4. DECLARAÇÃO DE DESIGNAÇÃO', marginLeft, currentY);
    currentY += 1.5;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.line(marginLeft, currentY, pageWidth - marginRight, currentY);
    currentY += 4.8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    const textoDesig =
      dados.textoPersonalizado?.trim() ||
      textoCompilado.declaracaoDesignacao ||
      '';
    const linhasDesig = doc.splitTextToSize(textoDesig, contentWidth);
    doc.text(linhasDesig, marginLeft, currentY, { maxWidth: contentWidth, align: 'justify' });
    currentY += linhasDesig.length * 4.5 + 4;
  } else {
    const fontSizeCorpo = dados.tipo === 'responsabilidade' ? 8.5 : 10;
    const lineSpacingCorpo = dados.tipo === 'responsabilidade' ? 3.9 : 5.2;
    const gapParagrafo = dados.tipo === 'responsabilidade' ? 3.2 : 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSizeCorpo);
    doc.setTextColor(15, 23, 42);

    const paragrafos = dados.textoPersonalizado?.trim()
      ? dados.textoPersonalizado.split('\n\n')
      : textoCompilado.paragrafos;

    for (const p of paragrafos) {
      const linhas = doc.splitTextToSize(p, contentWidth);
      doc.text(linhas, marginLeft, currentY, { maxWidth: contentWidth, align: 'justify' });
      currentY += linhas.length * lineSpacingCorpo + gapParagrafo;
    }
  }

  // 7. RESSALVA ESPECÍFICA (Ex: Menor Aprendiz)
  if (textoCompilado.ressalvaTexto) {
    currentY += 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(0, 0, 0);

    const linhasRessalva = doc.splitTextToSize(textoCompilado.ressalvaTexto, contentWidth);
    for (let i = 0; i < linhasRessalva.length; i++) {
      if (i > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
      }
      doc.text(linhasRessalva[i], marginLeft + 10, currentY);
      currentY += 5;
    }
    currentY += 5;
  }

  // 8. LOCAL E DATAÇÃO (Conforme modelo: "(Local e data) TIMOTEO-MG, 23/04/2026")
  currentY = dados.tipo === 'cadastro_responsavel' ? Math.max(currentY + 4, 182) : Math.max(currentY + 6, 175);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);

  const cidadeFinal = dados.cidadeEmissao || timbrado.cidadeEmissao || 'TIMOTEO-MG';
  const dataFinal = dados.dataEmissao
    ? formatarDataPorExtensoPt(dados.dataEmissao, cidadeFinal)
    : formatarDataPorExtensoPt(undefined, cidadeFinal);

  const prefixoData = dados.tipo === 'trabalho_infantil' ? '(Local e data) ' : '';
  doc.text(`${prefixoData}${dataFinal}`, marginLeft, currentY);

  currentY += dados.tipo === 'cadastro_responsavel' ? 8 : 16;

  // 9. ASSINATURAS DO PAPEL TIMBRADO (com imagem e dados cadastrados)
  const nomeRep1 = timbrado.nomeRepresentante || 'Gustavo Henrique Severino Pinto';
  const cpfRep1 = timbrado.cpfRepresentante || '020.313.066-93';
  const cargoRep1 =
    dados.cargoResponsavel?.trim() || timbrado.cargoRepresentante || 'Responsável Legal';

  const nomeRep2 = timbrado.nomeRepresentante2?.trim() || '';
  const cpfRep2 = timbrado.cpfRepresentante2?.trim() || '';
  const cargoRep2 = timbrado.cargoRepresentante2 || 'Representante Legal';

  if (dados.tipo === 'cadastro_responsavel') {
    const gap = 14;
    const colWidth = (contentWidth - gap) / 2;
    const col1Center = marginLeft + colWidth / 2;
    const col2Center = marginLeft + colWidth + gap + colWidth / 2;
    const sigW = 50;
    const sigH = 18;

    if (timbrado.assinaturaImagem && timbrado.assinaturaImagem.startsWith('data:image')) {
      try {
        renderizarImagemProporcional(
          doc,
          timbrado.assinaturaImagem,
          col1Center - sigW / 2,
          currentY,
          sigW,
          sigH
        );
      } catch {}
    }

    const prepostoAssinaturaImg =
      dados.prepostoOrigemAssinatura === 'socio1'
        ? timbrado.assinaturaImagem
        : dados.prepostoOrigemAssinatura === 'socio2'
        ? timbrado.assinaturaImagem2
        : nomeRep2 &&
          textoCompilado.prepostoAssinaturaNome?.toLowerCase() === nomeRep2.toLowerCase()
        ? timbrado.assinaturaImagem2
        : textoCompilado.prepostoAssinaturaNome?.toLowerCase() === nomeRep1.toLowerCase()
        ? timbrado.assinaturaImagem
        : '';

    if (prepostoAssinaturaImg && prepostoAssinaturaImg.startsWith('data:image')) {
      try {
        renderizarImagemProporcional(
          doc,
          prepostoAssinaturaImg,
          col2Center - sigW / 2,
          currentY,
          sigW,
          sigH
        );
      } catch {}
    }

    const linhaY = currentY + sigH + 1;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.25);
    doc.line(col1Center - 35, linhaY, col1Center + 35, linhaY);
    doc.line(col2Center - 35, linhaY, col2Center + 35, linhaY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
    doc.text(nomeRep1.toUpperCase(), col1Center, linhaY + 4, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text(`Responsável Legal / ${cargoRep1}`, col1Center, linhaY + 7.5, { align: 'center' });
    doc.text(`CPF: ${cpfRep1}`, col1Center, linhaY + 11, { align: 'center' });

    const prepNome = textoCompilado.prepostoAssinaturaNome || nomeRep2 || nomeRep1;
    const prepCpf = textoCompilado.prepostoAssinaturaCpf || cpfRep2 || cpfRep1;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
    doc.text(prepNome.toUpperCase(), col2Center, linhaY + 4, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Preposto Designado (Ciente)', col2Center, linhaY + 7.5, { align: 'center' });
    doc.text(`CPF: ${prepCpf}`, col2Center, linhaY + 11, { align: 'center' });
  } else {
    const temDoisRepresentantes = Boolean(
      nomeRep2 && (timbrado.assinaturaImagem2 || timbrado.nomeRepresentante2)
    );

    if (temDoisRepresentantes) {
      const gap = 14;
      const colWidth = (contentWidth - gap) / 2;
      const col1Center = marginLeft + colWidth / 2;
      const col2Center = marginLeft + colWidth + gap + colWidth / 2;
      const sigW = 50;
      const sigH = 18;

      if (timbrado.assinaturaImagem && timbrado.assinaturaImagem.startsWith('data:image')) {
        try {
          renderizarImagemProporcional(
            doc,
            timbrado.assinaturaImagem,
            col1Center - sigW / 2,
            currentY,
            sigW,
            sigH
          );
        } catch {}
      }

      if (timbrado.assinaturaImagem2 && timbrado.assinaturaImagem2.startsWith('data:image')) {
        try {
          renderizarImagemProporcional(
            doc,
            timbrado.assinaturaImagem2,
            col2Center - sigW / 2,
            currentY,
            sigW,
            sigH
          );
        } catch {}
      }

      const linhaY = currentY + sigH + 1;
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.25);
      doc.line(col1Center - 32, linhaY, col1Center + 32, linhaY);
      doc.line(col2Center - 32, linhaY, col2Center + 32, linhaY);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(0, 0, 0);
      doc.text(nomeRep1.toUpperCase(), col1Center, linhaY + 4, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85);
      doc.text(`CPF: ${cpfRep1}`, col1Center, linhaY + 7.5, { align: 'center' });
      doc.text(cargoRep1.toUpperCase(), col1Center, linhaY + 11, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(0, 0, 0);
      doc.text(nomeRep2.toUpperCase(), col2Center, linhaY + 4, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85);
      doc.text(`CPF: ${cpfRep2}`, col2Center, linhaY + 7.5, { align: 'center' });
      doc.text(cargoRep2.toUpperCase(), col2Center, linhaY + 11, { align: 'center' });
    } else {
      // 1 representante centralizado
      const centerX = pageWidth / 2;
      const sigW = 60;
      const sigH = 22;

      if (timbrado.assinaturaImagem && timbrado.assinaturaImagem.startsWith('data:image')) {
        try {
          renderizarImagemProporcional(
            doc,
            timbrado.assinaturaImagem,
            centerX - sigW / 2,
            currentY,
            sigW,
            sigH
          );
        } catch {}
      }

      const linhaY = currentY + sigH + 1;
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.25);
      doc.line(centerX - 45, linhaY, centerX + 45, linhaY);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(0, 0, 0);
      doc.text(nomeRep1.toUpperCase(), centerX, linhaY + 4.5, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85);
      doc.text(`CPF: ${cpfRep1}   •   ${cargoRep1.toUpperCase()}`, centerX, linhaY + 8.5, {
        align: 'center',
      });
      doc.text(
        (timbrado.razaoSocial || 'GWS GLOBAL LIMITADA').toUpperCase(),
        centerX,
        linhaY + 12,
        { align: 'center' }
      );
    }
  }

  // 10. RODAPÉ DO PAPEL TIMBRADO
  if (timbrado.rodapeImagem && timbrado.rodapeImagem.startsWith('data:image')) {
    try {
      const footerH = timbrado.alturaRodapeMm || 18;
      doc.addImage(
        timbrado.rodapeImagem,
        'PNG',
        0,
        pageHeight - footerH,
        pageWidth,
        footerH,
        undefined,
        'FAST'
      );
    } catch {}
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Documento emitido eletronicamente via Sistema GWS GLOBAL • ${new Date().toLocaleDateString('pt-BR')}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' }
    );
  }

  return doc.output('blob');
}

/**
 * Faz download do blob do PDF diretamente
 */
export function baixarBlobDeclaracao(blob: Blob, nomeArquivo: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
