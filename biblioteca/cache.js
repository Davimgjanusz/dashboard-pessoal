// Guarda na memória do servidor o que foi buscado na internet. Mora em globalThis porque
// o Next carrega os módulos separadamente para as rotas e para as ações.
import 'server-only';

// Cada módulo tem a sua memória, com um nome só dele: o que um guarda, outro não lê.
export function criarCache(nome) {
  const memoria = (globalThis[`__cache:${nome}`] ??= new Map());

  // Devolve o que está guardado enquanto for recente; depois disso, busca de novo. O que foi
  // lido com problemas nunca conta como recente. Pedidos simultâneos esperam a mesma busca. Um
  // valor null não é guardado.
  async function lembrar(chave, { validade, forcar = false }, buscar) {
    const atual = memoria.get(chave) ?? {};
    if (atual.busca) return atual.busca;
    const recente = atual.valor && !atual.valor.problemas?.length && Date.now() - atual.quando < validade;
    if (recente && !forcar) return atual.valor;

    const busca = buscar(atual.valor ?? null).then(
      (valor) => {
        // Se foi esquecido no meio da busca, como ao desconectar uma conta, não volta.
        if (memoria.get(chave)?.busca === busca) memoria.set(chave, { valor, quando: Date.now() });
        return valor;
      },
      (erro) => {
        if (memoria.get(chave)?.busca === busca) memoria.set(chave, { valor: atual.valor, quando: atual.quando });
        throw erro;
      },
    );
    memoria.set(chave, { ...atual, busca });
    return busca;
  }

  // O que já está guardado, sem buscar nada.
  function espiar(chave) {
    return memoria.get(chave)?.valor ?? null;
  }

  function esquecer(prefixo) {
    for (const chave of memoria.keys()) {
      if (chave.startsWith(prefixo)) memoria.delete(chave);
    }
  }

  return { lembrar, espiar, esquecer };
}
