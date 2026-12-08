// "Hoje" é o dia no fuso do condomínio, não em UTC: o servidor pode estar em UTC, e
// toISOString() vira o dia seguinte depois das 21h de Brasília.
const TZ = process.env.TZ_CONDOMINIO || 'America/Sao_Paulo';

/** "YYYY-MM-DD" no fuso do condomínio. */
const diaNoFuso = (instante = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(instante);

module.exports = { TZ, diaNoFuso };
