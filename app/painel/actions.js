'use server';

import { lerCerebro, lerConfiguracao } from '@/app/celo/dados';
import { protegerAcao } from '@/biblioteca/acoesSupabase';
import { SEMANAS_NO_GRAFICO } from './semanas';
import { lerModulos } from './modulos';

const ATIVIDADES_RECENTES = 8;
const DIA_MS = 24 * 60 * 60 * 1000;

// { instalado: false } antes da migração do módulo; null se a leitura falhar.
async function lerCelo() {
  try {
    const configuracao = await lerConfiguracao();
    if (!configuracao) return { instalado: false };
    const { notas } = await lerCerebro();
    return { instalado: true, tratamento: configuracao.tratamento, cor: configuracao.cor, notas };
  } catch (erro) {
    console.error('Painel: não foi possível ler o Celo.', erro);
    return null;
  }
}

// Tudo o que foi criado nos módulos, do mais novo para o mais antigo.
function listarAtividade(fontes, notas) {
  const itens = [
    ...(fontes.projetos ?? []).map(({ nome, created_at }) => ({ tipo: 'projeto', titulo: nome, quando: created_at })),
    ...(fontes.specs ?? []).map(({ titulo_spec, created_at }) => ({ tipo: 'spec', titulo: titulo_spec, quando: created_at })),
    ...(fontes.documentos ?? []).map(({ titulo, created_at }) => ({ tipo: 'documento', titulo, quando: created_at })),
    ...(fontes.arquivosConhecimento ?? []).map(({ nome, created_at }) => ({ tipo: 'arquivoConhecimento', titulo: nome, quando: created_at })),
    ...(fontes.arquivosDiretorio ?? []).map(({ nome, created_at }) => ({ tipo: 'arquivoReferencia', titulo: nome, quando: created_at })),
    ...notas.map(({ titulo, created_at }) => ({ tipo: 'nota', titulo, quando: created_at })),
  ];
  return itens.sort((a, b) => new Date(b.quando) - new Date(a.quando));
}

const contar = (linhas) => linhas?.length ?? null;
const somar = (linhas) => linhas.reduce((total, { tamanho_bytes }) => total + Number(tamanho_bytes), 0);

export async function carregarPainel() {
  return protegerAcao('Não foi possível carregar o painel.', async () => {
    const [{ fontes, erros }, celo] = await Promise.all([lerModulos(), lerCelo()]);
    // Com todos os módulos fora do ar, uma mensagem ajuda mais do que um painel inteiro vazio.
    if (erros.length === Object.keys(fontes).length) throw erros[0];

    const { projetos, specs, materias, documentos, arquivosConhecimento, arquivosDiretorio } = fontes;
    const atividade = listarAtividade(fontes, celo?.notas ?? []);
    const inicioDoGrafico = Date.now() - (SEMANAS_NO_GRAFICO + 1) * 7 * DIA_MS;

    // Cada número é null quando a fonte dele não pôde ser lida.
    return {
      projetos: projetos?.map(({ id, nome, status }) => ({ id, nome, status })) ?? null,
      specs: contar(specs),
      conhecimento: {
        materias: contar(materias),
        documentos: contar(documentos),
        arquivos: contar(arquivosConhecimento),
      },
      bytesArmazenados:
        arquivosConhecimento && arquivosDiretorio ? somar(arquivosConhecimento) + somar(arquivosDiretorio) : null,
      celo,
      recentes: atividade.slice(0, ATIVIDADES_RECENTES),
      // As semanas são montadas no navegador, no fuso de quem olha.
      movimento: atividade
        .filter(({ quando }) => new Date(quando).getTime() >= inicioDoGrafico)
        .map(({ tipo, quando }) => ({ tipo, quando })),
    };
  });
}
