import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Licitacao, ItemLicitacao, PapelTimbradoConfig } from '../types';
import { formatarMoeda, valorPorExtensoPtBr, formatarDataExtensoPtBr } from './numberToWordsPtBr';
import { extrairBlocosDescricaoFormatada, TextoFormatadoRun } from './sanitizarDescricao';
import { renderizarImagemProporcional } from './pdfImageHelper';

/**
 * Gera um arquivo PDF de alta fidelidade contendo:
 * 1. Papel timbrado dinâmico no cabeçalho e rodapé em todas as páginas.
 * 2. Primeiras informações oficiais do papel timbrado:
 *    - Pregão Eletrônico / Processo Administrativo
 *    - Quadro sublinhado com Razão Social, CNPJ, Inscrição Estadual, Endereço, Telefones, Email e Dados Bancários
 *    - Qualificação e declaração formal do representante legal
 * 3. Tabela Comercial de Preços com cálculo do Total e Valor por Extenso
 * 4. Catálogo Ilustrado em 2 colunas com fotos reais dos produtos
 */
const cederFramePdf = () => new Promise<void>(resolve => setTimeout(resolve, 18));

export async function gerarArquivoPdf(
  licitacao: Licitacao,
  itens: ItemLicitacao[],
  timbrado: PapelTimbradoConfig,
  onProgress?: (progresso: number) => void
): Promise<Blob> {
  onProgress?.(6);
  await cederFramePdf();

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210 mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297 mm
  const marginLeft = 15;
  const marginRight = 15;
  const contentWidth = pageWidth - marginLeft - marginRight; // 180 mm

  const headerHeight = timbrado.cabecalhoImagem ? (timbrado.alturaCabecalhoMm || 28) : 8;
  const footerHeight = timbrado.rodapeImagem ? (timbrado.alturaRodapeMm || 18) : 14;

  const topMargin = headerHeight + 5;
  const bottomMargin = pageHeight - footerHeight - 5;

  const totalGeral = itens.reduce(
    (acc, it) => acc + (it.valor_total || it.quantidade * it.valor_unitario),
    0
  );
  const totalFormatado = formatarMoeda(totalGeral);
  const extenso = valorPorExtensoPtBr(totalGeral);

  // Dados com fallback da GWS GLOBAL LIMITADA
  const razaoSocial = timbrado.razaoSocial || 'GWS GLOBAL LIMITADA';
  const cnpj = timbrado.cnpj || '53.080.207/0001-80';
  const inscricaoEstadual = timbrado.inscricaoEstadual || '47724530033';
  const endereco = timbrado.endereco || 'Rua Alpercata Nº 261 – Ana Malaquias Timoteo – mg';
  const telefone = timbrado.telefone || '(31) 9 86949588 - (31) 9 99240111';
  const email = timbrado.email || 'gwsgloballimitada@gmail.com';
  const banco = timbrado.banco || 'Nubank';
  const agencia = timbrado.agencia || '0001';
  const contaCorrente = timbrado.contaCorrente || '176199733-6';

  const nomeRep = timbrado.nomeRepresentante || 'Gustavo Henrique Severino Pinto';
  const rgRep = timbrado.rgRepresentante || '20035238 expedido pela PC/MG';
  const cpfRep = timbrado.cpfRepresentante || '020.313.066.93';
  const endRep = timbrado.enderecoRepresentante || 'rua Estrelinha, Nº 180, no bairro Macuco, na cidade de Timoteo-MG, Cep 35181726';

  const nomeRep2 = timbrado.nomeRepresentante2?.trim() || '';
  const rgRep2 = timbrado.rgRepresentante2?.trim() || '';
  const cpfRep2 = timbrado.cpfRepresentante2?.trim() || '';
  const endRep2 = timbrado.enderecoRepresentante2?.trim() || endereco;

  let currentY = topMargin;

  // =========================================================================
  // 1. PRIMEIRAS INFORMAÇÕES DO PAPEL TIMBRADO (PADRÃO FONTE ARIAL TAMANHO 12)
  // =========================================================================

  // Linha 1: Modalidade & Processo/Pregão
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);
  const modLabel = `${licitacao.modalidade || 'Pregão Eletrônico'} `;
  doc.text(modLabel, marginLeft, currentY + 4.5);
  doc.setFont('helvetica', 'bold');
  const pregaoTexto = licitacao.processo_pregao || 'Nº 0019/26-A';
  const offsetMod = doc.getTextWidth(modLabel);
  doc.text(pregaoTexto, marginLeft + offsetMod, currentY + 4.5);

  // Linha 2: Processo Administrativo / Órgão
  currentY += 6.5;
  doc.setFont('helvetica', 'normal');
  doc.text('Processo / Órgão: ', marginLeft, currentY + 4.5);
  doc.setFont('helvetica', 'bold');
  const procTexto = licitacao.orgao || 'Nº 0038/2026';
  doc.text(procTexto, marginLeft + 42, currentY + 4.5);

  currentY += 9;

  // Tabela com Linhas Sublinhadas e Bordas (Exata como na imagem)
  const linhasTabela = [
    { rotulo: 'RAZÃO SOCIAL:', valor: razaoSocial, bold: true },
    { rotulo: 'CNPJ:', valor: cnpj, bold: false },
    { rotulo: 'INSCRIÇÃO ESTADUAL', valor: inscricaoEstadual, bold: false },
    { rotulo: 'ENDEREÇO:', valor: endereco, bold: false },
    { rotulo: 'TELEFONE:', valor: telefone, bold: false },
    { rotulo: 'EMAIL:', valor: email, bold: false },
    { rotulo: 'BANCO (NOME/Nº):', valor: banco, bold: false },
    { rotulo: 'AGÊNCIA Nº:', valor: agencia, bold: false },
    { rotulo: 'CONTA CORRENTE Nº:', valor: contaCorrente, bold: false },
  ];

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);

  // Borda superior da tabela
  doc.line(marginLeft, currentY, marginLeft + contentWidth, currentY);

  const alturaLinha = 5.2;
  linhasTabela.forEach(item => {
    currentY += alturaLinha;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text(item.rotulo, marginLeft + 1.5, currentY - 1.4);

    doc.setFont('helvetica', item.bold ? 'bold' : 'normal');
    const offsetValor = item.rotulo.length > 18 ? 58 : 45;
    doc.text(item.valor, marginLeft + offsetValor, currentY - 1.4);

    // Linha divisória horizontal
    doc.line(marginLeft, currentY, marginLeft + contentWidth, currentY);
  });

  currentY += 5;

  // Parágrafo de Abertura / Declaração do Representante Legal (Padrão Arial 12)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);

  const textoAbertura = nomeRep2
    ? `A empresa ${razaoSocial}, inscrita no CNPJ sob o nº ${cnpj}, sediada na ${endereco}, neste ato representada por seus representantes legais, ${nomeRep}, portador(a) do documento de identidade RG nº ${rgRep}, inscrito(a) no CPF nº ${cpfRep}, residente e domiciliado na ${endRep}, e ${nomeRep2}, portador(a) do documento de identidade RG nº ${rgRep2 || '---'}, inscrito(a) no CPF nº ${cpfRep2 || '---'}, residente e domiciliado na ${endRep2}, vêm apresentar Proposta Comercial para a participação no processo indicado acima, conforme abaixo discriminado:`
    : `A empresa ${razaoSocial}, inscrita no CNPJ sob o nº ${cnpj}, sediada na ${endereco}, neste ato representado(a) por ${nomeRep}, portador(a) do documento de identidade RG nº ${rgRep}, inscrito(a) no CPF nº ${cpfRep}, residente e domiciliado na ${endRep}, vem apresentar Proposta Comercial para a participação no processo indicado acima, conforme abaixo discriminado:`;

  const splitAbertura = doc.splitTextToSize(textoAbertura, contentWidth);
  doc.text(splitAbertura, marginLeft, currentY, { align: 'justify', maxWidth: contentWidth });

  currentY += splitAbertura.length * 5.2 + 5;

  // =========================================================================
  // 2. TABELA COMERCIAL DE PREÇOS
  // =========================================================================
  const tableData = itens.map(it => [
    it.num_item.toString(),
    it.descricao_curta,
    it.marca,
    Math.round(it.quantidade).toLocaleString('pt-BR'), // ESTRITAMENTE número inteiro
    formatarMoeda(it.valor_unitario),
    formatarMoeda(it.valor_total),
  ]);

  autoTable(doc, {
    startY: currentY,
    head: [['Item', 'Descrição do Objeto', 'Marca / Fabricante', 'Qtd.', 'Valor Unit.', 'Valor Total']],
    body: tableData,
    foot: [
      [
        {
          content: 'TOTAL GERAL DA PROPOSTA:',
          colSpan: 5,
          styles: { halign: 'right', fontStyle: 'bold', textColor: [15, 44, 89], fontSize: 11 },
        },
        {
          content: totalFormatado,
          styles: { halign: 'right', fontStyle: 'bold', textColor: [15, 44, 89], fontSize: 11 },
        },
      ],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [15, 44, 89], // #0F2C59
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 10,
      halign: 'center',
    },
    footStyles: {
      fillColor: [226, 232, 240], // #E2E8F0
      textColor: [15, 44, 89],
      fontSize: 11,
    },
    bodyStyles: {
      fontSize: 10,
      cellPadding: 2.2,
      font: 'helvetica',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      1: { cellWidth: 58 },
      2: { cellWidth: 28 },
      3: { halign: 'center', cellWidth: 13 },
      4: { halign: 'right', cellWidth: 33, cellPadding: { top: 2.2, right: 1.8, bottom: 2.2, left: 1.5 } },
      5: { halign: 'right', cellWidth: 36, cellPadding: { top: 2.2, right: 1.8, bottom: 2.2, left: 1.5 } },
    },
    didParseCell: (data) => {
      const colIdx = data.column.index;
      const ehCelulaNumerica =
        (data.section === 'body' && (colIdx === 0 || colIdx === 3 || colIdx === 4 || colIdx === 5)) ||
        (data.section === 'foot' && colIdx === 5);

      if (!ehCelulaNumerica) return;

      const texto = Array.isArray(data.cell.text) ? data.cell.text.join(' ') : String(data.cell.text || '');
      if (!texto.trim()) return;

      const colWidths: Record<number, number> = { 0: 12, 3: 13, 4: 33, 5: 36 };
      const larguraColuna = colWidths[colIdx] ?? 30;
      const padH = colIdx === 4 || colIdx === 5 ? 3.3 : 4.4;
      const larguraUtil = Math.max(8, larguraColuna - padH - 0.6);

      const fontSizeBase = data.section === 'foot' ? 11 : 10;
      doc.setFont('helvetica', data.section === 'foot' ? 'bold' : 'normal');
      doc.setFontSize(fontSizeBase);
      const larguraTexto = doc.getTextWidth(texto);

      if (larguraTexto > larguraUtil) {
        const ajustado = Math.max(7, Math.floor((fontSizeBase * (larguraUtil / larguraTexto)) * 10) / 10);
        data.cell.styles.fontSize = ajustado;
      }
    },
    margin: { left: marginLeft, right: marginRight, top: topMargin, bottom: footerHeight + 8 },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  // Posição final após a tabela
  // @ts-expect-error lastAutoTable is injected by jspdf-autotable
  const finalY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 4 : currentY + 30;
  currentY = finalY;

  onProgress?.(20);
  await cederFramePdf();

  // Se estiver próximo da margem inferior, quebra página
  if (currentY + 45 > bottomMargin) {
    doc.addPage();
    currentY = topMargin;
  }

  // Box Valor por Extenso
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginLeft, currentY, contentWidth, 12, 1.5, 1.5, 'FD');

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Valor Total por Extenso:', marginLeft + 3, currentY + 7);

  doc.setFont('helvetica', 'italic');
  doc.setTextColor(15, 44, 89);
  const textoExtensoCompleto = `${totalFormatado} (${extenso})`;
  const splitExtenso = doc.splitTextToSize(textoExtensoCompleto, contentWidth - 54);
  doc.text(splitExtenso, marginLeft + 50, currentY + 7);

  currentY += 16;

  // =========================================================================
  // PRAZOS, CONDIÇÕES, DECLARAÇÃO TRABALHISTA E DATA DE EMISSÃO (FONTE 12)
  // =========================================================================
  const prazoEntrega = timbrado.prazoEntrega || 'Conforme Aviso de Dispensa Eletrônica e Termo de Referência.';
  const prazoValidade = timbrado.prazoValidade || '90 Dias';
  const declaracaoTrab = timbrado.declaracaoTrabalhista || 'Declaro que a proposta apresentada compreende a integralidade dos custos para atendimento dos direitos trabalhistas assegurados na Constituição Federal, nas leis trabalhistas, nas normas infralegais, nas convenções coletivas de trabalho e nos termos de ajustamento de conduta vigentes na data de entrega das propostas.';
  const cidadeEmissao = timbrado.cidadeEmissao || 'Timóteo - MG';
  // Prioridade de Data para o Documento Oficial da Proposta:
  // 1. Data individualizada definida para esta licitação (data_proposta)
  // 2. Data de cadastro desta licitação (data_cadastro)
  // 3. Data de emissão do papel timbrado
  const dataReferencia = licitacao.data_proposta || licitacao.data_cadastro || timbrado.dataEmissao;
  const dataEmissaoTexto = formatarDataExtensoPtBr(dataReferencia, cidadeEmissao);

  const temAssinatura = !!(timbrado.assinaturaImagem && timbrado.assinaturaImagem.startsWith('data:image'));
  const espacoAssinatura = temAssinatura ? 44 : 28;
  const espacoTermosEstimado = 42;

  // Se não couber os termos + assinatura na página atual, quebra para a próxima
  if (currentY + espacoTermosEstimado + espacoAssinatura > bottomMargin) {
    doc.addPage();
    currentY = topMargin + 8;
  }

  // PRAZO DE ENTREGA
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(0, 0, 0);
  const rotuloEntrega = 'PRAZO DE ENTREGA: ';
  doc.text(rotuloEntrega, marginLeft, currentY);
  const wRotuloEntrega = doc.getTextWidth(rotuloEntrega);
  doc.setFont('helvetica', 'normal');
  doc.text(prazoEntrega, marginLeft + wRotuloEntrega, currentY);
  currentY += 6;

  // PRAZO DE VALIDADE DA PROPOSTA
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  const rotuloValidade = 'PRAZO DE VALIDADE DA PROPOSTA: ';
  doc.text(rotuloValidade, marginLeft, currentY);
  const wRotuloValidade = doc.getTextWidth(rotuloValidade);
  doc.setFont('helvetica', 'normal');
  doc.text(prazoValidade, marginLeft + wRotuloValidade, currentY);
  currentY += 7;

  // DECLARAÇÃO TRABALHISTA
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  const linhasDeclaracao = doc.splitTextToSize(declaracaoTrab, contentWidth);
  doc.text(linhasDeclaracao, marginLeft, currentY, { align: 'justify', maxWidth: contentWidth });
  currentY += (linhasDeclaracao.length * 4.8) + 7;

  // DATA DA EMISSÃO DO DOCUMENTO
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(dataEmissaoTexto, pageWidth / 2, currentY, { align: 'center' });
  currentY += 8;

  // Bloco de Assinatura Oficial (com imagem da assinatura se fornecida)
  if (currentY + espacoAssinatura > bottomMargin) {
    doc.addPage();
    currentY = topMargin + 10;
  }

  if (nomeRep2) {
    // ESTRUTURA DUPLA DE ASSINATURA (2 REPRESENTANTES LADO A LADO)
    const gap = 10;
    const colWidth = (contentWidth - gap) / 2; // ~85mm
    const col1Center = marginLeft + colWidth / 2;
    const col2Center = marginLeft + colWidth + gap + colWidth / 2;

    const sigW = 54;
    const sigH = 18;

    // Assinatura 1
    if (timbrado.assinaturaImagem) {
      try {
        renderizarImagemProporcional(
          doc,
          timbrado.assinaturaImagem,
          col1Center - sigW / 2,
          currentY + 1,
          sigW,
          sigH
        );
      } catch (e) {
        console.error('Erro ao renderizar assinatura 1 no PDF:', e);
      }
    }

    // Assinatura 2
    if (timbrado.assinaturaImagem2) {
      try {
        renderizarImagemProporcional(
          doc,
          timbrado.assinaturaImagem2,
          col2Center - sigW / 2,
          currentY + 1,
          sigW,
          sigH
        );
      } catch (e) {
        console.error('Erro ao renderizar assinatura 2 no PDF:', e);
      }
    }

    const linhaY = currentY + (timbrado.assinaturaImagem || timbrado.assinaturaImagem2 ? sigH + 2 : 10);

    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.3);

    // Linha 1 e Linha 2
    doc.line(col1Center - 40, linhaY, col1Center + 40, linhaY);
    doc.line(col2Center - 40, linhaY, col2Center + 40, linhaY);

    // Textos Coluna 1
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(0, 0, 0);
    const splitRazao1 = doc.splitTextToSize(razaoSocial, 72);
    doc.text(splitRazao1[0] || razaoSocial, col1Center, linhaY + 4.5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`${nomeRep}`, col1Center, linhaY + 8.5, { align: 'center' });
    doc.text(`Representante Legal • CPF: ${cpfRep}`, col1Center, linhaY + 12.5, { align: 'center' });

    // Textos Coluna 2
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(0, 0, 0);
    const splitRazao2 = doc.splitTextToSize(razaoSocial, 72);
    doc.text(splitRazao2[0] || razaoSocial, col2Center, linhaY + 4.5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`${nomeRep2}`, col2Center, linhaY + 8.5, { align: 'center' });
    doc.text(`Representante Legal • CPF: ${cpfRep2 || cnpj}`, col2Center, linhaY + 12.5, { align: 'center' });

    currentY = linhaY + 17;
  } else {
    // ASSINATURA ÚNICA CENTRALIZADA
    if (temAssinatura && timbrado.assinaturaImagem) {
      try {
        const sigWidth = 64; // mm
        const sigHeight = 20; // mm
        const sigX = (pageWidth - sigWidth) / 2;
        const sigY = currentY + 1;
        renderizarImagemProporcional(
          doc,
          timbrado.assinaturaImagem,
          sigX,
          sigY,
          sigWidth,
          sigHeight
        );
        currentY += sigHeight + 1;
      } catch (e) {
        console.error('Erro ao renderizar imagem da assinatura no PDF:', e);
        currentY += 6;
      }
    } else {
      currentY += 8;
    }

    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.3);
    doc.line(pageWidth / 2 - 50, currentY + 2, pageWidth / 2 + 50, currentY + 2);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.text(razaoSocial, pageWidth / 2, currentY + 6.5, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(71, 85, 105);
    doc.text(`${nomeRep} — Representante Legal`, pageWidth / 2, currentY + 11.5, { align: 'center' });
    doc.text(`CNPJ: ${cnpj}`, pageWidth / 2, currentY + 16, { align: 'center' });
    currentY += 18;
  }

  // =========================================================================
  // SEÇÃO 2: ANEXO - CATÁLOGO E ESPECIFICAÇÕES TÉCNICAS (EM NOVA PÁGINA)
  // =========================================================================
  if (itens.length > 0) {
    doc.addPage();
    currentY = topMargin;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 44, 89);
    doc.text('ANEXO - CATÁLOGO E ESPECIFICAÇÕES TÉCNICAS DOS PRODUTOS', pageWidth / 2, currentY + 4, { align: 'center' });
    currentY += 8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Apresentamos abaixo a documentação fotográfica e as especificações técnicas detalhadas em conformidade com o Edital:',
      pageWidth / 2,
      currentY,
      { align: 'center' }
    );
    currentY += 7;

    onProgress?.(26);
    await cederFramePdf();

    const passoYieldItens = Math.max(1, Math.ceil(itens.length / 14));

    // Renderizar cada item do catálogo técnico com imagem centralizada no topo e especificações embaixo (Fonte 12)
    for (let idx = 0; idx < itens.length; idx++) {
      const item = itens[idx];
      const specsTextX = marginLeft + 6;
      const specsTextWidth = contentWidth - 12;

      // Extrai a descrição técnica separando em tópicos/parágrafos com formatação preservada
      const topicos = extrairTopicosEspecificacao(
        item.descricao_tecnica || item.descricao_curta,
        specsTextWidth,
        doc
      );

      // 1. Cabeçalho do item (título e número do item no catálogo técnico - Arial 12 Negrito)
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      const tituloLinhas = doc.splitTextToSize(`ITEM ${item.num_item} — ${item.descricao_curta}`, contentWidth - 12);
      const tituloHeight = tituloLinhas.length * 5.2;
      const headerTotalHeight = 4 + tituloHeight + 2;

      // 2. Dimensões da Caixa da Foto Centralizada (com respiro confortável antes do texto)
      const photoBoxWidth = 70; // mm
      const photoBoxHeight = 42; // mm
      const photoBoxSpacing = 11; // mm (evita que a foto fique colada ao primeiro parágrafo)
      const specsLabelHeight = 7.5; // mm

      // Altura total da parte superior (cabeçalho + foto centralizada + rótulo specs)
      const topBlockHeight = headerTotalHeight + photoBoxHeight + photoBoxSpacing + specsLabelHeight;

      const totalSpecsHeight = topicos.reduce((acc, t) => acc + t.alturaTotal, 0);
      const totalNeededHeight = topBlockHeight + totalSpecsHeight + 4;

      // Se o espaço restante na página não couber o bloco superior com folga, abre nova página
      if (currentY + Math.min(totalNeededHeight, topBlockHeight + 15) > bottomMargin) {
        doc.addPage();
        currentY = topMargin;
      }

      const espacoDisponivelNaPagina = bottomMargin - currentY;

      if (totalNeededHeight <= espacoDisponivelNaPagina) {
        // CABE INTEIRO NA PÁGINA ATUAL:
        const cardHeight = totalNeededHeight;

        // Moldura do Cartão do Item
        doc.setDrawColor(203, 213, 225); // #CBD5E1
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(marginLeft, currentY, contentWidth, cardHeight, 1.5, 1.5, 'FD');

        // Título do Item no topo
        const itemHeaderY = currentY + 5.5;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 44, 89);
        doc.text(tituloLinhas, marginLeft + 6, itemHeaderY);

        // Imagem Centralizada em Cima
        const photoX = marginLeft + (contentWidth - photoBoxWidth) / 2;
        const photoY = currentY + headerTotalHeight;

        doc.setFillColor(248, 250, 252); // #F8FAFC
        doc.setDrawColor(226, 232, 240); // #E2E8F0
        doc.roundedRect(photoX, photoY, photoBoxWidth, photoBoxHeight, 1.5, 1.5, 'FD');

        if (item.caminho_imagem && item.caminho_imagem.startsWith('data:image')) {
          try {
            renderizarImagemProporcional(
              doc,
              item.caminho_imagem,
              photoX + 2,
              photoY + 2,
              photoBoxWidth - 4,
              photoBoxHeight - 4
            );
          } catch {
            desenharPlaceholderFoto(doc, photoX + 2, photoY + 2, photoBoxWidth - 4, photoBoxHeight - 4);
          }
        } else {
          desenharPlaceholderFoto(doc, photoX + 2, photoY + 2, photoBoxWidth - 4, photoBoxHeight - 4);
        }

        // Especificações Técnicas Completas em Baixo (Arial 12)
        const specsStartY = photoY + photoBoxHeight + photoBoxSpacing;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 44, 89);
        doc.text('Especificações Técnicas Completas:', specsTextX, specsStartY);

        let specsCurrentY = specsStartY + 6.5;
        for (const topico of topicos) {
          specsCurrentY = desenharTopico(doc, topico, specsTextX, specsCurrentY);
        }

        currentY += cardHeight + 6;
      } else {
        // DESCRIÇÃO EXTENSA: FLUI ENTRE PÁGINAS SEM TRUNCAR NENHUM TÓPICO
        const cardHeightP1 = espacoDisponivelNaPagina;
        const availableHeightForSpecs = cardHeightP1 - topBlockHeight - 4;

        let acumAltura = 0;
        let topicosP1Count = 0;
        for (let t = 0; t < topicos.length; t++) {
          if (acumAltura + topicos[t].alturaTotal <= availableHeightForSpecs) {
            acumAltura += topicos[t].alturaTotal;
            topicosP1Count++;
          } else {
            break;
          }
        }
        if (topicosP1Count === 0 && topicos.length > 0) {
          topicosP1Count = 1;
        }

        const topicosP1 = topicos.slice(0, topicosP1Count);
        const topicosRestantes = topicos.slice(topicosP1Count);

        // Moldura Parte 1
        doc.setDrawColor(203, 213, 225);
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(marginLeft, currentY, contentWidth, cardHeightP1, 1.5, 1.5, 'FD');

        // Cabeçalho Parte 1 (Arial 12 Negrito)
        const itemHeaderY = currentY + 5.5;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 44, 89);
        doc.text(tituloLinhas, marginLeft + 6, itemHeaderY);

        // Imagem Centralizada Parte 1
        const photoX = marginLeft + (contentWidth - photoBoxWidth) / 2;
        const photoY = currentY + headerTotalHeight;

        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(photoX, photoY, photoBoxWidth, photoBoxHeight, 1.5, 1.5, 'FD');

        if (item.caminho_imagem && item.caminho_imagem.startsWith('data:image')) {
          try {
            renderizarImagemProporcional(
              doc,
              item.caminho_imagem,
              photoX + 2,
              photoY + 2,
              photoBoxWidth - 4,
              photoBoxHeight - 4
            );
          } catch {
            desenharPlaceholderFoto(doc, photoX + 2, photoY + 2, photoBoxWidth - 4, photoBoxHeight - 4);
          }
        } else {
          desenharPlaceholderFoto(doc, photoX + 2, photoY + 2, photoBoxWidth - 4, photoBoxHeight - 4);
        }

        // Tópicos da Página 1 (Arial 12)
        const specsStartY = photoY + photoBoxHeight + photoBoxSpacing;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 44, 89);
        doc.text('Especificações Técnicas Completas:', specsTextX, specsStartY);

        let specsCurrentY = specsStartY + 6.5;
        for (const topico of topicosP1) {
          specsCurrentY = desenharTopico(doc, topico, specsTextX, specsCurrentY);
        }

        // CONTINUAÇÃO EM PÁGINA SEGUINTE PARA OS TÓPICOS RESTANTES (mantém toda formatação rica)
        let restantes = [...topicosRestantes];
        while (restantes.length > 0) {
          doc.addPage();
          currentY = topMargin;

          const totalPageHeight = bottomMargin - topMargin;
          const topicosReavaliados = restantes;

          let acumCont = 0;
          let countThisPage = 0;
          const availableContHeight = totalPageHeight - 24;

          for (let c = 0; c < topicosReavaliados.length; c++) {
            if (acumCont + topicosReavaliados[c].alturaTotal <= availableContHeight) {
              acumCont += topicosReavaliados[c].alturaTotal;
              countThisPage++;
            } else {
              break;
            }
          }
          if (countThisPage === 0 && topicosReavaliados.length > 0) {
            countThisPage = 1;
          }

          const chunk = topicosReavaliados.slice(0, countThisPage);
          restantes = topicosReavaliados.slice(countThisPage);

          const chunkSpecsHeight = chunk.reduce((acc, t) => acc + t.alturaTotal, 0);
          const continuationCardHeight = Math.min(totalPageHeight, chunkSpecsHeight + 16);

          doc.setDrawColor(203, 213, 225);
          doc.setFillColor(255, 255, 255);
          doc.roundedRect(marginLeft, currentY, contentWidth, continuationCardHeight, 1.5, 1.5, 'FD');

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(12);
          doc.setTextColor(15, 44, 89);
          doc.text(`ITEM ${item.num_item} — Especificações Técnicas (Continuação)`, marginLeft + 6, currentY + 6.5);

          let contY = currentY + 12;
          for (const topico of chunk) {
            contY = desenharTopico(doc, topico, marginLeft + 6, contY);
          }

          currentY += continuationCardHeight + 5;
        }
      }

      const progressoItem = 26 + Math.round(((idx + 1) / itens.length) * 54);
      onProgress?.(progressoItem);
      if ((idx + 1) % passoYieldItens === 0 || idx === itens.length - 1) {
        await cederFramePdf();
      }
    }
  } else {
    onProgress?.(80);
    await cederFramePdf();
  }

  // =========================================================================
  // CARIMBO DINÂMICO DE CABEÇALHO E RODAPÉ EM TODAS AS PÁGINAS
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  const passoYieldPaginas = Math.max(1, Math.ceil(totalPages / 4));

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    doc.setPage(pageNum);

    // 1. Aplica Cabeçalho no topo da página
    if (timbrado.cabecalhoImagem && timbrado.cabecalhoImagem.startsWith('data:image')) {
      try {
        doc.addImage(
          timbrado.cabecalhoImagem,
          'PNG',
          0,
          0,
          pageWidth,
          headerHeight,
          undefined,
          'FAST'
        );
      } catch (e) {
        console.error('Erro ao renderizar imagem do cabeçalho na página', pageNum, e);
      }
    }

    // 2. Aplica Rodapé na base da página
    if (timbrado.rodapeImagem && timbrado.rodapeImagem.startsWith('data:image')) {
      try {
        doc.addImage(
          timbrado.rodapeImagem,
          'PNG',
          0,
          pageHeight - footerHeight,
          pageWidth,
          footerHeight,
          undefined,
          'FAST'
        );
      } catch (e) {
        console.error('Erro ao renderizar imagem do rodapé na página', pageNum, e);
      }
    } else {
      // Rodapé tipográfico limpo caso não haja imagem gráfica enviada
      doc.setDrawColor(203, 213, 225);
      doc.line(marginLeft, pageHeight - 12, pageWidth - marginRight, pageHeight - 12);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `${razaoSocial} • CNPJ: ${cnpj} • ${email} • Tel: ${telefone}`,
        marginLeft,
        pageHeight - 7
      );
    }

    // 3. Numeração discreta no canto inferior direito
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Página ${pageNum} de ${totalPages}`,
      pageWidth - marginRight,
      pageHeight - 7,
      { align: 'right' }
    );

    const progressoPagina = 80 + Math.round((pageNum / totalPages) * 14);
    onProgress?.(progressoPagina);
    if (pageNum % passoYieldPaginas === 0 || pageNum === totalPages) {
      await cederFramePdf();
    }
  }

  onProgress?.(96);
  await cederFramePdf();

  return doc.output('blob');
}

/**
 * Auxiliar para desenhar placeholder visual elegante quando o item não tiver foto
 */
function desenharPlaceholderFoto(doc: jsPDF, x: number, y: number, w: number, h: number) {
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(x, y, w, h, 1, 1, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text('[Foto do Produto]', x + w / 2, y + h / 2, { align: 'center' });
}

interface TopicoEspecificacao {
  tipo: 'topico' | 'paragrafo' | 'vazio';
  marcador?: string;
  linhasFormatadas: TextoFormatadoRun[][];
  alturaTotal: number;
}

function obterEstiloFontePdf(run: TextoFormatadoRun): 'normal' | 'bold' | 'italic' | 'bolditalic' {
  if (run.bold && run.italic) return 'bolditalic';
  if (run.bold) return 'bold';
  if (run.italic) return 'italic';
  return 'normal';
}

function mesclarSegmentosLinha(runs: TextoFormatadoRun[]): TextoFormatadoRun[] {
  const resultado: TextoFormatadoRun[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const prev = resultado[resultado.length - 1];
    if (
      prev &&
      !!prev.bold === !!run.bold &&
      !!prev.italic === !!run.italic &&
      !!prev.underline === !!run.underline &&
      !!prev.isRotuloDestaque === !!run.isRotuloDestaque
    ) {
      prev.text += run.text;
    } else {
      resultado.push({ ...run });
    }
  }
  return resultado;
}

/**
 * Quebra múltiplos runs formatados em linhas ajustadas à largura disponível no PDF
 */
function quebrarRunsEmLinhas(
  doc: jsPDF,
  runs: TextoFormatadoRun[],
  maxWidth: number,
  fontSize = 12
): TextoFormatadoRun[][] {
  doc.setFontSize(fontSize);

  const tokens: TextoFormatadoRun[] = [];
  for (const run of runs) {
    const partes = run.text.match(/\S+|\s+/g) || [];
    for (const parte of partes) {
      tokens.push({ ...run, text: parte });
    }
  }

  const linhas: TextoFormatadoRun[][] = [];
  let linhaAtual: TextoFormatadoRun[] = [];
  let larguraAtual = 0;

  const finalizarLinha = () => {
    while (linhaAtual.length > 0 && !linhaAtual[linhaAtual.length - 1].text.trim()) {
      linhaAtual.pop();
    }
    if (linhaAtual.length > 0) {
      linhas.push(mesclarSegmentosLinha(linhaAtual));
    }
    linhaAtual = [];
    larguraAtual = 0;
  };

  for (const token of tokens) {
    const ehEspaco = !token.text.trim();
    if (ehEspaco && linhaAtual.length === 0) {
      continue;
    }

    doc.setFont('helvetica', obterEstiloFontePdf(token));
    const tokenWidth = doc.getTextWidth(token.text);

    if (larguraAtual + tokenWidth <= maxWidth) {
      linhaAtual.push(token);
      larguraAtual += tokenWidth;
      continue;
    }

    if (ehEspaco) {
      finalizarLinha();
      continue;
    }

    if (linhaAtual.length > 0) {
      finalizarLinha();
    }

    // Se uma única palavra/URL for maior que toda a largura, quebra caractere a caractere
    if (tokenWidth > maxWidth) {
      let pedaco = '';
      for (const ch of token.text) {
        const w = doc.getTextWidth(pedaco + ch);
        if (w > maxWidth && pedaco) {
          linhas.push([{ ...token, text: pedaco }]);
          pedaco = ch;
        } else {
          pedaco += ch;
        }
      }
      if (pedaco) {
        linhaAtual.push({ ...token, text: pedaco });
        larguraAtual = doc.getTextWidth(pedaco);
      }
    } else {
      linhaAtual.push(token);
      larguraAtual = tokenWidth;
    }
  }

  finalizarLinha();
  return linhas.length > 0 ? linhas : [[]];
}

/**
 * Processa a descrição técnica preservando formatação (negrito, itálico, sublinhado e listas)
 */
function extrairTopicosEspecificacao(
  textoRaw: string,
  textWidth: number,
  doc: jsPDF
): TopicoEspecificacao[] {
  const blocos = extrairBlocosDescricaoFormatada(textoRaw);
  if (blocos.length === 0) return [];

  const specsLineHeight = 5.2; // mm por linha para fonte Arial 12
  const espacoEntreTopicos = 2.0; // mm entre tópicos distintos
  const topicos: TopicoEspecificacao[] = [];

  for (const bloco of blocos) {
    if (bloco.tipo === 'vazio') {
      topicos.push({
        tipo: 'vazio',
        linhasFormatadas: [],
        alturaTotal: 2.5,
      });
      continue;
    }

    const indentWidth = bloco.tipo === 'topico' ? 6.0 : 0;
    const availableWidth = Math.max(25, textWidth - indentWidth);
    const linhasFormatadas = quebrarRunsEmLinhas(doc, bloco.runs, availableWidth, 12);
    const alturaTotal = (linhasFormatadas.length * specsLineHeight) + espacoEntreTopicos;

    topicos.push({
      tipo: bloco.tipo,
      marcador: bloco.marcador,
      linhasFormatadas,
      alturaTotal,
    });
  }

  return topicos;
}

/**
 * Desenha um tópico ou parágrafo individual com formatação mista e marcadores nítidos (Arial 12)
 */
function desenharTopico(
  doc: jsPDF,
  topico: TopicoEspecificacao,
  textX: number,
  startY: number
): number {
  if (topico.tipo === 'vazio') {
    return startY + topico.alturaTotal;
  }

  const specsLineHeight = 5.2; // mm para fonte 12
  const indent = topico.tipo === 'topico' ? 6.0 : 0;
  const contentX = textX + indent;
  let lineY = startY;

  // 1. Desenhar marcador do tópico
  if (topico.tipo === 'topico') {
    if (/^\d+[\.\)]$/.test(topico.marcador || '')) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 44, 89);
      doc.text(topico.marcador!, textX, lineY);
    } else {
      doc.setFillColor(15, 44, 89);
      doc.circle(textX + 2.0, lineY - 1.4, 0.75, 'F');
    }
  }

  // 2. Desenhar as linhas formatadas (negrito, itálico, sublinhado)
  for (const linhaRuns of topico.linhasFormatadas) {
    let cursorX = contentX;

    for (const seg of linhaRuns) {
      const estilo = obterEstiloFontePdf(seg);
      doc.setFont('helvetica', estilo);
      doc.setFontSize(12);

      if (seg.isRotuloDestaque) {
        doc.setTextColor(15, 44, 89);
      } else if (seg.bold) {
        doc.setTextColor(15, 23, 42);
      } else {
        doc.setTextColor(51, 65, 85);
      }

      doc.text(seg.text, cursorX, lineY);
      const segW = doc.getTextWidth(seg.text);

      if (seg.underline && seg.text.trim().length > 0) {
        if (seg.isRotuloDestaque) {
          doc.setDrawColor(15, 44, 89);
        } else if (seg.bold) {
          doc.setDrawColor(15, 23, 42);
        } else {
          doc.setDrawColor(51, 65, 85);
        }
        doc.setLineWidth(0.28);
        doc.line(cursorX, lineY + 0.9, cursorX + segW, lineY + 0.9);
      }

      cursorX += segW;
    }

    lineY += specsLineHeight;
  }

  return lineY + 1.8;
}

export function baixarBlobPdf(blob: Blob, nomeArquivo: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
