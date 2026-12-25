const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

// Troca &amp;, &#39; e afins pelos caracteres que representam.
export function decodificarEntidades(texto) {
  return texto.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|(\w+));/gi, (original, hexa, decimal, nome) => {
    if (nome) return ENTIDADES[nome.toLowerCase()] ?? original;
    const codigo = hexa ? parseInt(hexa, 16) : Number(decimal);
    return codigo <= 0x10ffff ? String.fromCodePoint(codigo) : original;
  });
}

// Junta os espaços e tira os caracteres invisíveis que as newsletters usam para
// esticar o trecho mostrado na caixa de entrada.
export function limparTexto(texto) {
  return texto
    .replace(/[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Assuntos e nomes com acento podem vir como =?UTF-8?B?...?= ou =?UTF-8?Q?...?=.
export function decodificarCabecalho(texto) {
  return texto
    .replace(/(\?=)\s+(=\?)/g, '$1$2')
    .replace(/=\?([\w-]+)(?:\*[\w-]+)?\?([bq])\?([^?]*)\?=/gi, (original, conjunto, tipo, conteudo) => {
      try {
        const bytes =
          tipo.toLowerCase() === 'b'
            ? Buffer.from(conteudo, 'base64')
            : Buffer.from(
                conteudo.replace(/_/g, ' ').replace(/=([\da-f]{2})/gi, (_, hexa) => String.fromCharCode(parseInt(hexa, 16))),
                'latin1',
              );
        return new TextDecoder(conjunto).decode(bytes);
      } catch {
        return original;
      }
    });
}
