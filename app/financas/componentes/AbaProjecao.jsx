'use client';

import { useState } from 'react';
import { LoaderCircle, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import CampoFormulario from '@/app/componentes/CampoFormulario';
import Modal from '@/app/componentes/Modal';
import { lerReais, paraCampo } from '../dinheiro';
import { mesDe, nomeDoMes } from '../meses';
import { preverChegadas, projetar } from '../projecao';
import { Cartao, Indicador, Vazio } from './Blocos';
import GraficoProjecao from './GraficoProjecao';
import Simulacoes from './Simulacoes';
import { useValores } from './Valores';

const HORIZONTES = [3, 6, 12];
const QUALIDADES = {
  inicial: { selo: 'Estimativa inicial', texto: 'Ainda não há um mês inteiro no extrato: a base são os últimos 30 dias.' },
  fraca: { selo: 'Estimativa fraca', texto: 'Há menos de 3 meses inteiros no extrato, então a média ainda pode mudar bastante.' },
};

function FormularioBase({ base, salvar, aoFechar }) {
  const { dinheiro } = useValores();
  const { informada, calculada } = base;
  const [campos, definirCampos] = useState({
    entradas: informada.entradas === null ? '' : paraCampo(informada.entradas),
    gastos: informada.gastos === null ? '' : paraCampo(informada.gastos),
  });
  const [erros, definirErros] = useState({});
  const [salvando, definirSalvando] = useState(false);

  async function enviar(evento) {
    evento.preventDefault();
    const valores = {};
    const encontrados = {};
    for (const [campo, texto] of Object.entries(campos)) {
      valores[campo] = texto.trim() ? lerReais(texto) : null;
      if (texto.trim() && valores[campo] === null) encontrados[campo] = { message: 'Escreva um valor como 1.500,00.' };
    }
    definirErros(encontrados);
    if (Object.keys(encontrados).length > 0) return;

    definirSalvando(true);
    const salvou = await salvar({ acao: 'salvarBase', base: valores });
    definirSalvando(false);
    if (salvou) aoFechar();
  }

  const campo = (nome, rotulo, foco) => (
    <CampoFormulario rotulo={rotulo} idCampo={`base-${nome}`} erro={erros[nome]}>
      <input
        id={`base-${nome}`}
        autoFocus={foco}
        inputMode="decimal"
        className="campo-entrada"
        placeholder={`Pelo extrato: ${dinheiro(calculada[nome])}`}
        aria-invalid={Boolean(erros[nome])}
        value={campos[nome]}
        onChange={(evento) => {
          const { value: valor } = evento.target;
          definirCampos((atuais) => ({ ...atuais, [nome]: valor }));
          definirErros((atuais) => ({ ...atuais, [nome]: undefined }));
        }}
      />
    </CampoFormulario>
  );

  return (
    <Modal
      titulo="Ajustar a base"
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao-secundario" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="formulario-base" className="botao-primario" disabled={salvando}>
            {salvando && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
            Salvar
          </button>
        </>
      }
    >
      <form id="formulario-base" onSubmit={enviar} noValidate className="space-y-4">
        <p className="text-sm text-texto-suave">Deixe em branco para usar o que o extrato mostra.</p>
        {campo('entradas', 'Renda por mês (R$)', true)}
        {campo('gastos', base.temParcelas ? 'Gasto por mês, sem contar parcelas (R$)' : 'Gasto por mês (R$)')}
      </form>
    </Modal>
  );
}

function Componentes({ base, linhas, descontarAplicacoes, aoAjustar }) {
  const { dinheiro } = useValores();
  const somar = (campo) => linhas.reduce((total, linha) => total + linha[campo], 0);
  let origem = 'média do extrato';
  if (base.qualidade === 'inicial') origem = 'últimos 30 dias';
  const origemDe = (campo) => (base.informada[campo] === null ? origem : 'valor que você informou');

  const itens = [
    { rotulo: 'Saldo em conta', detalhe: 'hoje', valor: base.saldoEmConta },
    { rotulo: 'Fatura em aberto', detalhe: base.semFatura ? 'o banco não informou a de todos os cartões' : 'o que falta pagar', valor: -base.faturaAberta },
    { rotulo: 'Entradas por mês', detalhe: origemDe('entradas'), valor: base.entradas },
    {
      rotulo: 'Gastos por mês',
      detalhe: `${origemDe('gastos')}, ${base.temParcelas ? 'sem as parcelas' : 'com as compras parceladas'}`,
      valor: -base.gastos,
    },
    ...(descontarAplicacoes ? [{ rotulo: 'Aplicações por mês', detalhe: `${origem}, já sem os resgates`, valor: -base.aplicacoes }] : []),
    { rotulo: 'Parcelas já assumidas', detalhe: 'soma no período, cada uma no mês em que vence', valor: -somar('parcelas') },
    { rotulo: 'Assinaturas anuais', detalhe: 'soma no período, no mês da cobrança', valor: -somar('anuais') },
  ];

  return (
    <Cartao
      titulo="De onde vem a conta"
      apoio="No mês atual entra só o que ainda falta para chegar à média"
      acao={
        <button type="button" className="botao-secundario" onClick={aoAjustar}>
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          Ajustar a base
        </button>
      }
    >
      <ul className="space-y-3">
        {itens.map(({ rotulo, detalhe, valor }) => (
          <li key={rotulo} className="flex items-baseline justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-texto">{rotulo}</p>
              <p className="text-xs text-texto-fraco">{detalhe}</p>
            </div>
            <span className="text-sm whitespace-nowrap text-texto tabular-nums">{dinheiro(valor + 0)}</span>
          </li>
        ))}
      </ul>
      <p className="texto-apoio mt-4">As assinaturas mensais já estão nos gastos do mês.</p>
    </Cartao>
  );
}

export default function AbaProjecao({ financas, salvar }) {
  const { dinheiro } = useValores();
  const [meses, definirMeses] = useState(6);
  const [descontarAplicacoes, definirDescontarAplicacoes] = useState(true);
  const [simulacoes, definirSimulacoes] = useState([]);
  const [ajustando, definirAjustando] = useState(false);
  const { projecao: base, metas, sobraMedia, hoje } = financas;
  if (!base) return <Vazio>A projeção precisa do saldo e do extrato, e um deles não veio nesta leitura.</Vazio>;

  const mesAtual = mesDe(hoje);
  const atual = projetar(base, { meses, descontarAplicacoes });
  const simulada = simulacoes.length > 0 ? projetar(base, { meses, descontarAplicacoes, simulacoes }) : null;
  const mostrada = simulada ?? atual;
  const comparar = (valor) => (simulada ? `; sem elas, ${dinheiro(valor)}` : '');

  const sobra = sobraMedia?.valor ?? base.entradas - base.gastos;
  const metasAbertas = metas.itens.filter(({ porMes, contaAusente }) => porMes > 0 && !contaAusente);
  const qualidade = QUALIDADES[base.qualidade];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div role="group" aria-label="Período da projeção" className="barra-abas">
          {HORIZONTES.map((opcao) => (
            <button
              key={opcao}
              type="button"
              aria-pressed={meses === opcao}
              className={`aba ${meses === opcao ? 'aba-ativa' : ''}`}
              onClick={() => definirMeses(opcao)}
            >
              {opcao} meses
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-texto-suave">
          <input
            type="checkbox"
            className="size-4 accent-destaque"
            checked={descontarAplicacoes}
            onChange={(evento) => definirDescontarAplicacoes(evento.target.checked)}
          />
          Descontar o que costumo aplicar
        </label>
      </div>

      {qualidade && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-texto-suave">
          <span className="selo selo-alerta">{qualidade.selo}</span>
          {qualidade.texto}
        </p>
      )}
      {mostrada.negativo && (
        <p role="status" className="cartao flex items-start gap-2 px-4 py-3 text-sm text-texto">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-alerta" aria-hidden="true" />
          {simulada ? 'Com as simulações, o' : 'No ritmo atual, o'} saldo fica negativo em {nomeDoMes(mostrada.negativo)}.
          {simulada && !atual.negativo && ' Sem elas, não ficaria.'}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Indicador rotulo="Ponto de partida" valor={dinheiro(atual.inicial)} detalhe="saldo em conta menos a fatura em aberto" />
        <Indicador
          rotulo={`Fim de ${nomeDoMes(mostrada.linhas.at(-1).mes)}`}
          valor={dinheiro(mostrada.final)}
          detalhe={simulada ? `com as simulações${comparar(atual.final)}` : 'saldo previsto'}
        />
        <Indicador
          rotulo="Menor saldo do período"
          valor={dinheiro(mostrada.menor.saldo)}
          detalhe={`no fim de ${nomeDoMes(mostrada.menor.mes)}${comparar(atual.menor.saldo)}`}
        />
      </div>

      <GraficoProjecao linhas={atual.linhas} simuladas={simulada?.linhas ?? null} />
      <Simulacoes
        mesAtual={mesAtual}
        simulacoes={simulacoes}
        definirSimulacoes={definirSimulacoes}
        metas={metasAbertas}
        antes={preverChegadas(metas, { sobra, mesAtual })}
        depois={preverChegadas(metas, { sobra, mesAtual, simulacoes })}
      />
      <Componentes base={base} linhas={atual.linhas} descontarAplicacoes={descontarAplicacoes} aoAjustar={() => definirAjustando(true)} />

      {ajustando && <FormularioBase base={base} salvar={salvar} aoFechar={() => definirAjustando(false)} />}
    </div>
  );
}
