import { describe, expect, it, vi } from 'vitest';
import { EJERCICIOS } from '@comun/datos/ejercicios';
import type { Entreno, SerieRegistrada } from '@comun/motor/entreno';
import { entrenoVacio, rutinaVacia } from '@comun/motor/rutinas';
import { cifra, contar, kilos, leerNumero, volumen } from './numeros';
import { loQueToca } from './plan';
import { semanaDe, subidasDe } from './semana';
import { comparado, datosDeEntreno, queEs, rangoDeSemana, resumenParaCompartir, serieCorta, textoDeSerie } from './textos';

const porId = new Map(EJERCICIOS.map((e) => [e.id, e]));
const PRESS = 'press-de-banca-con-barra';
const CINTA = EJERCICIOS.find((e) => e.medida === 'distancia-tiempo')!.id;
const hecha = (extra: Partial<SerieRegistrada>): SerieRegistrada => ({ hecha: true, tipo: 'normal', ...extra });
let n = 0;
const entreno = (fecha: string, ejercicios: Record<string, SerieRegistrada[]>, extra: Partial<Entreno> = {}): Entreno => ({
  ...entrenoVacio(),
  id: `e${n++}`,
  fecha,
  comienzo: `${fecha}T10:00:00.000Z`,
  fin: `${fecha}T11:00:00.000Z`,
  ejercicios: Object.entries(ejercicios).map(([ejercicioId, series], i) => ({ id: `l${i}`, ejercicioId, descanso: 90, series })),
  ...extra,
});

describe('los números', () => {
  it('se escriben en español', () => {
    expect([cifra(1284), cifra(11360), cifra(1234567), cifra(82.5, 1), cifra(0), cifra(999)]).toEqual([
      '1.284', '11.360', '1.234.567', '82,5', '0', '999',
    ]);
    expect([cifra(-3), cifra(-0.2)]).toEqual(['−3', '0']);
    expect([kilos(80), kilos(82.5), kilos(81.25), kilos(1.25), kilos(80.0000001)]).toEqual(['80', '82,5', '81,25', '1,25', '80']);
    expect([volumen(11360), volumen(112340)]).toEqual([{ numero: '11.360', unidad: 'kg' }, { numero: '112,3', unidad: 't' }]);
    expect([contar(0, 'serie', 'series'), contar(1, 'serie', 'series'), contar(3, 'serie', 'series')]).toEqual(['ninguna', '1 serie', '3 series']);
  });

  it('se entienden con coma y con punto', () => {
    expect([leerNumero('82,5'), leerNumero('82.5'), leerNumero(' 80 '), leerNumero(',5'), leerNumero('0')]).toEqual([82.5, 82.5, 80, 0.5, 0]);
    expect([leerNumero(''), leerNumero(','), leerNumero('ocho'), leerNumero('-5'), leerNumero('1,2,3')]).toEqual(Array(5).fill(undefined));
  });
});

