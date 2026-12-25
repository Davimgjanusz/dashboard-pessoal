import { Play } from 'lucide-react';
import { NOME_ASSISTENTE } from '../constantes';

// As duas telas antes do Celo: a sincronização, enquanto os dados carregam, e a
// ativação. O clique em ativar é o gesto que o navegador exige para liberar áudio e microfone.
export default function Abertura({ sincronizando, escutaDisponivel, aoAtivar, aoUsarTexto }) {
  return (
    <div className="flex min-h-[30rem] flex-col items-center justify-center gap-5 px-4 py-12 text-center">
      <p className="palco-nome text-4xl sm:text-6xl">{NOME_ASSISTENTE}</p>
      <hr className="palco-filete" />

      {sincronizando ? (
        <div key="sincronizando" role="status">
          <p className="palco-piscando font-mono text-sm tracking-[0.2em] text-texto-suave uppercase">
            Sincronizando dados...
          </p>
          <p className="meta mt-3 tracking-[0.2em] uppercase">v5.0 · rebuild</p>
        </div>
      ) : (
        <div key="ativacao" className="palco-surgir flex flex-col items-center gap-3">
          {escutaDisponivel ? (
            <>
              <button type="button" className="palco-ativar" onClick={aoAtivar}>
                <Play className="size-4 fill-current" aria-hidden="true" />
                Ativar sistema
              </button>
              <p className="meta tracking-[0.2em] uppercase">Clique para iniciar</p>
              <button type="button" className="botao-sutil mt-4" onClick={aoUsarTexto}>
                Usar só por texto
              </button>
              <p className="texto-apoio max-w-sm">
                Com o microfone ligado, o navegador envia o áudio para o serviço de voz dele transformar em texto. No
                Chrome, é o do Google.
              </p>
            </>
          ) : (
            <>
              <button type="button" className="palco-ativar" onClick={aoUsarTexto}>
                <Play className="size-4 fill-current" aria-hidden="true" />
                Ativar sistema
              </button>
              <p className="texto-apoio max-w-sm">
                Este navegador não transforma voz em texto, então a conversa será só por escrito. Para falar com o{' '}
                {NOME_ASSISTENTE}, abra no Chrome ou no Edge.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
