export const SEMANAS_NO_GRAFICO = 12;

// Segunda-feira da semana de uma data, à meia-noite no horário local.
function inicioDaSemana(data) {
  const inicio = new Date(data.getFullYear(), data.getMonth(), data.getDate());
  inicio.setDate(inicio.getDate() - ((inicio.getDay() + 6) % 7));
  return inicio;
}

function somarDias(data, dias) {
  const nova = new Date(data);
  nova.setDate(nova.getDate() + dias);
  return nova;
}

// Conta os itens criados em cada uma das últimas semanas, da mais antiga para a atual.
export function agruparPorSemana(movimento, hoje) {
  const semanaAtual = inicioDaSemana(hoje);
  const semanas = Array.from({ length: SEMANAS_NO_GRAFICO }, (_, i) => {
    const inicio = somarDias(semanaAtual, (i - SEMANAS_NO_GRAFICO + 1) * 7);
    return { inicio, fim: somarDias(inicio, 6), total: 0, porTipo: {} };
  });
  const semanaPorInicio = new Map(semanas.map((semana) => [semana.inicio.getTime(), semana]));

  for (const { tipo, quando } of movimento) {
    const semana = semanaPorInicio.get(inicioDaSemana(new Date(quando)).getTime());
    if (!semana) continue;
    semana.total += 1;
    semana.porTipo[tipo] = (semana.porTipo[tipo] ?? 0) + 1;
  }
  return semanas;
}

// Marcas do eixo em números redondos, de zero até cobrir o maior valor.
export function calcularMarcas(maior) {
  const passo = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((valor) => maior <= valor * 4) ?? Math.ceil(maior / 4);
  const quantidade = Math.max(1, Math.ceil(maior / passo));
  return Array.from({ length: quantidade + 1 }, (_, i) => i * passo);
}
