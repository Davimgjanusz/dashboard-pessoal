import { CalendarClock, ChevronRight, LoaderCircle, Play } from 'lucide-react';
import { NOME_ASSISTENTE } from '../../constantes';
import { BALDES } from '../../rotina/constantes';
import { chaveDoDia, diaDaSemana, formatarChave, formatarFalta, rotularDia } from '../../rotina/datas';
import { descreverHorario, montarLinhaDoTempo } from '../../rotina/linhaDoTempo';
import { Email, Evento, Manchete } from './Itens';

function Vazio({ children }) {
  return <p className="py-2 text-sm text-texto-fraco">{children}</p>;
}

function Titulo({ children, detalhe }) {
  return (
    <h3 className="mb-1.5 flex items-baseline gap-2 text-sm font-semibold">
      {children}
      {detalhe && <span className="meta font-normal">{detalhe}</span>}
    </h3>
  );
}

/* ---- Agenda ---- */

function Proximo({ evento, agora }) {
  const quando = chaveDoDia(evento.inicio) === chaveDoDia(agora) ? '' : `${rotularDia(evento.dia, chaveDoDia(agora))} · `;
  return (
    <div className="rotina-proximo">
      <CalendarClock className="size-5 shrink-0 text-destaque" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-texto-fraco">Próximo compromisso</p>
        <p className="truncate font-medium text-texto">{evento.titulo}</p>
        <p className="truncate text-xs text-texto-suave">
          {quando}
          {descreverHorario(evento, { comFim: true })}
          {evento.local && ` · ${evento.local}`}
        </p>
      </div>
      <p className="shrink-0 text-right font-mono text-lg text-destaque">em {formatarFalta(new Date(evento.inicio) - agora)}</p>
    </div>
  );
}

