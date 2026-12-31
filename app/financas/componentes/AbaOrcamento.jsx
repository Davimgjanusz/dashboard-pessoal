'use client';

import { useState } from 'react';
import { LoaderCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import CampoFormulario from '@/app/componentes/CampoFormulario';
import MensagemVazia from '@/app/componentes/MensagemVazia';
import Modal from '@/app/componentes/Modal';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { lerReais, paraCampo } from '../dinheiro';
import { mesDe, nomeDoMes } from '../meses';
import { Cartao, Indicador, Proporcao, Vazio } from './Blocos';
import { useValores } from './Valores';

const SITUACOES = {
  dentro: { selo: 'Dentro do teto', classe: 'text-sucesso' },
  perto: { selo: 'Perto do teto', classe: 'selo-alerta' },
  estourado: { selo: 'Passou do teto', classe: 'selo-alerta' },
};

// orcamento: null cria um novo.
function FormularioOrcamento({ orcamento, disponiveis, salvar, aoFechar }) {
  const { dinheiro } = useValores();
  const [categoria, definirCategoria] = useState(orcamento?.categoria ?? '');
  const [teto, definirTeto] = useState(orcamento ? paraCampo(orcamento.teto) : '');
  const [erros, definirErros] = useState({});
  const [salvando, definirSalvando] = useState(false);
  const media = (orcamento ?? disponiveis.find((item) => item.categoria === categoria))?.media;

  async function enviar(evento) {
    evento.preventDefault();
    const valor = lerReais(teto);
    const encontrados = {
      ...(!categoria && { categoria: { message: 'Escolha uma categoria.' } }),
      ...(!valor && { teto: { message: 'Escreva um valor como 1.500,00.' } }),
    };
    definirErros(encontrados);
    if (Object.keys(encontrados).length > 0) return;

    definirSalvando(true);
    const salvou = await salvar({ acao: 'salvarOrcamento', orcamento: { categoria, teto: valor } });
    definirSalvando(false);
    if (salvou) aoFechar();
  }

  return (
    <Modal
      titulo={orcamento ? `Teto de ${categoria}` : 'Novo teto'}
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao-secundario" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="formulario-orcamento" className="botao-primario" disabled={salvando}>
            {salvando && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
            Salvar
          </button>
        </>
      }
    >
      <form id="formulario-orcamento" onSubmit={enviar} noValidate className="space-y-4">
        {!orcamento && (
          <CampoFormulario rotulo="Categoria" idCampo="orcamento-categoria" erro={erros.categoria}>
            <select
              id="orcamento-categoria"
              autoFocus
              className="campo-entrada"
              aria-invalid={Boolean(erros.categoria)}
              value={categoria}
              onChange={(evento) => {
                definirCategoria(evento.target.value);
                definirErros((atuais) => ({ ...atuais, categoria: undefined }));
              }}
            >
              <option value="">Escolha…</option>
              {disponiveis.map((item) => (
                <option key={item.categoria} value={item.categoria}>
                  {item.categoria}
                </option>
              ))}
            </select>
          </CampoFormulario>
        )}
        <CampoFormulario rotulo="Teto por mês (R$)" idCampo="orcamento-teto" erro={erros.teto}>
          <input
            id="orcamento-teto"
            autoFocus={Boolean(orcamento)}
            inputMode="decimal"
            className="campo-entrada"
            placeholder="800,00"
            aria-invalid={Boolean(erros.teto)}
            value={teto}
            onChange={(evento) => {
              definirTeto(evento.target.value);
              definirErros((atuais) => ({ ...atuais, teto: undefined }));
            }}
          />
        </CampoFormulario>
        {media > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-texto-suave">Sua média: {dinheiro(media)} por mês</p>
            <button
              type="button"
              className="botao-secundario"
              onClick={() => {
                definirTeto(paraCampo(media));
                definirErros((atuais) => ({ ...atuais, teto: undefined }));
              }}
            >
              Usar a média
            </button>
          </div>
        )}
        {categoria && media === null && <p className="texto-apoio">A média aparece depois do primeiro mês inteiro no extrato.</p>}
      </form>
    </Modal>
  );
}

