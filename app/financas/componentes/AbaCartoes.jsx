'use client';

import { useState } from 'react';
import { ChevronRight, RotateCcw, X } from 'lucide-react';
import { diaEMes } from '@/app/celo/rotina/datas';
import { nomeDoMes } from '../meses';
import { Cartao, Proporcao, Vazio } from './Blocos';
import { useValores } from './Valores';

const USO_ALTO_DO_LIMITE = 0.8;

function Linha({ rotulo, children }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <dt className="text-texto-suave">{rotulo}</dt>
      <dd className="text-right text-texto tabular-nums">{children}</dd>
    </div>
  );
}

function CartaoDeCredito({ cartao }) {
  const { dinheiro } = useValores();
  const { nome, instituicao, faturaAtual, ultimaVencida, moeda } = cartao;
  const { limite = null, limiteDisponivel = null, vencimento, restante = null } = faturaAtual ?? {};
  const usado = limite > 0 && limiteDisponivel !== null ? limite - limiteDisponivel : null;

  return (
    <Cartao titulo={nome} apoio={instituicao}>
      <p className="text-sm text-texto-suave">Fatura atual, {faturaAtual?.oficial ? 'valor do banco' : 'valor aproximado'}</p>
      <p className="mt-1 text-2xl font-semibold text-texto">{dinheiro(faturaAtual?.valor, { moeda })}</p>
      <dl className="mt-3 space-y-1.5">
        {faturaAtual?.fechamento && <Linha rotulo="Fechamento">{diaEMes(faturaAtual.fechamento)}</Linha>}
        {vencimento && <Linha rotulo="Vencimento">{diaEMes(vencimento)}</Linha>}
        {restante !== null && <Linha rotulo="Falta pagar">{dinheiro(restante, { moeda })}</Linha>}
        {ultimaVencida && (
          <Linha rotulo={`Fatura de ${diaEMes(ultimaVencida.vencimento)}`}>{dinheiro(ultimaVencida.valor, { moeda })}</Linha>
        )}
        {usado !== null && (
          <div>
            <Linha rotulo="Limite usado">
              {dinheiro(usado, { moeda })} de {dinheiro(limite, { moeda })}
            </Linha>
            <Proporcao fracao={usado / limite} alerta={usado / limite > USO_ALTO_DO_LIMITE} />
          </div>
        )}
      </dl>
    </Cartao>
  );
}

