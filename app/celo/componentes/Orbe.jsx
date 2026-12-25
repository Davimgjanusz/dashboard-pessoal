import { useId } from 'react';

// Reator do Celo. O estado ('ocioso', 'ouvindo', 'comando', 'pensando' ou 'falando')
// só muda as animações, que ficam em estilos-globais.css, na seção do palco.
export default function Orbe({ estado }) {
  const id = useId().replace(/\W/g, '');

  return (
    <svg viewBox="0 0 240 240" className="orbe" data-estado={estado} aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-nucleo`}>
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.3" stopColor="var(--palco-cor)" />
          <stop offset="0.68" stopColor="var(--palco-cor)" stopOpacity="0.22" />
          <stop offset="1" stopColor="var(--palco-cor)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-arco`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--palco-cor)" />
          <stop offset="1" stopColor="var(--palco-violeta)" />
        </linearGradient>
      </defs>

      <g fill="none" stroke="var(--palco-cor)">
        <circle className="orbe-onda" cx="120" cy="120" r="58" />
        <circle className="orbe-onda" cx="120" cy="120" r="58" />
        <circle className="orbe-onda" cx="120" cy="120" r="58" />
      </g>

      <g fill="none">
        <circle
          className="orbe-marcas"
          cx="120"
          cy="120"
          r="110"
          stroke="var(--palco-cor)"
          strokeOpacity="0.45"
          strokeWidth="5"
          pathLength="360"
          strokeDasharray="0.8 5.2"
        />
        <circle
          className="orbe-arco"
          cx="120"
          cy="120"
          r="97"
          stroke={`url(#${id}-arco)`}
          strokeWidth="2.5"
          strokeLinecap="round"
          pathLength="360"
          strokeDasharray="96 24 40 24 120 56"
        />
        <circle
          className="orbe-arco-inverso"
          cx="120"
          cy="120"
          r="83"
          stroke="var(--palco-cor)"
          strokeOpacity="0.6"
          strokeWidth="1.5"
          pathLength="360"
          strokeDasharray="60 12 150 18 90 30"
        />
        {/* As bobinas em volta do núcleo, como em um reator. */}
        <circle
          cx="120"
          cy="120"
          r="66"
          stroke="var(--palco-cor)"
          strokeOpacity="0.34"
          strokeWidth="13"
          pathLength="360"
          strokeDasharray="29 7"
        />
        <circle cx="120" cy="120" r="54" stroke="var(--palco-cor)" strokeOpacity="0.7" strokeWidth="1" />
      </g>

      <circle className="orbe-nucleo" cx="120" cy="120" r="50" fill={`url(#${id}-nucleo)`} />
    </svg>
  );
}
