// Peças usadas por mais de uma aba.

export function Cartao({ titulo, apoio, acao, children }) {
  return (
    <section className="cartao">
      <header className="cartao-cabecalho">
        <div className="min-w-0 flex-1">
          <h2 className="titulo-cartao">{titulo}</h2>
          {apoio && <p className="texto-apoio">{apoio}</p>}
        </div>
        {acao}
      </header>
      <div className="cartao-corpo">{children}</div>
    </section>
  );
}

export function Indicador({ rotulo, valor, detalhe }) {
  return (
    <div className="cartao flex flex-col p-4">
      <span className="text-sm text-texto-suave">{rotulo}</span>
      <span className="mt-1 text-2xl font-semibold wrap-anywhere text-texto">{valor}</span>
      <span className="mt-1 text-xs text-texto-fraco">{detalhe}</span>
    </div>
  );
}

// Barra fina de proporção. O valor sempre aparece escrito ao lado dela.
export function Proporcao({ fracao, alerta = false }) {
  return (
    <span className="barra-progresso mt-1.5 block" aria-hidden="true">
      <span
        className={`block h-full ${alerta ? 'bg-alerta' : 'bg-destaque'}`}
        style={{ width: `${Math.min(Math.max(fracao, 0), 1) * 100}%` }}
      />
    </span>
  );
}

export function Vazio({ children }) {
  return <p className="text-sm text-texto-fraco">{children}</p>;
}
