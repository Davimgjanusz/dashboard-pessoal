import { normalizarTexto } from '@/biblioteca/arquivos';

// Nomes das vozes em português do Windows, Edge, Chrome e macOS. O navegador não
// informa se a voz é masculina ou feminina, então a escolha é feita pelo nome.
const NOMES_POR_VOZ = {
  masculina: ['antonio', 'daniel', 'donato', 'fabio', 'humberto', 'julio', 'nicolau', 'valerio', 'felipe'],
  feminina: [
    'francisca', 'thalita', 'maria', 'brenda', 'elza', 'giovanna', 'leila', 'leticia', 'manuela', 'yara',
    'luciana', 'google',
  ],
};

// Trechos longos são cortados pelo Chrome depois de uns 15 segundos de fala.
const LIMITE_CARACTERES_POR_TRECHO = 180;

// Escolhe a melhor voz em português: primeiro o Brasil, depois a voz pedida, depois as naturais.
export function escolherVoz(vozes, vozDesejada) {
  const pontuar = ({ name, lang }) => {
    const nome = normalizarTexto(name);
    return (
      (/^pt[-_]br/i.test(lang) ? 4 : 0) +
      (NOMES_POR_VOZ[vozDesejada].some((conhecido) => nome.includes(conhecido)) ? 2 : 0) +
      (nome.includes('natural') ? 1 : 0)
    );
  };
  return vozes.filter(({ lang }) => /^pt/i.test(lang)).sort((a, b) => pontuar(b) - pontuar(a))[0] ?? null;
}

export function ehVozDesejada({ name }, vozDesejada) {
  const nome = normalizarTexto(name);
  return NOMES_POR_VOZ[vozDesejada].some((conhecido) => nome.includes(conhecido));
}

// Divide o texto em frases; as compridas demais são quebradas entre palavras. Só vale
// a pontuação seguida de espaço, para não partir um número como 1.500,00.
export function dividirEmTrechos(texto) {
  const trechos = [];
  for (const frase of texto.trim().split(/(?<=[.!?…])\s+/)) {
    let atual = '';
    for (const palavra of frase.split(/\s+/)) {
      if (atual && `${atual} ${palavra}`.length > LIMITE_CARACTERES_POR_TRECHO) {
        trechos.push(atual);
        atual = '';
      }
      atual = atual ? `${atual} ${palavra}` : palavra;
    }
    if (atual) trechos.push(atual);
  }
  return trechos;
}

const esperar = (milissegundos) => new Promise((resolver) => setTimeout(resolver, milissegundos));

// As vozes chegam depois que a página abre. Sem nenhuma em 1,5 s, o navegador não tem.
async function obterVozes() {
  const { speechSynthesis } = window;
  if (!speechSynthesis) return [];
  if (speechSynthesis.getVoices().length === 0) {
    await Promise.race([
      new Promise((resolver) => {
        speechSynthesis.onvoiceschanged = resolver;
      }),
      esperar(1500),
    ]);
  }
  return speechSynthesis.getVoices();
}

// Informa a voz que será usada: { nome, ehDesejada } ou null se não houver em português.
export async function consultarVoz(vozDesejada) {
  const voz = escolherVoz(await obterVozes(), vozDesejada);
  return voz && { nome: voz.name, ehDesejada: ehVozDesejada(voz, vozDesejada) };
}

export function criarFala({ aoMudar }) {
  // Cada fala tem um número; quando ele muda, a fala anterior sabe que foi interrompida.
  let vez = 0;
  // Sem uma referência viva, o Chrome pode descartar a fala antes de avisar que terminou.
  let locucao = null;

  function falarTrecho(trecho, voz, vozDesejada) {
    return new Promise((resolver) => {
      locucao = new SpeechSynthesisUtterance(trecho);
      locucao.lang = 'pt-BR';
      locucao.voice = voz;
      // Sem voz masculina instalada, um tom mais grave se aproxima dela.
      if (vozDesejada === 'masculina' && !(voz && ehVozDesejada(voz, vozDesejada))) locucao.pitch = 0.75;

      // O Chrome às vezes não avisa o fim: passado o tempo de sobra, segue em frente.
      const limite = setTimeout(() => {
        window.speechSynthesis.cancel();
        resolver();
      }, 5000 + trecho.length * 140);
      locucao.onend = locucao.onerror = () => {
        clearTimeout(limite);
        resolver();
      };
      window.speechSynthesis.speak(locucao);
    });
  }

  return {
    // Termina quando a fala acaba ou é interrompida. Sem voz no navegador, termina na hora.
    async falar(texto, vozDesejada) {
      vez += 1;
      const minhaVez = vez;
      const vozes = await obterVozes();
      if (vozes.length === 0) return;

      // Falar logo depois de cancelar faz o Chrome engolir a frase nova.
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
        await esperar(80);
      }
      if (minhaVez !== vez) return;

      const voz = escolherVoz(vozes, vozDesejada);
      aoMudar(true);
      for (const trecho of dividirEmTrechos(texto)) {
        if (minhaVez !== vez) return;
        await falarTrecho(trecho, voz, vozDesejada);
      }
      if (minhaVez === vez) aoMudar(false);
    },

    interromper() {
      vez += 1;
      window.speechSynthesis?.cancel();
      aoMudar(false);
    },
  };
}

let contextoDeAudio = null;

// Dois toques curtos avisam que o Celo ouviu o próprio nome e espera o comando.
export function tocarSinal() {
  contextoDeAudio ??= new AudioContext();
  contextoDeAudio.resume();
  [660, 990].forEach((frequencia, i) => {
    const inicio = contextoDeAudio.currentTime + i * 0.1;
    const volume = new GainNode(contextoDeAudio, { gain: 0 });
    volume.gain.setValueAtTime(0, inicio);
    volume.gain.linearRampToValueAtTime(0.08, inicio + 0.015);
    volume.gain.linearRampToValueAtTime(0, inicio + 0.09);
    const oscilador = new OscillatorNode(contextoDeAudio, { frequency: frequencia });
    oscilador.connect(volume).connect(contextoDeAudio.destination);
    oscilador.start(inicio);
    oscilador.stop(inicio + 0.1);
  });
}
