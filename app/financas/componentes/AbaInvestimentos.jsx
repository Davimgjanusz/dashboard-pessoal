'use client';

import { TriangleAlert } from 'lucide-react';
import { chaveDoDia, contarDias, formatarHora } from '@/app/celo/rotina/datas';
import MensagemVazia from '@/app/componentes/MensagemVazia';
import { dataCompleta } from '../meses';
import { Cartao, Indicador, Proporcao, Vazio } from './Blocos';
import { useValores } from './Valores';

const emPorcentagem = (fracao) => fracao.toLocaleString('pt-BR', { style: 'percent', maximumFractionDigits: 1 });
const contarAplicacoes = (n) => `${n} ${n === 1 ? 'aplicação' : 'aplicações'}`;

// "102% do CDI", "13,5% ao ano" ou os dois juntos.
function descreverTaxa({ taxa, indice, taxaAnual }) {
  const escrever = (numero) => numero.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  return [taxa && indice && `${escrever(taxa)}% do ${indice}`, taxaAnual && `${escrever(taxaAnual)}% ao ano`]
    .filter(Boolean)
    .join(' + ');
}

function descreverPrazo(dias) {
  if (dias === 0) return 'hoje';
  if (dias === 1) return 'amanhã';
  return dias < 60 ? `em ${dias} dias` : `em ${Math.round(dias / 30)} meses`;
}

function Configurar() {
  return (
    <Cartao titulo="Ligar a carteira de investimentos" apoio="O Pierre não entrega a carteira. Ela vem do Pluggy Passport.">
      <ol className="list-decimal space-y-2 pl-5 text-sm text-texto-suave">
        <li>
          Entre em{' '}
          <a href="https://passport.pluggy.ai" target="_blank" rel="noreferrer" className="text-destaque hover:underline">
            passport.pluggy.ai
          </a>{' '}
          e conecte o seu banco.
        </li>
        <li>Na conexão, ative “Acesso via API”.</li>
        <li>Copie os três valores para PLUGGY_CLIENT_ID, PLUGGY_CLIENT_SECRET e PLUGGY_ITEM_ID, no arquivo .env.</li>
        <li>Reinicie o servidor do dashboard.</li>
      </ol>
    </Cartao>
  );
}

function Resumo({ total, quantidade }) {
  const { dinheiro } = useValores();
  const { liquido, bruto, impostos, rendimento, percentual, semRendimento } = total;
  let detalheDoRendimento = 'o banco não informou o valor aplicado';
  if (percentual !== null) detalheDoRendimento = `${emPorcentagem(percentual)} do que foi aplicado, antes dos impostos`;
  if (percentual !== null && semRendimento > 0) detalheDoRendimento += `; ${contarAplicacoes(semRendimento)} fora da conta`;

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Indicador rotulo="Total líquido" valor={dinheiro(liquido)} detalhe={`em ${contarAplicacoes(quantidade)}`} />
      <Indicador rotulo="Total bruto" valor={dinheiro(bruto)} detalhe="antes dos impostos" />
      <Indicador rotulo="Impostos" valor={dinheiro(impostos)} detalhe="IR e IOF se resgatasse agora" />
      <Indicador rotulo="Rendimento" valor={dinheiro(rendimento)} detalhe={detalheDoRendimento} />
    </div>
  );
}

function PorTipo({ porTipo, liquido }) {
  const { dinheiro } = useValores();
  return (
    <Cartao titulo="Por tipo" apoio="Parte de cada tipo no total líquido">
      <ul className="space-y-3">
        {porTipo.map(({ rotulo, quantidade, valor }) => (
          <li key={rotulo}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 text-texto-suave">
                {rotulo} <span className="text-xs text-texto-fraco">({quantidade})</span>
              </span>
              <span className="text-right whitespace-nowrap text-texto tabular-nums">
                {dinheiro(valor)}
                {liquido > 0 && <span className="ml-2 text-xs text-texto-fraco">{emPorcentagem(valor / liquido)}</span>}
              </span>
            </div>
            <Proporcao fracao={liquido > 0 ? valor / liquido : 0} />
          </li>
        ))}
      </ul>
    </Cartao>
  );
}

