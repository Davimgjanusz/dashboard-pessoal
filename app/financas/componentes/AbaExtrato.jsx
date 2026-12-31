'use client';

import { useMemo, useState } from 'react';
import { CircleCheck, CircleSlash, Search } from 'lucide-react';
import { formatarChave } from '@/app/celo/rotina/datas';
import MensagemVazia from '@/app/componentes/MensagemVazia';
import Paginacao, { usePaginacao } from '@/app/componentes/Paginacao';
import { MOTIVOS } from '../classificar';
import { mesDe, nomeDoMes } from '../meses';
import { normalizar } from '../textos';
import { Vazio } from './Blocos';
import { useValores } from './Valores';

const POR_PAGINA = 25;
const SEM_FILTRO = { busca: '', mes: '', conta: '', categoria: '', sentido: '' };
const SENTIDOS = [
  { valor: 'entrada', rotulo: 'Entradas' },
  { valor: 'saida', rotulo: 'Saídas' },
];

const diferentes = (itens) => [...new Set(itens)];

function Selecao({ rotulo, todos, valor, opcoes, aoMudar }) {
  return (
    <select aria-label={rotulo} className="campo-entrada" value={valor} onChange={(evento) => aoMudar(evento.target.value)}>
      <option value="">{todos}</option>
      {opcoes.map((opcao) => (
        <option key={opcao.valor} value={opcao.valor}>
          {opcao.rotulo}
        </option>
      ))}
    </select>
  );
}

function Lancamento({ lancamento, aoContar }) {
  const { dinheiro } = useValores();
  const [salvando, definirSalvando] = useState(false);
  const { descricao, categoria, conta, dia, valor, moeda, sentido, pendente, motivo } = lancamento;
  const entrou = sentido === 'entrada';
  const rotulo = motivo ? 'Contar nos cálculos' : 'Não contar nos cálculos';
  const Icone = motivo ? CircleCheck : CircleSlash;

  async function alternar() {
    definirSalvando(true);
    await aoContar(lancamento.id, Boolean(motivo));
    definirSalvando(false);
  }

  return (
    <li className="flex items-center gap-3 border-t border-borda py-2.5 first:border-t-0">
      <span className="meta w-14 shrink-0">{formatarChave(dia, { day: '2-digit', month: '2-digit', year: '2-digit' })}</span>
      <div className="min-w-0 flex-1">
        <p className={`text-sm wrap-anywhere ${motivo ? 'text-texto-fraco' : 'text-texto'}`}>{descricao}</p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-texto-fraco">
          <span>
            {categoria} · {conta}
          </span>
          {pendente && <span className="selo">pendente</span>}
          {motivo && <span className="selo">não conta: {MOTIVOS[motivo]}</span>}
        </p>
      </div>
      <span className={`text-right text-sm whitespace-nowrap tabular-nums ${motivo ? 'text-texto-fraco' : entrou ? 'text-sucesso' : 'text-texto'}`}>
        <span className="sr-only">{entrou ? 'Entrada de ' : 'Saída de '}</span>
        {entrou ? '+' : '−'} {dinheiro(valor, { moeda })}
      </span>
      <button
        type="button"
        className={`botao-icone shrink-0 ${motivo === 'outraMoeda' ? 'invisible' : ''}`}
        aria-label={`${rotulo}: ${descricao}`}
        title={rotulo}
        disabled={salvando}
        onClick={alternar}
      >
        <Icone className="size-4" aria-hidden="true" />
      </button>
    </li>
  );
}

function ListaDeLancamentos({ lancamentos, aoContar }) {
  const paginacao = usePaginacao(lancamentos, POR_PAGINA);
  return (
    <>
      <ul>
        {paginacao.itensPagina.map((lancamento) => (
          <Lancamento key={lancamento.id} lancamento={lancamento} aoContar={aoContar} />
        ))}
      </ul>
      <Paginacao nomeLista="lançamentos" tamanho={POR_PAGINA} {...paginacao} />
    </>
  );
}

