'use server';

import { GoogleGenAI } from '@google/genai';
import { obterClienteSupabase } from '@/biblioteca/clienteSupabase';
import { baixarArquivoOriginal } from '@/app/desenvolvimento/armazenamentoArquivos';

// Os PDFs vão em base64 (cerca de 33% maior), então o total bruto fica abaixo do limite de requisição do Gemini.
const LIMITE_PDFS_BYTES = 10 * 1024 * 1024;

// Inicializa o SDK do Gemini pegando a chave do ambiente
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function montarDocumentosDoProjeto(supabase, projetoId) {
  const { data: documentos, error } = await supabase
    .from('projeto_documentos')
    .select('titulo, conteudo, arquivo_caminho, arquivo_tipo')
    .eq('projeto_id', projetoId)
    .order('created_at');
  if (error) throw new Error('Erro ao carregar documentos');

  const partesPdf = [];
  const blocos = [];
  let bytesPdf = 0;

  for (const documento of documentos) {
    if (documento.arquivo_tipo === 'application/pdf' && documento.arquivo_caminho) {
      try {
        const buffer = await baixarArquivoOriginal(documento.arquivo_caminho);
        if (bytesPdf + buffer.length <= LIMITE_PDFS_BYTES) {
          bytesPdf += buffer.length;
          partesPdf.push({
            inlineData: { mimeType: 'application/pdf', data: buffer.toString('base64') },
          });
          blocos.push(`### ${documento.titulo}\n(PDF anexo a esta mensagem)`);
          continue;
        }
      } catch (erro) {
        console.error('Erro ao baixar PDF do projeto:', erro);
      }
    }
    blocos.push(`### ${documento.titulo}\n${documento.conteudo}`);
  }

  return { partesPdf, blocos };
}

export async function gerarSpecAction(dadosRecebidos) {
  try {
    const { projeto_id, titulo_spec, ferramenta_ids, intuito } = dadosRecebidos;

    const supabase = obterClienteSupabase();

    const { data: projeto, error: erroProjeto } = await supabase
      .from('projetos')
      .select('*')
      .eq('id', projeto_id)
      .single();

    if (erroProjeto || !projeto) {
      throw new Error('Projeto não encontrado');
    }

    const { data: ferramentas, error: erroFerramentas } = await supabase
      .from('ferramentas')
      .select('*')
      .in('id', ferramenta_ids);

    if (erroFerramentas) {
      throw new Error('Erro ao carregar ferramentas');
    }

    const { partesPdf, blocos } = await montarDocumentosDoProjeto(supabase, projeto_id);

    const ferramentasTexto = ferramentas.map((f) => f.nome).join(', ');
    const secaoDocumentos =
      blocos.length > 0
        ? `\n      Documentos do projeto (use-os como fonte principal de requisitos e contexto):\n\n${blocos.join('\n\n')}\n`
        : '';

    const prompt = `
      Atue como um Arquiteto de Software Sênior especializado nas melhores práticas de desenvolvimento em JavaScript e Next.js.
      Com base nos dados e preferências fornecidos abaixo, crie um arquivo "spec.md" extremamente detalhado,
      limpo e estruturado para orientar outra IA a executar a codificação do projeto do zero:

      - **Nome do Projeto:** ${projeto.nome}
      - **Título da Especificação:** ${titulo_spec}
      - **Ferramentas / Libs selecionadas:** ${ferramentasTexto || 'Nenhuma ferramenta selecionada'}
      - **Intuito / Descrição do Projeto:** ${intuito}
      ${secaoDocumentos}
      O conteúdo retornado deve ser estritamente em formato Markdown puro, contendo:
      1. Visão Geral e Objetivos
      2. Arquitetura de Pastas Sugerida (padrão Next.js App Router)
      3. Modelagem de Dados / Schema Inicial
      4. Passo a Passo de Implementação
      5. Regras de Ouro de Código e Boas Práticas
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: [{ text: prompt }, ...partesPdf] }],
    });

    if (!response.text) {
      throw new Error('Resposta vazia do Gemini');
    }

    return {
      sucesso: true,
      specGerado: response.text
    };

  } catch (erro) {
    console.error('Erro ao gerar especificação com o Gemini:', erro);
    return {
      sucesso: false,
      erro: erro.message || 'Não foi possível gerar o arquivo de especificação.'
    };
  }
}
