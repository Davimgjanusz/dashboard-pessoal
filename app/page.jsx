'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { LoaderCircle, RefreshCw } from 'lucide-react';
import { useRotina } from '@/app/celo/componentes/rotina/useRotina';
import { AREAS } from '@/app/celo/constantes';
import LayoutApp from '@/app/componentes/LayoutApp';
import { STATUS_PROJETO } from '@/app/desenvolvimento/constantes';
import { FRACAO_ALERTA_ARMAZENAMENTO, LIMITE_ARMAZENAMENTO_BYTES, formatarTamanho, obterRotulo } from '@/biblioteca/arquivos';
import { executarAcao } from '@/biblioteca/executarAcao';
import { carregarPainel } from './painel/actions';
import Cartao from './painel/componentes/Cartao';
import FaixaCelo from './painel/componentes/FaixaCelo';
import GraficoAtividade from './painel/componentes/GraficoAtividade';
import RotinaDoDia, { FONTES_DA_ROTINA_DO_DIA } from './painel/componentes/RotinaDoDia';
import { TIPOS_DE_ATIVIDADE } from './painel/tiposDeAtividade';

const PROJETOS_NO_PAINEL = 6;
const DIA_MS = 24 * 60 * 60 * 1000;

function contar(quantidade, singular, plural) {
  return `${quantidade.toLocaleString('pt-BR')} ${quantidade === 1 ? singular : plural}`;
}

// Frase de abertura só com o que pôde ser lido: "2 projetos em andamento e nenhuma meta no radar."
function resumir(emAndamento, metas) {
  const partes = [];
  if (emAndamento === 0) partes.push('nenhum projeto em andamento');
  else if (emAndamento) partes.push(contar(emAndamento, 'projeto em andamento', 'projetos em andamento'));
  if (metas?.length === 0) partes.push('nenhuma meta no radar');
  else if (metas) partes.push(contar(metas.length, 'meta no radar', 'metas no radar'));

  const frase = partes.join(' e ');
  return frase && `${frase[0].toUpperCase()}${frase.slice(1)}.`;
}

// "hoje", "ontem", "há 3 dias" e, a partir de um mês, a data.
function formatarQuando(texto) {
  const data = new Date(texto);
  const meiaNoite = (dia) => new Date(dia.getFullYear(), dia.getMonth(), dia.getDate());
  const dias = Math.round((meiaNoite(data) - meiaNoite(new Date())) / DIA_MS);
  if (dias < -30) return data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
  return new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' }).format(dias, 'day');
}

export default function PaginaInicial() {
  return (
    <LayoutApp titulo="Painel central" subtitulo="O que está acontecendo em todos os módulos.">
      <ConteudoPainel />
    </LayoutApp>
  );
}

