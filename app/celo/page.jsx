'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import LayoutApp from '@/app/componentes/LayoutApp';
import { useConfirmacao } from '@/app/componentes/ProvedorConfirmacao';
import { executarAcao } from '@/biblioteca/executarAcao';
import {
  atualizarNota,
  carregarCelo,
  criarNota,
  excluirNota,
  recarregarCerebro,
  salvarConfiguracao,
} from './actions';
import Abertura from './componentes/Abertura';
import AjustesCelo from './componentes/AjustesCelo';
import EditorNota from './componentes/EditorNota';
import Palco from './componentes/Palco';
import SegundoCerebro from './componentes/SegundoCerebro';
import ContasERotina from './componentes/rotina/ContasERotina';
import Rotina from './componentes/rotina/Rotina';
import { jaTeveDigestHoje, useAtendente } from './componentes/rotina/useAtendente';
import { useRotina } from './componentes/rotina/useRotina';
import { useConversa } from './componentes/useConversa';
import { useVoz } from './componentes/useVoz';
import { CONFIGURACAO_PADRAO, NOME_ASSISTENTE, obterHexDaCor } from './constantes';
import { RESULTADOS_DA_ENTRADA } from './rotina/constantes';
import { sessao } from './sessao';

const DURACAO_DA_ABERTURA_MS = 2200;
const DURACAO_DO_DESTAQUE_MS = 5000;
const CEREBRO_VAZIO = { notas: [], ligacoes: [] };
const FONTES_DA_ROTINA = ['ajustes', 'agenda', 'emails', 'noticias', 'tempo'];

export default function PaginaCelo() {
  return (
    <LayoutApp titulo={NOME_ASSISTENTE} subtitulo="Seu agente pessoal, com o seu segundo cérebro por trás.">
      <ConteudoCelo />
    </LayoutApp>
  );
}

