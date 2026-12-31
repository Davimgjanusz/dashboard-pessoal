'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import MensagemVazia from '@/app/componentes/MensagemVazia';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { mesDe, nomeDoMes } from '../meses';
import { Indicador, Proporcao } from './Blocos';
import FormularioMeta from './FormularioMeta';
import { useValores } from './Valores';

const SITUACOES = {
  concluida: { selo: 'Concluída', classe: 'text-sucesso' },
  cabe: { selo: 'Cabe na sobra', classe: 'text-sucesso' },
  disputa: { selo: 'Só cabe sozinha', classe: 'selo-alerta' },
  naoCabe: { selo: 'Não cabe na sobra', classe: 'selo-alerta' },
  vencida: { selo: 'Prazo vencido', classe: 'selo-alerta' },
  semHistorico: { selo: 'Sem histórico', classe: '' },
  semConta: { selo: 'Conta não encontrada', classe: 'selo-alerta' },
};

function explicar({ situacao, chegada, prazo, conjunta }) {
  if (situacao === 'concluida') return 'Você já tem o valor desta meta.';
  if (situacao === 'vencida') return 'O prazo passou. Edite a meta para escolher um novo mês.';
  if (situacao === 'semConta') return 'O saldo da conta escolhida não veio nesta leitura.';
  if (situacao === 'semHistorico') return 'A comparação com a sua sobra aparece depois do primeiro mês inteiro no extrato.';
  if (!chegada) return 'No ritmo atual não dá para prever a chegada: não está sobrando o suficiente.';
  const base = conjunta ? 'Dividindo a sua sobra média entre as metas' : 'Se guardar toda a sua sobra média';
  return `${base}, você chega em ${nomeDoMes(chegada)}${chegada > prazo ? ', depois do prazo' : ''}.`;
}

function Meta({ meta, conjunta, aoEditar, aoExcluir }) {
  const { dinheiro } = useValores();
  const { nome, valor, prazo, guardado, contaNome, porMes, situacao } = meta;
  const { selo, classe } = SITUACOES[situacao];
  const semSaldo = situacao === 'semConta';

  return (
    <section className="cartao">
      <header className="cartao-cabecalho flex-nowrap">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold wrap-anywhere text-texto">{nome}</h2>
          <p className="texto-apoio">até {nomeDoMes(prazo)}</p>
        </div>
        <div className="flex shrink-0">
          <button type="button" className="botao-icone" aria-label={`Editar ${nome}`} onClick={aoEditar}>
            <Pencil className="size-4" aria-hidden="true" />
          </button>
          <button type="button" className="botao-perigo" aria-label={`Excluir ${nome}`} onClick={aoExcluir}>
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      </header>
      <div className="cartao-corpo space-y-3">
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <span className="text-texto tabular-nums">
              {semSaldo ? '—' : dinheiro(guardado)} <span className="text-texto-fraco">de {dinheiro(valor)}</span>
            </span>
            {!semSaldo && <span className="meta">{Math.min(100, Math.floor((guardado / valor) * 100))}%</span>}
          </div>
          <Proporcao fracao={semSaldo ? 0 : guardado / valor} />
          {contaNome && <p className="texto-apoio mt-1">Guardado em: {contaNome}</p>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {porMes > 0 && !semSaldo ? (
            <p className="text-sm text-texto-suave">
              Guardar <strong className="font-semibold text-texto tabular-nums">{dinheiro(porMes)}</strong> por mês
            </p>
          ) : (
            <span />
          )}
          <span className={`selo ${classe}`}>{selo}</span>
        </div>
        <p className="text-sm text-texto-fraco">{explicar({ ...meta, conjunta })}</p>
      </div>
    </section>
  );
}

export default function AbaMetas({ financas, salvar }) {
  const { dinheiro } = useValores();
  const confirmar = useConfirmacao();
  // undefined: fechado; null: meta nova.
  const [emEdicao, definirEmEdicao] = useState(undefined);
  const { metas, sobraMedia, contasDasMetas, hoje } = financas;
  const conjunta = metas.itens.filter(({ porMes, contaAusente }) => porMes > 0 && !contaAusente).length > 1;
  const folga = sobraMedia && sobraMedia.valor - metas.totalPorMes;

  async function excluir({ id, nome }) {
    const confirmou = await confirmar({
      titulo: 'Excluir meta?',
      mensagem: `A meta "${nome}" será excluída. Essa ação não pode ser desfeita.`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (confirmou) await salvar({ acao: 'excluirMeta', id });
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button type="button" className="botao-primario" onClick={() => definirEmEdicao(null)}>
          <Plus className="size-4" aria-hidden="true" />
          Nova meta
        </button>
      </div>

      {metas.itens.length === 0 ? (
        <MensagemVazia
          titulo="Crie a sua primeira meta"
          descricao="Diga quanto quer juntar e até quando. O dashboard compara com o que sobra de verdade todo mês."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Indicador
              rotulo="Sobra média por mês"
              valor={dinheiro(sobraMedia?.valor)}
              detalhe={sobraMedia ? `em ${sobraMedia.meses} ${sobraMedia.meses === 1 ? 'mês inteiro' : 'meses inteiros'}` : 'ainda sem um mês inteiro'}
            />
            <Indicador rotulo="As metas pedem por mês" valor={dinheiro(metas.totalPorMes)} detalhe="somando as que estão no prazo" />
            <Indicador
              rotulo={folga < 0 ? 'Falta por mês' : 'Folga por mês'}
              valor={dinheiro(folga === null ? null : Math.abs(folga))}
              detalhe={folga < 0 ? 'para cumprir todas no prazo' : 'depois de guardar para as metas'}
            />
          </div>
          <div className="grid items-start gap-6 md:grid-cols-2">
            {metas.itens.map((meta) => (
              <Meta key={meta.id} meta={meta} conjunta={conjunta} aoEditar={() => definirEmEdicao(meta)} aoExcluir={() => excluir(meta)} />
            ))}
          </div>
          <p className="texto-apoio">As contas não supõem rendimento do dinheiro guardado.</p>
        </>
      )}

      {emEdicao !== undefined && (
        <FormularioMeta
          meta={emEdicao}
          contas={contasDasMetas}
          mesAtual={mesDe(hoje)}
          salvar={salvar}
          aoFechar={() => definirEmEdicao(undefined)}
        />
      )}
    </div>
  );
}