describe('la semana', () => {
  const previo = entreno('2026-08-12', { [PRESS]: [hecha({ peso: 77.5, reps: 8 })] });
  const martes = entreno('2026-08-18', { [PRESS]: [hecha({ peso: 80, reps: 8 }), hecha({ peso: 40, reps: 10, tipo: 'calentamiento' })] });
  const jueves = entreno('2026-08-20', { [CINTA]: [hecha({ segundos: 1800, distancia: 5 })] });
  const todos = [jueves, martes, previo];
  const semana = semanaDe(todos, EJERCICIOS, porId, '2026-08-17');

  it('reparte los entrenos por día y les pone nombre', () => {
    expect(semana.dias.map((d) => d.rotulo)).toEqual(['', 'Pecho', '', 'Cardio', '', '', '']);
    expect(semana.dias.map((d) => d.soloCardio)).toEqual([false, false, false, true, false, false, false]);
    expect(semana.dias[1].volumen).toBe(640);
  });

  it('suma sin el calentamiento', () => {
    expect(semana).toMatchObject({ series: 2, volumen: 640 });
    expect(semana.cardio).toMatchObject({ minutos: 30, kilometros: 5 });
  });

  it('lo que está en curso todavía no cuenta', () => {
    const enCurso = { ...martes, id: 'x', fin: null };
    expect(semanaDe([enCurso], EJERCICIOS, porId, '2026-08-17').entrenos).toEqual([]);
  });

  it('dice en qué se ha subido desde la última vez', () => {
    expect(subidasDe(semana, todos)).toEqual([{ ejercicioId: PRESS, kilos: 2.5, repeticiones: 0, ahora: { peso: 80, reps: 8 } }]);
  });

  it('con el mismo peso, cuentan las repeticiones; con menos, no se dice nada', () => {
    const mas = entreno('2026-08-19', { [PRESS]: [hecha({ peso: 77.5, reps: 10 })] });
    expect(subidasDe(semanaDe([mas, previo], EJERCICIOS, porId, '2026-08-17'), [mas, previo])[0]).toMatchObject({ kilos: 0, repeticiones: 2 });
    const menos = entreno('2026-08-19', { [PRESS]: [hecha({ peso: 70, reps: 15 })] });
    expect(subidasDe(semanaDe([menos, previo], EJERCICIOS, porId, '2026-08-17'), [menos, previo])).toEqual([]);
  });

  it('un ejercicio que se estrena no es una subida', () => {
    expect(subidasDe(semanaDe([martes], EJERCICIOS, porId, '2026-08-17'), [martes])).toEqual([]);
  });

  it('se compara con la última sesión, no con el récord de siempre', () => {
    const record = entreno('2026-01-10', { [PRESS]: [hecha({ peso: 100, reps: 5 })] });
    expect(subidasDe(semana, [...todos, record])[0]).toMatchObject({ kilos: 2.5 });
  });

  it('se puede mandar en texto', () => {
    const texto = resumenParaCompartir(semana, subidasDe(semana, todos), (id) => porId.get(id)!.nombre);
    expect(texto).toContain('2 entrenos');
    expect(texto).toContain('30 min y 5 km de cardio');
    expect(texto).toContain('· Press de banca con barra: 80 × 8 (+2,5 kg)');
  });
});

describe('las frases', () => {
  it('el rango de la semana lleva los dos meses y el año sólo si hacen falta', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 28, 9) });
    expect(rangoDeSemana('2026-08-17')).toBe('Del 17 al 23 de agosto');
    expect(rangoDeSemana('2026-08-31')).toBe('Del 31 de agosto al 6 de septiembre');
    expect(rangoDeSemana('2026-12-28')).toBe('Del 28 de diciembre al 3 de enero');
    expect(rangoDeSemana('2025-08-18')).toBe('Del 18 al 24 de agosto de 2025');
    expect(rangoDeSemana('2024-12-30')).toBe('Del 30 de diciembre al 5 de enero de 2025');
    vi.useRealTimers();
  });

  it('comparar', () => {
    expect([comparado(10, 7), comparado(7, 10), comparado(7, 7)]).toEqual(['3 más', '3 menos', 'igual']);
  });

  it('cada forma de medir se escribe a su manera', () => {
    expect(textoDeSerie({ peso: 82.5, reps: 8 }, 'peso-reps')).toBe('82,5 kg × 8');
    expect(textoDeSerie({ reps: 12 }, 'reps')).toBe('12 rep');
    expect(textoDeSerie({ peso: 10, reps: 8 }, 'reps')).toBe('+10 kg × 8');
    expect(textoDeSerie({ segundos: 45 }, 'tiempo')).toBe('45 s');
    expect(textoDeSerie({ peso: 24, segundos: 30 }, 'peso-tiempo')).toBe('24 kg · 30 s');
    expect(textoDeSerie({ distancia: 5.2, segundos: 1800 }, 'distancia-tiempo')).toBe('5,2 km en 30 min');
    expect(textoDeSerie({ calorias: 210 }, 'distancia-tiempo')).toBe('210 kcal');
    expect(textoDeSerie({}, 'peso-reps')).toBe('—');
    expect([serieCorta({ peso: 80, reps: 8 }, 'peso-reps'), serieCorta({ segundos: 1800 }, 'distancia-tiempo')]).toEqual(['80×8', '30 min']);
  });
});

