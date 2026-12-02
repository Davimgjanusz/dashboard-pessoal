// Marca do Segundo Cérebro: um corpo arredondado dividido por uma fissura em S,
// que lê ao mesmo tempo como dobra cerebral e como grão de café. A placa usa a
// cor de destaque do tema (currentColor), então acompanha o claro e o escuro.
export default function MarcaGlifo({ className = 'size-7' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="7" fill="currentColor" />
      <circle cx="16" cy="16" r="8.6" fill="var(--destaque-contraste)" />
      <path
        d="M16 7.4c-3.2 2.8 3.2 6.2 0 8.6-3.2 2.4 3.2 5.8 0 8.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