function Orcamento({ item, diasRestantes, aoEditar, aoExcluir }) {
  const { dinheiro } = useValores();
  const { categoria, teto, gasto, restante, porDia, situacao } = item;
  const { selo, classe } = SITUACOES[situacao];
  const porDiaEmTexto = diasRestantes === 1 ? 'para hoje, último dia do mês' : `${dinheiro(porDia)} por dia até o fim do mês`;

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 pt-1.5">
          <h3 className="text-sm font-medium wrap-anywhere text-texto">{categoria}</h3>
          <span className={`selo ${classe}`}>{selo}</span>
        </div>
        <div className="flex shrink-0">
          <button type="button" className="botao-icone" aria-label={`Editar o teto de ${categoria}`} onClick={aoEditar}>
            <Pencil className="size-4" aria-hidden="true" />
          </button>
          <button type="button" className="botao-perigo" aria-label={`Excluir o teto de ${categoria}`} onClick={aoExcluir}>
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="text-texto tabular-nums">
          {dinheiro(gasto)} <span className="text-texto-fraco">de {dinheiro(teto)}</span>
        </span>
        <span className="meta">{Math.floor((gasto / teto) * 100)}%</span>
      </div>
      <Proporcao fracao={gasto / teto} alerta={situacao !== 'dentro'} />
      <p className="texto-apoio mt-1.5">
        {restante < 0 ? `Passou ${dinheiro(-restante)}.` : `Restam ${dinheiro(restante)}, ${porDiaEmTexto}.`}
      </p>
    </li>
  );
}

export default function AbaOrcamento({ financas, salvar }) {
  const { dinheiro } = useValores();
  const confirmar = useConfirmacao();
  // undefined: fechado; null: teto novo.
  const [emEdicao, definirEmEdicao] = useState(undefined);
  const { orcamento, hoje } = financas;
  if (!orcamento) return <Vazio>Não foi possível ler o extrato agora.</Vazio>;

  const { itens, diasRestantes, totalDosTetos, totalGasto, semTeto, totalSemTeto, disponiveis } = orcamento;

  async function excluir({ categoria }) {
    const confirmou = await confirmar({
      titulo: 'Excluir teto?',
      mensagem: `O teto de "${categoria}" será excluído. Os lançamentos não mudam.`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (confirmou) await salvar({ acao: 'excluirOrcamento', categoria });
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button type="button" className="botao-primario" disabled={disponiveis.length === 0} onClick={() => definirEmEdicao(null)}>
          <Plus className="size-4" aria-hidden="true" />
          Novo teto
        </button>
      </div>

      {itens.length === 0 ? (
        <MensagemVazia
          titulo="Defina o primeiro teto"
          descricao="Escolha uma categoria e quanto quer gastar nela por mês. O dashboard acompanha pelo seu extrato."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Indicador rotulo="Total dos tetos" valor={dinheiro(totalDosTetos)} detalhe="por mês" />
            <Indicador rotulo="Gasto nessas categorias" valor={dinheiro(totalGasto)} detalhe={`em ${nomeDoMes(mesDe(hoje))}`} />
            <Indicador rotulo="Gasto sem teto" valor={dinheiro(totalSemTeto)} detalhe="nas outras categorias" />
          </div>
          <Cartao titulo="Tetos do mês" apoio={`Gastos de ${nomeDoMes(mesDe(hoje))}, já sem os estornos`}>
            <ul className="divide-y divide-borda">
              {itens.map((item) => (
                <Orcamento
                  key={item.categoria}
                  item={item}
                  diasRestantes={diasRestantes}
                  aoEditar={() => definirEmEdicao(item)}
                  aoExcluir={() => excluir(item)}
                />
              ))}
            </ul>
          </Cartao>
        </>
      )}

      {semTeto.length > 0 && (
        <Cartao titulo="Sem teto" apoio="Categorias com gasto neste mês">
          <ul className="space-y-2">
            {semTeto.map(({ categoria, valor }) => (
              <li key={categoria} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 wrap-anywhere text-texto-suave">{categoria}</span>
                <span className="whitespace-nowrap text-texto tabular-nums">{dinheiro(valor)}</span>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      {emEdicao !== undefined && (
        <FormularioOrcamento
          orcamento={emEdicao}
          disponiveis={disponiveis}
          salvar={salvar}
          aoFechar={() => definirEmEdicao(undefined)}
        />
      )}
    </div>
  );
}
