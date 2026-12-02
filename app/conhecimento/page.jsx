'use client';

import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Briefcase, GraduationCap, LoaderCircle, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import LayoutApp from '@/app/componentes/LayoutApp';
import MensagemVazia from '@/app/componentes/MensagemVazia';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { executarAcao } from '@/biblioteca/executarAcao';
import { atualizarMateria, criarMateria, excluirMateria, listarMaterias } from './actions';
import PainelMateria from './componentes/PainelMateria';
import { DIVISAO_PADRAO, DIVISOES, chaveDeId } from './constantes';

const ICONES_DIVISAO = { trabalho: Briefcase, freelancer: BookOpen, estudos: GraduationCap };
const FORMULARIO_VAZIO = { id: null, nome: '', descricao: '' };

export default function PaginaConhecimento() {
  return (
    <LayoutApp
      titulo="Base de conhecimento"
      subtitulo="Matérias, arquivos importados e documentos próprios."
    >
      <ConteudoConhecimento />
    </LayoutApp>
  );
}

function ConteudoConhecimento() {
  const confirmar = useConfirmacao();
  const [divisaoAtiva, definirDivisaoAtiva] = useState(DIVISAO_PADRAO);
  const [materias, definirMaterias] = useState([]);
  const [materiaSelecionadaId, definirMateriaSelecionadaId] = useState(null);
  const [formulario, definirFormulario] = useState(null);
  const [salvando, definirSalvando] = useState(false);
  const [carregando, definirCarregando] = useState(true);
  const [falhouAoCarregar, definirFalhouAoCarregar] = useState(false);

  const carregarMaterias = useCallback(async () => {
    definirCarregando(true);
    const resultado = await executarAcao(listarMaterias);
    if (resultado.sucesso) definirMaterias(resultado.dados);
    definirFalhouAoCarregar(!resultado.sucesso);
    definirCarregando(false);
  }, []);

  useEffect(() => {
    carregarMaterias();
  }, [carregarMaterias]);

  const materiasDaDivisao = materias.filter((materia) => materia.divisao === divisaoAtiva);
  const materiaSelecionada =
    materiasDaDivisao.find((materia) => chaveDeId(materia.id) === chaveDeId(materiaSelecionadaId)) ?? null;

  function trocarDivisao(valor) {
    definirDivisaoAtiva(valor);
    definirMateriaSelecionadaId(null);
    definirFormulario(null);
  }

  async function salvarMateria(evento) {
    evento.preventDefault();
    const dados = { divisao: divisaoAtiva, nome: formulario.nome, descricao: formulario.descricao };

    definirSalvando(true);
    const resultado = formulario.id === null
      ? await executarAcao(criarMateria, dados)
      : await executarAcao(atualizarMateria, formulario.id, dados);
    definirSalvando(false);
    if (!resultado.sucesso) return;

    definirMaterias((atuais) => {
      const semAnterior = atuais.filter((m) => chaveDeId(m.id) !== chaveDeId(resultado.dados.id));
      return [...semAnterior, resultado.dados].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    });
    definirMateriaSelecionadaId(resultado.dados.id);
    definirFormulario(null);
  }

  async function removerMateria(materia) {
    const confirmou = await confirmar({
      titulo: 'Excluir matéria?',
      mensagem: `A matéria "${materia.nome}" será excluída com todos os documentos e arquivos dela. Essa ação não pode ser desfeita.`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (!confirmou) return;

    const resultado = await executarAcao(excluirMateria, materia.id);
    if (!resultado.sucesso) return;

    definirMaterias((atuais) => atuais.filter((m) => chaveDeId(m.id) !== chaveDeId(materia.id)));
    if (chaveDeId(materiaSelecionadaId) === chaveDeId(materia.id)) definirMateriaSelecionadaId(null);
  }

  return (
    <>
      <nav aria-label="Divisões da base" className="mb-5 max-w-full">
        <div role="tablist" className="barra-abas">
          {DIVISOES.map(({ valor, rotulo }) => {
            const Icone = ICONES_DIVISAO[valor] ?? BookOpen;
            const ativa = divisaoAtiva === valor;
            const quantidade = materias.filter((materia) => materia.divisao === valor).length;
            return (
              <button
                key={valor}
                type="button"
                role="tab"
                aria-selected={ativa}
                onClick={() => trocarDivisao(valor)}
                className={`aba ${ativa ? 'aba-ativa' : ''}`}
              >
                <Icone className="size-4" aria-hidden="true" />
                {rotulo}
                <span className="selo">{quantidade}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {carregando && (
        <div className="flex items-center justify-center gap-2 py-24 text-slate-400">
          <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
          Carregando…
        </div>
      )}

      {!carregando && falhouAoCarregar && (
        <div className="cartao flex flex-col items-center gap-4 px-6 py-16 text-center">
          <p className="max-w-md text-sm text-slate-300">
            Não foi possível carregar as matérias. Confira as variáveis do arquivo .env.local e se a migração
            008 foi aplicada no Supabase, depois tente novamente.
          </p>
          <button type="button" className="botao-secundario" onClick={carregarMaterias}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Tentar novamente
          </button>
        </div>
      )}

      {!carregando && !falhouAoCarregar && (
        <div className="grid items-start gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <aside className="cartao space-y-3 p-4 lg:sticky lg:top-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="titulo-secao mb-0">Matérias</h2>
              <button
                type="button"
                className="botao-icone"
                aria-label="Nova matéria"
                onClick={() => definirFormulario(FORMULARIO_VAZIO)}
              >
                <Plus className="size-4" aria-hidden="true" />
              </button>
            </div>

            {formulario && (
              <form onSubmit={salvarMateria} noValidate className="space-y-2 rounded-xl border border-slate-800 p-3">
                <label htmlFor="materia-nome" className="block text-xs font-medium text-slate-400">
                  Nome da matéria
                </label>
                <input
                  id="materia-nome"
                  autoFocus
                  maxLength={120}
                  className="campo-entrada py-2"
                  placeholder="Ex.: Banco de dados"
                  value={formulario.nome}
                  onChange={(evento) => definirFormulario({ ...formulario, nome: evento.target.value })}
                />
                <label htmlFor="materia-descricao" className="block text-xs font-medium text-slate-400">
                  Descrição (opcional)
                </label>
                <textarea
                  id="materia-descricao"
                  rows={2}
                  maxLength={500}
                  className="campo-entrada py-2"
                  value={formulario.descricao}
                  onChange={(evento) => definirFormulario({ ...formulario, descricao: evento.target.value })}
                />
                <div className="flex justify-end gap-2">
                  <button type="button" className="botao-secundario" onClick={() => definirFormulario(null)}>
                    <X className="size-4" aria-hidden="true" />
                    Cancelar
                  </button>
                  <button type="submit" className="botao-primario" disabled={salvando}>
                    {salvando && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
                    Salvar
                  </button>
                </div>
              </form>
            )}

            {materiasDaDivisao.length === 0 ? (
              <p className="px-1 py-4 text-sm text-slate-500">
                Nenhuma matéria em {DIVISOES.find((d) => d.valor === divisaoAtiva)?.rotulo}. Crie a primeira no botão acima.
              </p>
            ) : (
              <ul className="space-y-1">
                {materiasDaDivisao.map((materia) => {
                  const ativa = chaveDeId(materia.id) === chaveDeId(materiaSelecionadaId);
                  return (
                    <li key={materia.id} className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-current={ativa ? 'true' : undefined}
                        onClick={() => definirMateriaSelecionadaId(materia.id)}
                        className={`linha linha-clicavel ${ativa ? 'linha-ativa' : ''}`}
                      >
                        <span className="block wrap-anywhere">{materia.nome}</span>
                      </button>
                      <button
                        type="button"
                        className="botao-icone"
                        aria-label={`Editar ${materia.nome}`}
                        onClick={() =>
                          definirFormulario({ id: materia.id, nome: materia.nome, descricao: materia.descricao ?? '' })
                        }
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="botao-perigo"
                        aria-label={`Excluir ${materia.nome}`}
                        onClick={() => removerMateria(materia)}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          <section className="min-w-0">
            {materiaSelecionada ? (
              <PainelMateria key={materiaSelecionada.id} materia={materiaSelecionada} />
            ) : (
              <MensagemVazia
                titulo={materiasDaDivisao.length > 0 ? 'Selecione uma matéria' : 'Comece criando uma matéria'}
                descricao={
                  materiasDaDivisao.length > 0
                    ? 'Os documentos e arquivos da matéria aparecem aqui.'
                    : DIVISOES.find((d) => d.valor === divisaoAtiva)?.descricao
                }
              />
            )}
          </section>
        </div>
      )}
    </>
  );
}