describe('qué toca hoy', () => {
  const dia = (id: string) => ({ id, nombre: id, ejercicios: [{ ejercicioId: PRESS, series: 3, reps: '8', descanso: 90 }] });
  const ppp = { ...rutinaVacia('PPL'), id: 'ppl', dias: [dia('empuje'), dia('tiron'), dia('pierna')] };
  const torso = { ...rutinaVacia('Torso'), id: 'torso', dias: [dia('t1')] };

  it('sin rutinas, nada; con una nueva, su primer día', () => {
    expect(loQueToca([], [])).toBeNull();
    expect(loQueToca([rutinaVacia()], [])).toBeNull();
    expect(loQueToca([ppp], [])?.dia.id).toBe('empuje');
  });

  it('el siguiente al último que se hizo, y tras el último otra vez el primero', () => {
    const tras = (diaId: string) => loQueToca([torso, ppp], [entreno('2026-08-18', {}, { rutinaId: 'ppl', diaId })])?.dia.id;
    expect([tras('empuje'), tras('tiron'), tras('pierna'), tras('borrado')]).toEqual(['tiron', 'pierna', 'empuje', 'empuje']);
  });

  it('una favorita manda sobre la última que se hizo', () => {
    const plan = loQueToca([{ ...ppp, favorita: true }, torso], [entreno('2026-08-18', {}, { rutinaId: 'torso', diaId: 't1' })]);
    expect(plan?.rutina.id).toBe('ppl');
  });
});

describe('los números de un entreno', () => {
  const numeros = (e: Entreno) => datosDeEntreno(e, EJERCICIOS).map((d) => `${d.numero} ${d.nombre}`);
  const enLaCinta = hecha({ distancia: 5.24, segundos: 1500, calorias: 310 });

  it('con pesas: lo movido, las series y lo que se tardó', () => {
    const e = entreno('2026-12-01', { [PRESS]: [hecha({ peso: 80, reps: 8 }), hecha({ peso: 80, reps: 7 })] });
    expect(numeros(e)).toEqual(['1.200 kg movidos', '2 series', '60 minutos']);
  });

  it('un minuto es uno', () => {
    const e = { ...entreno('2026-12-01', { [PRESS]: [hecha({ peso: 80, reps: 8 })] }), comienzo: '2026-12-01T18:00:00Z', fin: '2026-12-01T18:00:40Z' };
    expect(numeros(e)).toEqual(['640 kg movidos', '1 serie', '1 minuto']);
  });

  it('si hubo las dos cosas, los minutos son los de cardio', () => {
    const e = entreno('2026-12-01', { [PRESS]: [hecha({ peso: 80, reps: 8 })], [CINTA]: [enLaCinta] });
    expect(numeros(e).at(-1)).toBe('25 min de cardio');
    expect(numeros(e)[0]).toBe('640 kg movidos');
  });

  it('sólo cardio: lo recorrido, y no «una serie»', () => {
    expect(numeros(entreno('2026-12-01', { [CINTA]: [enLaCinta] }))).toEqual(['25 min de cardio', '5,2 km', '310 kcal']);
    expect(numeros(entreno('2026-12-01', { [CINTA]: [hecha({ segundos: 1500 })] }))).toEqual(['25 min de cardio']);
  });

  it('un ejercicio de pesas sin hacer no cambia que sólo fuera cardio', () => {
    const e = entreno('2026-12-01', { [PRESS]: [{ hecha: false, tipo: 'normal', peso: 80, reps: 8 }], [CINTA]: [enLaCinta] });
    expect(numeros(e)[1]).toBe('5,2 km');
  });
});

describe('qué es cada ejercicio', () => {
  const de = (id: string) => queEs(EJERCICIOS.find((e) => e.id === id)!);

  it('lo que trabaja y con qué se hace, sin decir dos veces la misma palabra', () => {
    expect(de(PRESS)).toBe('Pecho · barra');
    expect(de(CINTA)).toBe('Cardio');
    expect(EJERCICIOS.map(queEs).filter((t) => /(\p{L}+) · \1$/iu.test(t))).toEqual([]);
  });
});
