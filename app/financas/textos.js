// Minúsculas e sem acento, para comparar descrições vindas de bancos diferentes.
export function normalizar(texto) {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
