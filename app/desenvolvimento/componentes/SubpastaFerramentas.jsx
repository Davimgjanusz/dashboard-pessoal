'use client';

import { useState } from 'react';
import { desvincularFerramentaDoProjeto, vincularFerramentaAoProjeto } from '../actions';
import { CATEGORIAS_FERRAMENTA } from '../constantes';
import { executarAcao } from '../executarAcao';
import MensagemVazia from './MensagemVazia';

export default function SubpastaFerramentas({
  projetoId,
  ferramentas,
  idsVinculados,
  definirIdsVinculados,
}) {
  const [idEmAlteracao, definirIdEmAlteracao] = useState(null);

  async function alternarVinculo(ferramenta) {
    const idTexto = String(ferramenta.id);
    const estavaVinculada = idsVinculados.includes(idTexto);
    const acao = estavaVinculada ? desvincularFerramentaDoProjeto : vincularFerramentaAoProjeto;
    const remover = (atuais) => atuais.filter((id) => id !== idTexto);
    const adicionar = (atuais) => [...atuais, idTexto];

    // A marcação muda na hora e só é desfeita se o banco recusar a alteração.
    definirIdsVinculados(estavaVinculada ? remover : adicionar);
    definirIdEmAlteracao(ferramenta.id);
    const resultado = await executarAcao(acao, projetoId, ferramenta.id);
    definirIdEmAlteracao(null);
    if (!resultado.sucesso) definirIdsVinculados(estavaVinculada ? adicionar : remover);
  }

  if (ferramentas.length === 0) {
    return (
      <MensagemVazia
        titulo="O catálogo está vazio"
        descricao="Cadastre tecnologias na aba Ferramentas para vinculá-las a este projeto."
      />
    );
  }

  return (
    <div className="space-y-6">
      {CATEGORIAS_FERRAMENTA.map(({ valor, rotulo }) => {
        const ferramentasDaCategoria = ferramentas.filter(({ categoria }) => categoria === valor);
        if (ferramentasDaCategoria.length === 0) return null;

        return (
          <fieldset key={valor}>
            <legend className="mb-2 text-sm font-semibold text-slate-400">{rotulo}</legend>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {ferramentasDaCategoria.map((ferramenta) => (
                <label
                  key={ferramenta.id}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-800 px-3 py-2 text-sm text-slate-200 transition-colors hover:bg-slate-800 has-checked:border-indigo-500"
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-indigo-500"
                    checked={idsVinculados.includes(String(ferramenta.id))}
                    disabled={idEmAlteracao === ferramenta.id}
                    onChange={() => alternarVinculo(ferramenta)}
                  />
                  <span className="min-w-0 wrap-anywhere">{ferramenta.nome}</span>
                </label>
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