export default function AbaExtrato({ financas, salvar }) {
  const { dinheiro } = useValores();
  const { lancamentos } = financas;
  const [filtro, definirFiltro] = useState(SEM_FILTRO);
  const mudar = (campo) => (valor) => definirFiltro((atual) => ({ ...atual, [campo]: valor }));

  const opcoes = useMemo(() => {
    const itens = lancamentos ?? [];
    const emOrdem = (campo) =>
      diferentes(itens.map((item) => item[campo]))
        .sort((a, b) => a.localeCompare(b, 'pt-BR'))
        .map((valor) => ({ valor, rotulo: valor }));
    return {
      meses: diferentes(itens.map(({ dia }) => mesDe(dia))).map((mes) => ({ valor: mes, rotulo: nomeDoMes(mes) })),
      contas: emOrdem('conta'),
      categorias: emOrdem('categoria'),
    };
  }, [lancamentos]);

  const filtrados = useMemo(() => {
    const busca = normalizar(filtro.busca);
    return (lancamentos ?? []).filter(
      (item) =>
        (!filtro.mes || mesDe(item.dia) === filtro.mes) &&
        (!filtro.conta || item.conta === filtro.conta) &&
        (!filtro.categoria || item.categoria === filtro.categoria) &&
        (!filtro.sentido || item.sentido === filtro.sentido) &&
        (!busca || normalizar(`${item.descricao} ${item.categoria}`).includes(busca)),
    );
  }, [lancamentos, filtro]);

  if (!lancamentos) return <Vazio>Não foi possível ler o extrato agora.</Vazio>;
  if (lancamentos.length === 0) {
    return <MensagemVazia titulo="Nenhum lançamento" descricao="O banco não enviou lançamentos dos últimos 13 meses." />;
  }

  const somar = (...efeitos) =>
    filtrados.reduce((total, { efeito, valor }) => total + (efeitos.includes(efeito) ? valor : 0), 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))]">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-texto-fraco" aria-hidden="true" />
          <input
            type="search"
            aria-label="Buscar no extrato"
            placeholder="Buscar no extrato"
            className="campo-entrada campo-busca"
            value={filtro.busca}
            onChange={(evento) => mudar('busca')(evento.target.value)}
          />
        </div>
        <Selecao rotulo="Mês" todos="Todos os meses" valor={filtro.mes} opcoes={opcoes.meses} aoMudar={mudar('mes')} />
        <Selecao rotulo="Conta" todos="Todas as contas" valor={filtro.conta} opcoes={opcoes.contas} aoMudar={mudar('conta')} />
        <Selecao rotulo="Categoria" todos="Todas as categorias" valor={filtro.categoria} opcoes={opcoes.categorias} aoMudar={mudar('categoria')} />
        <Selecao rotulo="Tipo" todos="Entradas e saídas" valor={filtro.sentido} opcoes={SENTIDOS} aoMudar={mudar('sentido')} />
      </div>

      {filtrados.length === 0 ? (
        <MensagemVazia titulo="Nada encontrado" descricao="Nenhum lançamento combina com esses filtros." />
      ) : (
        <section className="cartao">
          <header className="cartao-cabecalho">
            <h2 className="titulo-cartao">Lançamentos</h2>
            <p className="text-xs text-texto-suave tabular-nums">
              Entradas {dinheiro(somar('entrada'))} · Saídas {dinheiro(somar('gasto') - somar('estorno'))}
            </p>
          </header>
          <div className="cartao-corpo">
            {/* A chave volta para a primeira página quando o filtro muda. */}
            <ListaDeLancamentos
              key={JSON.stringify(filtro)}
              lancamentos={filtrados}
              aoContar={(id, contar) => salvar({ acao: 'contarLancamento', id, contar })}
            />
          </div>
        </section>
      )}
    </div>
  );
}
