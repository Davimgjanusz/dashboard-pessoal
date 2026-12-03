'use server';

import { exigirDados, protegerAcao } from '@/biblioteca/acoesSupabase';
import { obterClienteSupabase } from '@/biblioteca/clienteSupabase';
import { caminhoDaPasta } from './desenvolvimento/diretorioUtils';

// Lista as imagens de todo o dashboard, com o endereço fixo de cada uma.
// Serve aos dois editores de Markdown: uma imagem do Diretório pode ser usada
// num documento da base de conhecimento, e vice-versa.
export async function listarImagensDisponiveis() {
  return protegerAcao('Não foi possível carregar as imagens.', async () => {
    const supabase = obterClienteSupabase();

    const [respostaDiretorio, respostaPastas, respostaConhecimento, respostaMaterias] = await Promise.all([
      supabase.from('diretorio_arquivos').select('id, nome, tipo_mime, pasta_id').like('tipo_mime', 'image/%'),
      supabase.from('diretorio_pastas').select('id, nome, pasta_pai_id'),
      supabase.from('conhecimento_arquivos').select('id, nome, tipo_mime, materia_id').like('tipo_mime', 'image/%'),
      supabase.from('conhecimento_materias').select('id, nome'),
    ]);

    const arquivosDiretorio = exigirDados(respostaDiretorio);
    const pastas = exigirDados(respostaPastas);
    const arquivosConhecimento = exigirDados(respostaConhecimento);
    const materias = exigirDados(respostaMaterias);

    const doDiretorio = arquivosDiretorio.map((arquivo) => ({
      chave: `diretorio-${arquivo.id}`,
      nome: arquivo.nome,
      url: `/desenvolvimento/arquivo/${arquivo.id}`,
      origem: ['Diretório', caminhoDaPasta(pastas, arquivo.pasta_id)].filter(Boolean).join(' · '),
    }));

    const daBase = arquivosConhecimento.map((arquivo) => {
      const materia = materias.find((m) => String(m.id) === String(arquivo.materia_id));
      return {
        chave: `conhecimento-${arquivo.id}`,
        nome: arquivo.nome,
        url: `/conhecimento/arquivo/${arquivo.id}`,
        origem: ['Base de conhecimento', materia?.nome].filter(Boolean).join(' · '),
      };
    });

    return [...daBase, ...doDiretorio].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  });
}
