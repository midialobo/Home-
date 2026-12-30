export const amanha = (agora = new Date()) => {
  const [a, m, d] = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Sao_Paulo'}).format(agora).split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10);
};
export const texto = (data, nomes) => {
  const dia = ['domingo','segunda','terça','quarta','quinta','sexta','sábado'][new Date(data + 'T12:00:00Z').getUTCDay()];
  return `Amanhã, ${dia}: ${new Intl.ListFormat('pt-BR').format(nomes)}.`;
};
