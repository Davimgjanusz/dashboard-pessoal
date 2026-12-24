'use server';

import * as XLSX from 'xlsx';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import JSZip from 'jszip';

export async function processarArquivoDocumento(buffer, nomeArquivo) {
  try {
    const extensao = nomeArquivo.split('.').pop().toLowerCase();

    if (['.md', '.txt', '.markdown'].includes(`.${extensao}`)) {
      const texto = Buffer.from(buffer).toString('utf-8');
      return { sucesso: true, conteudo: texto };
    }

    if (extensao === 'pdf') {
      return await extrairTextoPDF(buffer);
    }

    if (extensao === 'docx') {
      return await extrairTextoDocx(buffer);
    }

    if (['.xlsx', '.xls', '.csv'].includes(`.${extensao}`)) {
      return await lerPlanilha(buffer, extensao);
    }

    if (extensao === 'zip') {
      return await descompactarZip(buffer);
    }

    return {
      sucesso: false,
      erro: `Tipo de arquivo .${extensao} não suportado.`,
    };
  } catch (erro) {
    console.error('Erro ao processar arquivo:', erro);
    return {
      sucesso: false,
      erro: 'Erro ao processar o arquivo. Tente novamente.',
    };
  }
}

async function extrairTextoPDF(buffer) {
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  try {
    const resultado = await parser.getText();
    return { sucesso: true, conteudo: resultado.text };
  } catch (erro) {
    console.error('Erro ao extrair PDF:', erro);
    return { sucesso: false, erro: 'Erro ao processar PDF.' };
  } finally {
    await parser.destroy();
  }
}

async function extrairTextoDocx(buffer) {
  try {
    const resultado = await mammoth.extractRawText({ arrayBuffer: buffer });
    return { sucesso: true, conteudo: resultado.value };
  } catch (erro) {
    console.error('Erro ao extrair DOCX:', erro);
    return { sucesso: false, erro: 'Erro ao processar arquivo DOCX.' };
  }
}

async function lerPlanilha(buffer, extensao) {
  try {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    let conteudo = '';

    workbook.SheetNames.forEach((planilha) => {
      conteudo += `# ${planilha}\n\n`;
      const dados = XLSX.utils.sheet_to_csv(workbook.Sheets[planilha]);
      conteudo += dados + '\n\n';
    });

    return { sucesso: true, conteudo };
  } catch (erro) {
    console.error('Erro ao ler planilha:', erro);
    return { sucesso: false, erro: 'Erro ao processar planilha.' };
  }
}

async function descompactarZip(buffer) {
  try {
    const zip = new JSZip();
    await zip.loadAsync(buffer);

    const documentos = [];

    for (const [caminho, arquivo] of Object.entries(zip.files)) {
      if (arquivo.dir) continue;

      const extensao = caminho.split('.').pop().toLowerCase();
      if (!['.md', '.txt', '.markdown'].includes(`.${extensao}`)) continue;

      const conteudo = await arquivo.async('string');
      const nome = caminho.split('/').pop().replace(/\.(md|txt|markdown)$/i, '');

      documentos.push({
        titulo: nome || caminho,
        conteudo,
      });
    }

    if (documentos.length === 0) {
      return {
        sucesso: false,
        erro: 'Nenhum arquivo .md ou .txt encontrado no ZIP.',
      };
    }

    return { sucesso: true, documentos };
  } catch (erro) {
    console.error('Erro ao descompactar ZIP:', erro);
    return { sucesso: false, erro: 'Erro ao processar arquivo ZIP.' };
  }
}