function Vencimentos({ vencimentos, hoje }) {
  const { dinheiro } = useValores();
  return (
    <Cartao titulo="Próximos vencimentos" apoio="Quando o dinheiro volta para a conta">
      {vencimentos.length === 0 && <Vazio>Nenhuma aplicação com data de vencimento.</Vazio>}
      <ul className="space-y-3">
        {vencimentos.map(({ id, nome, liquido, moeda, vencimento }) => (
          <li key={id} className="flex items-baseline justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-texto tabular-nums">{dataCompleta(vencimento)}</p>
              <p className="text-xs wrap-anywhere text-texto-fraco">
                {nome}, {descreverPrazo(contarDias(hoje, vencimento))}
              </p>
            </div>
            <span className="text-sm whitespace-nowrap text-texto tabular-nums">{dinheiro(liquido, { moeda })}</span>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}

function Aplicacao({ item }) {
  const { dinheiro } = useValores();
  const { nome, rotuloDoTipo, emissor, moeda, liquido, bruto, aplicado, ir, iof, rendimento, valorEm } = item;
  const valor = (centavos) => dinheiro(centavos, { moeda });
  const data = (dia) => (dia ? dataCompleta(dia) : '—');
  const detalhes = [
    ['Aplicado', valor(aplicado)],
    ['Bruto', valor(bruto)],
    ['IR', valor(ir)],
    ['IOF', valor(iof)],
    ['Rendimento', valor(rendimento)],
    ['Emissão', data(item.emissao)],
    ['Carência até', data(item.carencia)],
    ['Vencimento', data(item.vencimento)],
    ['Valor de', data(valorEm)],
  ];

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium wrap-anywhere text-texto">{nome}</p>
          <p className="text-xs wrap-anywhere text-texto-fraco">
            {[rotuloDoTipo, descreverTaxa(item), emissor].filter(Boolean).join(' · ')}
          </p>
        </div>
        <p className="text-sm font-semibold whitespace-nowrap text-texto tabular-nums">{valor(liquido)}</p>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-5">
        {detalhes.map(([rotulo, texto]) => (
          <div key={rotulo}>
            <dt className="text-xs text-texto-fraco">{rotulo}</dt>
            <dd className="text-sm text-texto-suave tabular-nums">{texto}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

export default function AbaInvestimentos({ financas }) {
  const { carteira, hoje } = financas;
  const { configurada, problema, itens, total, porTipo, vencimentos, lidaEm, valoresDesde, atrasada } = carteira;

  if (!configurada) return <Configurar />;
  if (!itens) return <Vazio>{problema}</Vazio>;
  if (itens.length === 0) {
    return <MensagemVazia titulo="Nenhuma aplicação encontrada" descricao="O Pluggy respondeu, mas não há investimentos nesta conexão." />;
  }

  return (
    <div className="space-y-6">
      {(problema || atrasada) && (
        <p role="status" className="cartao flex items-start gap-2 px-4 py-3 text-sm text-texto-suave">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-alerta" aria-hidden="true" />
          {problema
            ? `Esta é a última carteira lida, de ${dataCompleta(chaveDoDia(lidaEm))}, ${formatarHora(lidaEm)}.`
            : `Há valores de ${dataCompleta(valoresDesde)}: o banco ainda não enviou outros mais novos.`}
        </p>
      )}
      <Resumo total={total} quantidade={itens.length - total.emOutraMoeda} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <PorTipo porTipo={porTipo} liquido={total.liquido} />
        <Vencimentos vencimentos={vencimentos} hoje={hoje} />
      </div>
      <Cartao titulo="Aplicações" apoio="O valor em destaque é o líquido, já sem os impostos">
        <ul className="divide-y divide-borda">
          {itens.map((item) => (
            <Aplicacao key={item.id} item={item} />
          ))}
        </ul>
      </Cartao>
      {total.emOutraMoeda > 0 && (
        <p className="texto-apoio">{contarAplicacoes(total.emOutraMoeda)} em outra moeda fora dos totais.</p>
      )}
    </div>
  );
}