function ConteudoPainel() {
  const [painel, definirPainel] = useState(null);
  const [falhou, definirFalhou] = useState(false);
  // Fica aqui, e não no bloco que mostra, para as leituras não esperarem o painel carregar.
  const { leituras } = useRotina(FONTES_DA_ROTINA_DO_DIA);

  const carregar = useCallback(async () => {
    definirFalhou(false);
    const resultado = await executarAcao(carregarPainel);
    if (resultado.sucesso) definirPainel(resultado.dados);
    else definirFalhou(true);
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  if (falhou) {
    return (
      <div className="cartao flex flex-col items-center gap-4 px-6 py-16 text-center">
        <p className="max-w-md text-sm">
          Não foi possível carregar o painel. Confira as variáveis do arquivo .env.local e a sua conexão, depois tente
          novamente.
        </p>
        <button type="button" className="botao-secundario" onClick={carregar}>
          <RefreshCw className="size-4" aria-hidden="true" />
          Tentar novamente
        </button>
      </div>
    );
  }
  if (!painel) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-texto-fraco">
        <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
        Carregando…
      </div>
    );
  }

  const { projetos, celo, recentes, movimento } = painel;
  const emAndamento = projetos?.filter(({ status }) => status === 'em_andamento').length;
  const metas = celo?.notas?.filter(({ area }) => area === 'metas');

  return (
    <div className="space-y-4">
      <FaixaCelo celo={celo} resumo={resumir(emAndamento, metas)} />
      <RotinaDoDia leituras={leituras} />
      <Indicadores painel={painel} emAndamento={emAndamento} />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <GraficoAtividade movimento={movimento} />
        <Metas metas={metas} falhou={celo === null} />
        <AtividadeRecente recentes={recentes} />
        <Projetos projetos={projetos} />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Indicadores                                                                 */
/* -------------------------------------------------------------------------- */

function Indicador({ rotulo, valor, detalhe, href, classe = '', children }) {
  return (
    <Link href={href} className={`cartao cartao-interativo flex flex-col p-4 ${classe}`}>
      <span className="text-sm text-texto-suave">{rotulo}</span>
      <span className="mt-1 text-2xl font-semibold text-texto">{valor ?? '—'}</span>
      {children}
      <span className="mt-1 text-xs text-texto-fraco">{valor === null ? 'Não foi possível ler agora' : detalhe}</span>
    </Link>
  );
}

function Indicadores({ painel, emAndamento }) {
  const { projetos, specs, conhecimento, bytesArmazenados, celo } = painel;
  const { materias, documentos, arquivos } = conhecimento;
  const itensDeConhecimento = documentos === null || arquivos === null ? null : documentos + arquivos;
  const areasComNotas = new Set(celo?.notas?.map(({ area }) => area)).size;
  const fracaoUsada = (bytesArmazenados ?? 0) / LIMITE_ARMAZENAMENTO_BYTES;

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
      <Indicador
        rotulo="Projetos em andamento"
        valor={projetos ? emAndamento.toLocaleString('pt-BR') : null}
        detalhe={projetos && `de ${contar(projetos.length, 'projeto', 'projetos')}`}
        href="/desenvolvimento"
      />
      <Indicador
        rotulo="Specs geradas"
        valor={specs?.toLocaleString('pt-BR') ?? null}
        detalhe="no histórico"
        href="/desenvolvimento"
      />
      <Indicador
        rotulo="Base de conhecimento"
        valor={itensDeConhecimento?.toLocaleString('pt-BR') ?? null}
        detalhe={`documentos e arquivos${materias === null ? '' : ` em ${contar(materias, 'matéria', 'matérias')}`}`}
        href="/conhecimento"
      />
      <Indicador
        rotulo="Segundo cérebro"
        valor={celo === null ? null : (celo.notas?.length ?? 0).toLocaleString('pt-BR')}
        detalhe={celo?.instalado === false ? 'Celo ainda não ligado' : `notas em ${areasComNotas} de ${AREAS.length} áreas`}
        href="/celo"
      />
      <Indicador
        rotulo="Armazenamento"
        valor={bytesArmazenados === null ? null : formatarTamanho(bytesArmazenados)}
        detalhe={`${fracaoUsada > 0 && fracaoUsada < 0.01 ? 'menos de 1' : Math.round(fracaoUsada * 100)}% do limite`}
        href="/desenvolvimento"
        classe="col-span-2 xl:col-span-1"
      >
        {bytesArmazenados !== null && (
          <span className="barra-progresso mt-2 bg-destaque-suave" aria-hidden="true">
            <span
              className={`block h-full ${fracaoUsada > FRACAO_ALERTA_ARMAZENAMENTO ? 'bg-alerta' : 'bg-destaque'}`}
              style={{ width: `${Math.min(fracaoUsada, 1) * 100}%` }}
            />
          </span>
        )}
      </Indicador>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Listas                                                                      */
/* -------------------------------------------------------------------------- */

function Metas({ metas, falhou }) {
  return (
    <Cartao titulo="Metas" href="/celo" textoLink="Abrir o Celo">
      {metas?.length > 0 ? (
        <ul className="space-y-3">
          {metas.map(({ id, titulo, conteudo }) => (
            <li key={id}>
              <p className="text-sm font-medium text-texto">{titulo}</p>
              <p className="line-clamp-2 text-sm text-texto-fraco">{conteudo}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-texto-fraco">
          {falhou ? 'Não foi possível ler as metas agora.' : 'As metas que você contar ao Celo aparecem aqui.'}
        </p>
      )}
    </Cartao>
  );
}

function Projetos({ projetos }) {
  const ordem = ['em_andamento', 'planejado', 'pausado', 'concluido'];
  const visiveis = projetos
    ?.toSorted((a, b) => ordem.indexOf(a.status) - ordem.indexOf(b.status))
    .slice(0, PROJETOS_NO_PAINEL);

  return (
    <Cartao titulo="Projetos" href="/desenvolvimento" textoLink="Ver todos">
      {!projetos && <p className="text-sm text-texto-fraco">Não foi possível ler os projetos agora.</p>}
      {projetos?.length === 0 && <p className="text-sm text-texto-fraco">Nenhum projeto cadastrado ainda.</p>}
      {visiveis?.length > 0 && (
        <ul className="space-y-2.5">
          {visiveis.map(({ id, nome, status }) => (
            <li key={id} className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate text-sm text-texto">{nome}</span>
              <span className={`selo shrink-0 ${status === 'em_andamento' ? 'selo-destaque' : ''}`}>
                {obterRotulo(STATUS_PROJETO, status)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  );
}

function AtividadeRecente({ recentes }) {
  return (
    <Cartao titulo="Atividade recente">
      {recentes.length === 0 && <p className="text-sm text-texto-fraco">Nada foi criado ainda.</p>}
      <ul>
        {recentes.map(({ tipo, titulo, quando }) => {
          const { rotulo, href, Icone } = TIPOS_DE_ATIVIDADE[tipo];
          return (
            <li key={`${tipo}-${quando}-${titulo}`}>
              <Link href={href} className="linha linha-clicavel -mx-2.5 w-auto">
                <Icone className="size-4 shrink-0 text-texto-fraco" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-texto">{titulo}</span>
                  <span className="block text-xs text-texto-fraco">{rotulo}</span>
                </span>
                <span className="shrink-0 text-xs text-texto-fraco">{formatarQuando(quando)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Cartao>
  );
}