function Assinatura({ assinatura, salvar }) {
  const { dinheiro } = useValores();
  const [salvando, definirSalvando] = useState(false);
  const { id, descricao, conta, valor, frequencia, possivel, cobrancas, proximoDia, dispensada } = assinatura;
  const rotulo = dispensada ? 'Voltar a mostrar' : 'Não é assinatura';
  const Icone = dispensada ? RotateCcw : X;

  async function alternar() {
    definirSalvando(true);
    await salvar({ acao: 'dispensarAssinatura', id, dispensar: !dispensada });
    definirSalvando(false);
  }

  return (
    <li className="flex items-center gap-3 border-t border-borda py-2.5 first:border-t-0">
      <div className="min-w-0 flex-1">
        <p className={`text-sm wrap-anywhere ${dispensada ? 'text-texto-fraco' : 'text-texto'}`}>{descricao}</p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-texto-fraco">
          <span>
            {conta} · {cobrancas} cobranças · próxima perto de {diaEMes(proximoDia)}
          </span>
          {possivel && !dispensada && <span className="selo selo-alerta">possível</span>}
        </p>
      </div>
      <span className="text-right text-sm whitespace-nowrap text-texto tabular-nums">
        {dinheiro(valor)}
        <span className="text-xs text-texto-fraco"> / {frequencia === 'anual' ? 'ano' : 'mês'}</span>
      </span>
      <button
        type="button"
        className="botao-icone shrink-0"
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

function Assinaturas({ assinaturas, salvar }) {
  const { dinheiro } = useValores();
  const ativas = assinaturas?.filter(({ dispensada }) => !dispensada) ?? [];
  const dispensadas = assinaturas?.filter(({ dispensada }) => dispensada) ?? [];
  const certas = ativas.filter(({ possivel }) => !possivel);
  const somar = (campo) => certas.reduce((total, item) => total + item[campo], 0);

  return (
    <Cartao
      titulo="Assinaturas"
      apoio="Encontradas pelas cobranças que se repetem no extrato"
      acao={
        certas.length > 0 && (
          <p className="text-right text-xs text-texto-suave tabular-nums">
            {dinheiro(somar('porMes'))} por mês · {dinheiro(somar('porAno'))} por ano
          </p>
        )
      }
    >
      {!assinaturas && <Vazio>Não foi possível ler o extrato agora.</Vazio>}
      {assinaturas && ativas.length === 0 && <Vazio>Nenhuma cobrança que se repete foi encontrada.</Vazio>}
      <ul>
        {ativas.map((assinatura) => (
          <Assinatura key={assinatura.id} assinatura={assinatura} salvar={salvar} />
        ))}
      </ul>
      {ativas.some(({ possivel }) => possivel) && (
        <p className="texto-apoio mt-2">As marcadas como “possível” têm só duas cobranças e ficam fora da soma.</p>
      )}
      {dispensadas.length > 0 && (
        <details className="rotina-recolhido mt-3">
          <summary>
            <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
            Dispensadas ({dispensadas.length})
          </summary>
          <ul className="px-2">
            {dispensadas.map((assinatura) => (
              <Assinatura key={assinatura.id} assinatura={assinatura} salvar={salvar} />
            ))}
          </ul>
        </details>
      )}
    </Cartao>
  );
}

function Parcelas({ parcelas }) {
  const { dinheiro } = useValores();
  const total = parcelas?.reduce((soma, mes) => soma + mes.total, 0) ?? 0;

  return (
    <Cartao
      titulo="Parcelas a vencer"
      apoio="Compras parceladas nos últimos 13 meses"
      acao={total > 0 && <p className="text-xs text-texto-suave tabular-nums">{dinheiro(total)} no total</p>}
    >
      {!parcelas && <Vazio>Não foi possível ler as parcelas agora.</Vazio>}
      {parcelas?.length === 0 && <Vazio>Nenhuma parcela a vencer.</Vazio>}
      {parcelas?.map(({ mes, total: totalDoMes, itens }) => (
        <details key={mes} className="rotina-recolhido">
          <summary>
            <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
            <span className="flex-1">{nomeDoMes(mes)}</span>
            <span className="tabular-nums">{dinheiro(totalDoMes)}</span>
          </summary>
          <ul className="space-y-1.5 px-2 pt-1 pb-3">
            {itens.map(({ descricao, valor, numero, total: quantidade }, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 wrap-anywhere">
                  {descricao}
                  {numero && quantidade && <span className="meta"> {numero}/{quantidade}</span>}
                </span>
                <span className="whitespace-nowrap tabular-nums">{dinheiro(valor)}</span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </Cartao>
  );
}

export default function AbaCartoes({ financas, salvar }) {
  const { cartoes, assinaturas, parcelas } = financas;
  return (
    <div className="space-y-6">
      {!cartoes && <Vazio>Não foi possível ler os cartões agora.</Vazio>}
      {cartoes?.length === 0 && <Vazio>Nenhum cartão de crédito conectado no Pierre.</Vazio>}
      {cartoes?.length > 0 && (
        <div className="grid items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
          {cartoes.map((cartao) => (
            <CartaoDeCredito key={cartao.id} cartao={cartao} />
          ))}
        </div>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <Assinaturas assinaturas={assinaturas} salvar={salvar} />
        <Parcelas parcelas={parcelas} />
      </div>
    </div>
  );
}