function ConteudoCelo() {
  const confirmar = useConfirmacao();
  // 'carregando', 'sem-tabelas' (falta rodar a migração), 'falhou' ou 'pronto'.
  const [situacao, definirSituacao] = useState('carregando');
  const [configuracao, definirConfiguracao] = useState(CONFIGURACAO_PADRAO);
  const [claudeDisponivel, definirClaudeDisponivel] = useState(false);
  const [cerebro, definirCerebro] = useState(CEREBRO_VAZIO);
  const [idsNovos, definirIdsNovos] = useState(() => new Set());
  const [recarregando, definirRecarregando] = useState(false);

  const [ativado, definirAtivado] = useState(sessao.ativada);
  const [comSom, definirComSom] = useState(sessao.comSom);
  // null quando fechado; 'nova' ou a nota que está sendo editada.
  const [notaNoEditor, definirNotaNoEditor] = useState(null);
  const [ajustesAbertos, definirAjustesAbertos] = useState(false);
  // null quando fechado; aberto, resultado diz como terminou a entrada no Google, se foi o caso.
  const [contasAbertas, definirContasAbertas] = useState(null);

  const [aba, definirAba] = useState(sessao.aba);
  const rotina = useRotina(FONTES_DA_ROTINA);
  const ajustesDaRotina = rotina.leituras.ajustes?.dados;
  const atendente = useAtendente({
    atualizar: rotina.atualizar,
    tratamento: configuracao.tratamento,
    metas: cerebro.notas.filter(({ area }) => area === 'metas'),
    abrirAba,
  });

  const voz = useVoz({
    palavraAtivacao: configuracao.palavra_ativacao,
    vozDesejada: configuracao.voz,
    aoReceberComando: (comando) => conversa.perguntar(comando),
  });
  const conversa = useConversa({
    voz,
    atenderComando: atendente.atenderComando,
    aoAprender({ cerebro: cerebroAtual, alteracoes }) {
      definirCerebro(cerebroAtual);
      destacar(alteracoes.map(({ id }) => id));
    },
  });

  const estado = conversa.pensando
    ? 'pensando'
    : voz.falando
      ? 'falando'
      : { desligado: 'ocioso', espera: 'ouvindo', comando: 'comando' }[voz.modo];

  /* ---- Carregamento ---- */

  const carregar = useCallback(async () => {
    definirSituacao('carregando');
    // A abertura só segura a tela na primeira visita da aba.
    const semEspera = sessao.ativada || sessao.perguntaPendente;
    const [resultado] = await Promise.all([
      executarAcao(carregarCelo),
      semEspera ? null : new Promise((resolver) => setTimeout(resolver, DURACAO_DA_ABERTURA_MS)),
    ]);

    if (!resultado.sucesso) {
      definirSituacao('falhou');
      return;
    }
    if (!resultado.dados.instalado) {
      definirSituacao('sem-tabelas');
      return;
    }
    definirConfiguracao(resultado.dados.configuracao);
    definirCerebro(resultado.dados.cerebro);
    definirClaudeDisponivel(resultado.dados.claudeDisponivel);
    definirSituacao('pronto');
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Com tudo carregado, retoma o que ficou pendente: a pergunta feita no painel ou o microfone.
  useEffect(() => {
    if (situacao !== 'pronto') return;
    const pergunta = sessao.perguntaPendente;
    sessao.perguntaPendente = null;
    if (pergunta) {
      entrar();
      conversa.perguntar(pergunta);
    } else if (sessao.ativada && sessao.microfoneLigado) {
      voz.ligarMicrofone();
    }
  }, [situacao]);

  /* ---- Rotina ---- */

  function abrirAba(novaAba) {
    sessao.aba = novaAba;
    definirAba(novaAba);
  }

  // Relê os ajustes ao abrir: eles podem ter falhado antes ou mudado em outra aba.
  function abrirContas() {
    definirContasAbertas({});
    rotina.atualizar('ajustes');
  }

  // O Google devolve a pessoa a /celo?conexao=…; o Painel central leva a /celo?contas.
  useEffect(() => {
    const parametros = new URLSearchParams(window.location.search);
    if (!parametros.has('conexao') && !parametros.has('contas')) return;
    definirContasAbertas({ resultado: RESULTADOS_DA_ENTRADA[parametros.get('conexao')] });
    window.history.replaceState(null, '', window.location.pathname);
  }, []);

  function mudarAjustesDaRotina(ajustes, fontesAfetadas) {
    rotina.guardar('ajustes', { dados: ajustes, erro: null });
    fontesAfetadas.forEach((fonte) => rotina.atualizar(fonte));
  }

  // Na primeira ativação do dia, o resumo entra no lugar da saudação.
  function deveDarODigest() {
    return ajustesDaRotina?.digestAutomatico !== false && !jaTeveDigestHoje();
  }

  /* ---- Voz ---- */

  function entrar() {
    sessao.ativada = true;
    definirAtivado(true);
  }

  function entrarSoPorTexto() {
    entrar();
    if (deveDarODigest()) conversa.atender({ tipo: 'digest' });
  }

  function mudarSom(ligado) {
    sessao.comSom = ligado;
    definirComSom(ligado);
    if (!ligado) voz.interromperFala();
  }

  function ativarComVoz() {
    entrar();
    mudarSom(true);
    sessao.microfoneLigado = true;
    if (deveDarODigest()) conversa.atender({ tipo: 'digest' });
    else conversa.saudar(`Sistemas online. Estou ouvindo, ${configuracao.tratamento}.`);
    voz.ligarMicrofone();
  }

  function alternarMicrofone() {
    sessao.microfoneLigado = voz.modo === 'desligado';
    if (sessao.microfoneLigado) {
      mudarSom(true);
      voz.ligarMicrofone();
    } else {
      voz.desligarMicrofone();
    }
  }

  function tocarOrbe() {
    if (estado === 'pensando' || estado === 'falando') conversa.interromper();
    if (voz.modo === 'desligado') {
      sessao.microfoneLigado = true;
      mudarSom(true);
    }
    voz.pedirComando();
  }

  async function ouvirAmostra(texto, vozEscolhida) {
    voz.pausarMicrofone();
    await voz.falar(texto, vozEscolhida);
    voz.retomarMicrofone();
  }

  /* ---- Segundo cérebro ---- */

  function destacar(ids) {
    definirIdsNovos(new Set(ids));
  }

  useEffect(() => {
    if (idsNovos.size === 0) return undefined;
    const tempo = setTimeout(() => definirIdsNovos(new Set()), DURACAO_DO_DESTAQUE_MS);
    return () => clearTimeout(tempo);
  }, [idsNovos]);

  async function recarregarNotas() {
    definirRecarregando(true);
    const resultado = await executarAcao(recarregarCerebro);
    if (resultado.sucesso) definirCerebro(resultado.dados);
    definirRecarregando(false);
  }

  async function salvarNota(dados) {
    const resultado =
      notaNoEditor === 'nova'
        ? await executarAcao(criarNota, dados)
        : await executarAcao(atualizarNota, notaNoEditor.id, dados);
    if (!resultado.sucesso) return;
    definirCerebro(resultado.dados.cerebro);
    destacar([resultado.dados.id]);
    definirNotaNoEditor(null);
  }

  async function apagarNota(nota) {
    const confirmou = await confirmar({
      titulo: 'Excluir nota?',
      mensagem: `O ${NOME_ASSISTENTE} vai esquecer "${nota.titulo}". Essa ação não pode ser desfeita.`,
      textoConfirmar: 'Excluir',
      perigoso: true,
    });
    if (!confirmou) return;

    const resultado = await executarAcao(excluirNota, nota.id);
    if (!resultado.sucesso) return;
    definirCerebro(resultado.dados.cerebro);
    definirNotaNoEditor(null);
  }

  // Uma nota criada pelo Celo é apagada; uma que ele mudou volta à versão anterior.
  async function desfazerMemoria({ id, tipo, anterior }) {
    const resultado =
      tipo === 'criada' ? await executarAcao(excluirNota, id) : await executarAcao(atualizarNota, id, anterior);
    if (!resultado.sucesso) return;
    definirCerebro(resultado.dados.cerebro);
    conversa.marcarDesfeita(id);
  }

  async function salvarAjustes(dados) {
    const resultado = await executarAcao(salvarConfiguracao, dados);
    if (!resultado.sucesso) return;
    definirConfiguracao(resultado.dados);
    definirAjustesAbertos(false);
  }

  if (situacao === 'falhou' || situacao === 'sem-tabelas') {
    return <Impedimento faltaMigracao={situacao === 'sem-tabelas'} aoTentarDeNovo={carregar} />;
  }

  const estiloDoPalco = { '--palco-cor': obterHexDaCor(configuracao.cor) };
  const carregando = situacao === 'carregando';

  return (
    <div className="space-y-4">
      <section className="palco" style={estiloDoPalco} aria-label={`Conversa com o ${NOME_ASSISTENTE}`}>
        {carregando || !ativado ? (
          <Abertura
            sincronizando={carregando}
            escutaDisponivel={voz.escutaDisponivel}
            aoAtivar={ativarComVoz}
            aoUsarTexto={entrarSoPorTexto}
          />
        ) : (
          <Palco
            estado={estado}
            palavraAtivacao={configuracao.palavra_ativacao}
            escutaDisponivel={voz.escutaDisponivel}
            microfoneLigado={voz.modo !== 'desligado'}
            comSom={comSom}
            troca={conversa.troca}
            aviso={voz.aviso}
            aoTocarOrbe={tocarOrbe}
            aoAlternarMicrofone={alternarMicrofone}
            aoAlternarSom={() => mudarSom(!comSom)}
            aoPerguntar={conversa.perguntar}
            aoInterromper={conversa.interromper}
            aoRecomecar={conversa.recomecar}
            aoAbrirAjustes={() => definirAjustesAbertos(true)}
            aoDesfazer={desfazerMemoria}
          />
        )}
      </section>

      {!carregando && ativado && (
        <section className="palco palco-surgir" style={estiloDoPalco} aria-label="Rotina do dia">
          <Rotina
            leituras={rotina.leituras}
            aba={aba}
            digest={atendente.digest}
            montandoDigest={atendente.montandoDigest}
            buscaDeNoticias={atendente.buscaDeNoticias}
            aoTrocarAba={abrirAba}
            aoAtualizar={(fonte) => rotina.atualizar(fonte, { forcar: true })}
            aoMontarDigest={() => conversa.atender({ tipo: 'digest' })}
            aoAbrirContas={abrirContas}
          />
        </section>
      )}

      {!carregando && ativado && (
        <section className="palco palco-surgir" style={estiloDoPalco} aria-label="Segundo cérebro">
          <SegundoCerebro
            {...cerebro}
            idsNovos={idsNovos}
            recarregando={recarregando}
            aoRecarregar={recarregarNotas}
            aoCriarNota={() => definirNotaNoEditor('nova')}
            aoAbrirNota={definirNotaNoEditor}
            aoPedirEntrevista={() => conversa.perguntar('Me entreviste para montar meu segundo cérebro.')}
          />
        </section>
      )}

      {notaNoEditor && (
        <EditorNota
          nota={notaNoEditor === 'nova' ? null : notaNoEditor}
          {...cerebro}
          aoFechar={() => definirNotaNoEditor(null)}
          aoSalvar={salvarNota}
          aoExcluir={apagarNota}
        />
      )}

      {ajustesAbertos && (
        <AjustesCelo
          configuracao={configuracao}
          claudeDisponivel={claudeDisponivel}
          aoFechar={() => definirAjustesAbertos(false)}
          aoSalvar={salvarAjustes}
          aoOuvirAmostra={ouvirAmostra}
          aoAbrirContas={() => {
            definirAjustesAbertos(false);
            abrirContas();
          }}
        />
      )}

      {contasAbertas && ajustesDaRotina && (
        <ContasERotina
          ajustes={ajustesDaRotina}
          resultado={contasAbertas.resultado}
          aoFechar={() => definirContasAbertas(null)}
          aoMudarContas={(ajustes) => mudarAjustesDaRotina(ajustes, ['agenda', 'emails'])}
          aoMudarPreferencias={(ajustes) => mudarAjustesDaRotina(ajustes, ['noticias', 'tempo'])}
        />
      )}
    </div>
  );
}

// Mostrado no lugar do Celo quando os dados dele não podem ser lidos.
function Impedimento({ faltaMigracao, aoTentarDeNovo }) {
  return (
    <section className="cartao cartao-corpo max-w-2xl">
      {faltaMigracao ? (
        <>
          <h2 className="text-base">Falta criar as tabelas do {NOME_ASSISTENTE}</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
            <li>Abra o SQL Editor do seu projeto no Supabase.</li>
            <li>
              Cole o conteúdo de <code className="font-mono text-texto">supabase/migracoes/010-celo.sql</code> e
              execute. Se este banco nunca teve o agente, rode antes o{' '}
              <code className="font-mono text-texto">009-cassio.sql</code>.
            </li>
            <li>Volte aqui e verifique de novo.</li>
          </ol>
        </>
      ) : (
        <>
          <h2 className="text-base">Não foi possível carregar o {NOME_ASSISTENTE}</h2>
          <p className="mt-2 text-sm">Confira a conexão com o Supabase e tente novamente.</p>
        </>
      )}
      <button type="button" className="botao-secundario mt-4" onClick={aoTentarDeNovo}>
        <RefreshCw className="size-4" aria-hidden="true" />
        {faltaMigracao ? 'Verificar de novo' : 'Tentar novamente'}
      </button>
    </section>
  );
}
