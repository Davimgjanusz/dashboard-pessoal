'use client';

import { chaveDoDia, diaEMes, formatarHora } from '@/app/celo/rotina/datas';
import { mesDe, nomeDoMes } from '../meses';
import { Cartao, Indicador, Proporcao, Vazio } from './Blocos';
import GraficoFluxo from './GraficoFluxo';
import { useValores } from './Valores';

const MESES_NO_GRAFICO = 6;
const TIPOS_DE_CONTA = {
  CHECKING_ACCOUNT: 'Conta corrente',
  SAVINGS: 'Poupança',
  SAVINGS_ACCOUNT: 'Poupança',
  PAYMENT_ACCOUNT: 'Conta de pagamento',
  LOAN: 'Empréstimo',
};

const contar = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;

function descreverFatura(cartoes) {
  const fechamentos = cartoes.map(({ faturaAtual }) => faturaAtual?.fechamento).filter(Boolean).sort();
  if (cartoes.length === 0) return 'nenhum cartão conectado';
  const origem = cartoes.every(({ faturaAtual }) => faturaAtual?.oficial) ? 'valor do banco' : 'valor aproximado';
  return `${origem}${fechamentos.length > 0 ? `, fechamento em ${diaEMes(fechamentos[0])}` : ''}`;
}

function descreverInvestido({ configurada, itens, problema, lidaEm }) {
  if (!configurada) return 'configure na aba Investimentos';
  if (!itens) return 'Não foi possível ler agora';
  const quantidade = `valor líquido, em ${contar(itens.length, 'aplicação', 'aplicações')}`;
  return problema ? `${quantidade}, lido em ${diaEMes(chaveDoDia(lidaEm))}` : quantidade;
}

function Contas({ contas }) {
  const { dinheiro } = useValores();
  const visiveis = contas?.filter(({ tipo }) => tipo === 'BANK' || tipo === 'LOAN');
  // O dado mais antigo diz até quando se pode confiar no conjunto.
  const enviadaEm = visiveis?.map((conta) => conta.enviadaEm).filter(Boolean).sort()[0];
  return (
    <Cartao
      titulo="Contas"
      apoio={enviadaEm && `Enviadas pelo banco em ${diaEMes(chaveDoDia(enviadaEm))}, ${formatarHora(enviadaEm)}`}
    >
      {!visiveis && <Vazio>Não foi possível ler as contas agora.</Vazio>}
      {visiveis?.length === 0 && <Vazio>Nenhuma conta corrente conectada no Pierre.</Vazio>}
      {visiveis?.length > 0 && (
        <ul className="space-y-3">
          {visiveis.map(({ id, nome, tipo, subtipo, saldo, moeda }) => (
            <li key={id} className="flex items-baseline justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-texto">{nome}</p>
                <p className="text-xs text-texto-fraco">{TIPOS_DE_CONTA[subtipo] ?? TIPOS_DE_CONTA[tipo] ?? 'Conta'}</p>
              </div>
              <span className="text-sm whitespace-nowrap text-texto tabular-nums">{dinheiro(saldo, { moeda })}</span>
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  );
}

function Categorias({ categorias, mes }) {
  const { dinheiro } = useValores();
  const maior = categorias?.[0] ? Math.max(...categorias.map(({ valor }) => valor)) : 0;
  return (
    <Cartao titulo="Maiores gastos" apoio={`Por categoria, em ${nomeDoMes(mes)}`}>
      {!categorias && <Vazio>Não foi possível ler o extrato agora.</Vazio>}
      {categorias?.length === 0 && <Vazio>Nenhum gasto neste mês até agora.</Vazio>}
      {categorias?.length > 0 && (
        <ul className="space-y-3">
          {categorias.map(({ categoria, valor }) => (
            <li key={categoria}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate text-texto-suave">{categoria}</span>
                <span className="whitespace-nowrap text-texto tabular-nums">{dinheiro(valor)}</span>
              </div>
              <Proporcao fracao={valor / maior} />
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  );
}

export default function AbaVisaoGeral({ financas }) {
  const { dinheiro } = useValores();
  const { contas, saldoEmConta, carteira, cartoes, fluxo, sobraMedia, categorias, lancamentos, hoje } = financas;
  const faturas = cartoes?.map(({ faturaAtual }) => faturaAtual?.valor).filter((valor) => valor != null) ?? [];
  const fatura = faturas.length > 0 ? faturas.reduce((total, valor) => total + valor, 0) : null;
  const emOutraMoeda = lancamentos?.filter(({ motivo }) => motivo === 'outraMoeda').length ?? 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador
          rotulo="Saldo em conta"
          valor={dinheiro(saldoEmConta)}
          detalhe={contas ? `em ${contar(contas.filter(({ tipo }) => tipo === 'BANK').length, 'conta', 'contas')}` : 'Não foi possível ler agora'}
        />
        <Indicador rotulo="Investido" valor={dinheiro(carteira.total?.liquido)} detalhe={descreverInvestido(carteira)} />
        <Indicador
          rotulo="Fatura atual"
          valor={dinheiro(fatura)}
          detalhe={cartoes ? descreverFatura(cartoes) : 'Não foi possível ler agora'}
        />
        <Indicador
          rotulo="Sobra do mês"
          valor={dinheiro(fluxo?.at(-1).sobra)}
          detalhe={
            sobraMedia
              ? `média de ${dinheiro(sobraMedia.valor)} em ${contar(sobraMedia.meses, 'mês', 'meses')}`
              : 'ainda sem um mês inteiro para a média'
          }
        />
      </div>

      {fluxo && <GraficoFluxo fluxo={fluxo.slice(-MESES_NO_GRAFICO)} />}
      {emOutraMoeda > 0 && (
        <p className="texto-apoio">
          {contar(emOutraMoeda, 'lançamento em outra moeda ficou', 'lançamentos em outra moeda ficaram')} fora dos totais.
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Categorias categorias={categorias} mes={mesDe(hoje)} />
        <Contas contas={contas} />
      </div>
    </div>
  );
}
