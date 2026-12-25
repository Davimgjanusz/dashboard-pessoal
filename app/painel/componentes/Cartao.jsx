import Link from 'next/link';

// Cartão do Painel central: título, um link opcional e o conteúdo.
export default function Cartao({ titulo, href, textoLink, aoNavegar, classe = '', children }) {
  return (
    <section className={`cartao ${classe}`}>
      <header className="cartao-cabecalho">
        <h2 className="titulo-cartao">{titulo}</h2>
        {href && (
          <Link href={href} className="text-xs text-destaque hover:underline" onClick={aoNavegar}>
            {textoLink}
          </Link>
        )}
      </header>
      <div className="cartao-corpo">{children}</div>
    </section>
  );
}