export function PainelAgenda({ dados: { eventos }, agora }) {
  const hoje = chaveDoDia(agora);
  const { hoje: deHoje, dias, proximo } = montarLinhaDoTempo(eventos, agora);
  const seguintes = dias.filter(({ chave }) => chave !== hoje);

  return (
    <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
      <section aria-label="Hoje">
        <Titulo detalhe={`${diaDaSemana(hoje)} · ${formatarChave(hoje, { day: '2-digit', month: '2-digit' })}`}>Hoje</Titulo>
        {proximo && <Proximo evento={proximo} agora={agora} />}
        {deHoje.length === 0 && <Vazio>Nenhum compromisso hoje.</Vazio>}
        <ul>
          {deHoje.map((evento) => (
            <Evento key={evento.id} evento={evento} comFim />
          ))}
        </ul>
      </section>

      <section aria-label="Próximos 7 dias" className="space-y-4">
        {seguintes.length === 0 && (
          <div>
            <Titulo>Próximos 7 dias</Titulo>
            <Vazio>Nenhum compromisso marcado.</Vazio>
          </div>
        )}
        {seguintes.map(({ chave, rotulo, eventos: doDia }) => (
          <div key={chave}>
            <h3 className="font-mono text-xs tracking-wider text-texto-fraco uppercase">{rotulo}</h3>
            <ul>
              {doDia.map((evento) => (
                <Evento key={evento.id} evento={evento} />
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}

/* ---- E-mails ---- */

export function PainelEmails({ dados: { emails, erroTriagem }, contas, agora }) {
  const contaPorId = new Map(contas.map((conta) => [conta.id, conta]));
  const [acao, info, ruido] = BALDES.map(({ valor, ...balde }) => ({
    ...balde,
    itens: emails.filter((email) => email.balde === valor),
  }));
  const listar = (itens, destacado) => (
    <ul>
      {itens.map((email) => (
        <Email key={email.id} email={email} conta={contaPorId.get(email.contaId)} agora={agora} destacado={destacado} />
      ))}
    </ul>
  );

  return (
    <div className="space-y-5">
      <section>
        <Titulo detalhe={acao.itens.length}>{acao.rotulo}</Titulo>
        {acao.itens.length === 0 ? <Vazio>Nenhum e-mail pede ação agora.</Vazio> : listar(acao.itens, true)}
      </section>
      <section>
        <Titulo detalhe={info.itens.length}>{info.rotulo}</Titulo>
        {info.itens.length === 0 ? <Vazio>Nada por aqui.</Vazio> : listar(info.itens)}
      </section>
      {ruido.itens.length > 0 && (
        <details className="rotina-recolhido">
          <summary>
            <ChevronRight className="size-4" aria-hidden="true" />
            {ruido.rotulo} <span className="meta">{ruido.itens.length}</span>
          </summary>
          {listar(ruido.itens)}
        </details>
      )}
      <p className="texto-apoio">
        {emails.some(({ resumo }) => resumo)
          ? 'Triagem pela IA nas contas que você liberou; nas outras, por regras neste computador.'
          : 'Triagem local: feita por regras neste computador, sem IA. Ela pode errar.'}
        {erroTriagem && ` A IA não separou os e-mails novos: ${erroTriagem}`}
      </p>
    </div>
  );
}

/* ---- Notícias ---- */

export function PainelNoticias({ dados: { assuntos }, busca, agora }) {
  const secoes = busca ? [{ ...busca, daBusca: true }, ...assuntos] : assuntos;
  return (
    <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
      {secoes.map(({ assunto, manchetes, problema, daBusca }) => (
        <section key={`${daBusca ? 'busca' : 'assunto'}-${assunto}`}>
          <Titulo detalhe={daBusca && 'pedido por você'}>
            <span className="first-letter:uppercase">{assunto}</span>
          </Titulo>
          {problema && <p className="text-sm text-alerta">{problema}</p>}
          {!problema && manchetes.length === 0 && <Vazio>Nenhuma notícia recente.</Vazio>}
          <ul>
            {manchetes.map((manchete) => (
              <Manchete key={manchete.link} manchete={manchete} agora={agora} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/* ---- Resumo do dia ---- */

export function PainelDigest({ digest, montando, aoMontar }) {
  const botao = (
    <button type="button" className={digest ? 'botao-secundario' : 'botao-primario'} disabled={montando} onClick={aoMontar}>
      {montando ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
      {montando ? 'Preparando…' : digest ? 'Refazer o resumo' : 'Montar o resumo de hoje'}
    </button>
  );

  if (!digest) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="max-w-xl text-sm">
          Agenda, e-mails de ação, manchetes, previsão do tempo e uma frase de foco ligada às suas metas. Também dá para
          dizer “bom dia”.
        </p>
        {botao}
      </div>
    );
  }

  const { quando, cidade, previsao, eventos, emails, assuntos, falhas, foco } = digest;
  const agora = new Date(quando);
  const explicarFalta = (fonte, motivo) => <Vazio>{falhas.includes(fonte) ? 'Não foi possível ler agora.' : motivo}</Vazio>;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold text-texto first-letter:uppercase">
            {formatarChave(chaveDoDia(agora), { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          {previsao && (
            <p className="mt-0.5 text-sm">
              {cidade}: {previsao.condicao}, {previsao.minima}° a {previsao.maxima}°
              {previsao.chuva !== null && `, ${previsao.chuva}% de chance de chuva`}.{' '}
              <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="text-xs text-texto-fraco hover:underline">
                Dados: Open-Meteo.com
              </a>
            </p>
          )}
        </div>
        {botao}
      </div>

      {foco !== null && (
        <p className="rotina-foco">
          <span className="text-xs text-texto-fraco">Foco do dia</span>
          <span className="block text-texto">{foco ?? 'Pensando na frase…'}</span>
        </p>
      )}

      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-3">
        <section>
          <Titulo>Agenda</Titulo>
          {eventos === null && explicarFalta('agenda', 'Conecte uma conta do Google para a agenda entrar no resumo.')}
          {eventos?.length === 0 && <Vazio>Nada mais para hoje.</Vazio>}
          <ul>
            {eventos?.map((evento) => (
              <Evento key={evento.id} evento={evento} />
            ))}
          </ul>
        </section>
        <section>
          <Titulo>E-mails de ação</Titulo>
          {emails === null && explicarFalta('emails', 'Conecte uma conta do Google para os e-mails entrarem no resumo.')}
          {emails?.length === 0 && <Vazio>Nenhum pede ação.</Vazio>}
          <ul className="space-y-2">
            {emails?.map(({ id, remetente, assunto, resumo, link }) => (
              <li key={id}>
                <a href={link} target="_blank" rel="noopener noreferrer" className="-mx-2 block rounded-md px-2 py-1 hover:bg-superficie-2">
                  <span className="block truncate text-sm text-texto">{remetente}</span>
                  <span className="line-clamp-2 text-xs text-texto-suave">{resumo ?? assunto}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <Titulo>Manchetes</Titulo>
          {assuntos.length === 0 && explicarFalta('noticias', 'Nenhuma notícia recente.')}
          {assuntos.map(({ assunto, manchetes }) => (
            <div key={assunto} className="mb-3">
              <p className="font-mono text-xs text-texto-fraco">{assunto}</p>
              <ul>
                {manchetes.map((manchete) => (
                  <Manchete key={manchete.link} manchete={manchete} agora={agora} />
                ))}
              </ul>
            </div>
          ))}
        </section>
      </div>
      {foco === null && (
        <p className="texto-apoio">Conte uma meta ao {NOME_ASSISTENTE} e o resumo passa a terminar com uma frase de foco.</p>
      )}
    </div>
  );
}
