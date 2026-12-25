import { extrairComando } from './palavraDeAtivacao';

// Tempo que o microfone espera o comando depois que o Celo é chamado.
const ESPERA_PELO_COMANDO_MS = 12000;
// Quando a resposta termina em pergunta, sobra mais tempo para pensar no que dizer.
const ESPERA_PELA_RESPOSTA_MS = 25000;
// Folga depois da fala, para o microfone não pegar o fim da própria voz.
const PAUSA_DEPOIS_DA_FALA_MS = 350;

// O navegador encerra a escuta de tempos em tempos. Uma sessão normal volta logo;
// sessões que caem assim que começam voltam cada vez mais devagar.
const SESSAO_NORMAL_MS = 3000;
const REINICIO_MINIMO_MS = 250;
const REINICIO_MAXIMO_MS = 8000;
const FALHAS_DE_REDE_TOLERADAS = 3;

const MICROFONE_BLOQUEADO =
  'O navegador bloqueou o microfone. Libere o acesso no ícone ao lado do endereço e clique no microfone de novo.';

const AVISOS = {
  'not-allowed': MICROFONE_BLOQUEADO,
  'service-not-allowed': MICROFONE_BLOQUEADO,
  'audio-capture': 'Nenhum microfone foi encontrado. Conecte um e clique no microfone de novo.',
};
const AVISO_PADRAO =
  'O reconhecimento de voz do navegador não respondeu. Confira a internet e clique no microfone de novo.';

export function navegadorEscuta() {
  return Boolean(window.SpeechRecognition ?? window.webkitSpeechRecognition);
}

// Escuta contínua com palavra de ativação. O modo é um destes:
// - 'desligado': não ouve.
// - 'espera': ouve, mas só reage se for chamado pelo nome.
// - 'comando': a próxima frase é a pergunta.
export function criarMicrofone({ obterPalavraAtivacao, aoMudarModo, aoOuvirNome, aoReceberComando, aoAvisar }) {
  const Reconhecimento = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  const reconhecimento = new Reconhecimento();
  reconhecimento.lang = 'pt-BR';
  reconhecimento.continuous = true;
  reconhecimento.interimResults = false;
  reconhecimento.maxAlternatives = 3;

  let modo = 'desligado';
  // Enquanto o Celo pensa ou fala, o microfone fica parado: senão ele se ouviria.
  let ocupado = false;
  let ouvindo = false;
  let inicioDaSessao = 0;
  let atraso = REINICIO_MINIMO_MS;
  let falhasDeRede = 0;
  let tempoDoComando = null;
  let tempoDoReinicio = null;

  function mudarModo(novoModo) {
    if (modo === novoModo) return;
    modo = novoModo;
    aoMudarModo(novoModo);
  }

  function pararTemporizadores() {
    clearTimeout(tempoDoComando);
    clearTimeout(tempoDoReinicio);
  }

  function iniciar() {
    clearTimeout(tempoDoReinicio);
    if (modo === 'desligado' || ocupado || ouvindo) return;
    try {
      reconhecimento.start();
    } catch {
      // Já estava iniciando, ou a sessão anterior ainda termina: nesse caso o onend reinicia.
    }
  }

  function agendarReinicio(espera) {
    clearTimeout(tempoDoReinicio);
    tempoDoReinicio = setTimeout(iniciar, espera);
  }

  function abrirComando(espera) {
    clearTimeout(tempoDoComando);
    mudarModo('comando');
    tempoDoComando = setTimeout(() => mudarModo('espera'), espera);
  }

  // Devolve true quando a frase foi para o Celo.
  function interpretar(hipoteses) {
    // O nome pode ter sido entendido só na segunda ou terceira hipótese do navegador.
    const depoisDoNome = hipoteses
      .map((frase) => extrairComando(frase, obterPalavraAtivacao()))
      .find((comando) => comando !== null);

    if (depoisDoNome === '') {
      aoOuvirNome();
      abrirComando(ESPERA_PELO_COMANDO_MS);
      return true;
    }

    const comando = depoisDoNome ?? (modo === 'comando' ? hipoteses[0] : undefined);
    if (!comando) return false;
    clearTimeout(tempoDoComando);
    mudarModo('espera');
    aoReceberComando(comando);
    return true;
  }

  function desligar() {
    pararTemporizadores();
    mudarModo('desligado');
    reconhecimento.abort();
  }

  reconhecimento.onstart = () => {
    ouvindo = true;
    inicioDaSessao = performance.now();
  };

  reconhecimento.onend = () => {
    ouvindo = false;
    if (modo === 'desligado' || ocupado) return;
    const sessaoNormal = performance.now() - inicioDaSessao > SESSAO_NORMAL_MS;
    atraso = sessaoNormal ? REINICIO_MINIMO_MS : Math.min(atraso * 2, REINICIO_MAXIMO_MS);
    agendarReinicio(atraso);
  };

  reconhecimento.onresult = ({ resultIndex, results }) => {
    falhasDeRede = 0;
    for (let i = resultIndex; i < results.length; i += 1) {
      if (ocupado || modo === 'desligado') return;
      if (!results[i].isFinal) continue;
      const hipoteses = Array.from(results[i], ({ transcript }) => transcript.trim()).filter(Boolean);
      if (interpretar(hipoteses)) return;
    }
  };

  reconhecimento.onerror = ({ error: erro }) => {
    // Silêncio e interrupções nossas são normais; o onend cuida de voltar a ouvir.
    if (erro === 'no-speech' || erro === 'aborted') return;
    if (erro === 'network') {
      falhasDeRede += 1;
      if (falhasDeRede < FALHAS_DE_REDE_TOLERADAS) return;
    }
    desligar();
    aoAvisar(AVISOS[erro] ?? AVISO_PADRAO);
  };

  return {
    ligar() {
      falhasDeRede = 0;
      atraso = REINICIO_MINIMO_MS;
      if (modo === 'desligado') mudarModo('espera');
      iniciar();
    },

    desligar,

    // Ouve a próxima frase como pergunta, sem precisar do nome.
    pedirComando() {
      falhasDeRede = 0;
      abrirComando(ESPERA_PELO_COMANDO_MS);
      iniciar();
    },

    pausar() {
      ocupado = true;
      pararTemporizadores();
      reconhecimento.abort();
    },

    retomar({ esperarResposta = false } = {}) {
      ocupado = false;
      if (modo === 'desligado') return;
      if (esperarResposta) abrirComando(ESPERA_PELA_RESPOSTA_MS);
      else mudarModo('espera');
      agendarReinicio(PAUSA_DEPOIS_DA_FALA_MS);
    },

    // Solta o microfone de vez, ao sair da página.
    encerrar() {
      pararTemporizadores();
      modo = 'desligado';
      reconhecimento.abort();
    },
  };
}
