import { describe, expect, it } from 'vitest';
import { EJERCICIOS } from '@comun/datos/ejercicios';
import type { EjercicioDelEntreno, SerieRegistrada } from '@comun/motor/entreno';
import { entrenoVacio, rutinaVacia } from '@comun/motor/rutinas';
import {
  anadirEjercicios,
  anadirSerie,
  empezarEntreno,
  marcarHecha,
  moverLinea,
  ponerPeso,
  propuestaDe,
  quitarSerie,
  repsDeTexto,
  rotuloDeSerie,
  serieEnFrase,
  seriePendiente,
  siguienteLinea,
  sigueEntrenando,
  tocaDescansar,
} from './sesion';

const s = (extra: Partial<SerieRegistrada> = {}): SerieRegistrada => ({ hecha: false, tipo: 'normal', ...extra });
const linea = (series: SerieRegistrada[], id = 'l1'): EjercicioDelEntreno => ({
  id, ejercicioId: 'press-de-banca-con-barra', descanso: 90, series,
});

describe('empezar', () => {
  const rutina = {
    ...rutinaVacia('Fuerza'),
    dias: [{ id: 'd1', nombre: 'Torso', ejercicios: [{ ejercicioId: 'press-de-banca-con-barra', series: 4, reps: '6-8', peso: 80, descanso: 180 }] }],
  };

  it('desde una rutina trae las series con su peso y sin marcar', () => {
    const e = empezarEntreno([], 90, { rutina, dia: rutina.dias[0] });
    expect(e).toMatchObject({ nombre: 'Fuerza · Torso', rutinaId: rutina.id, diaId: 'd1', fin: null });
    expect(e.ejercicios[0].series).toEqual(Array(4).fill({ peso: 80, hecha: false, tipo: 'normal' }));
    expect(e.ejercicios[0].descanso).toBe(180);
  });

  it('hereda el sitio del último entreno', () => {
    const ayer = { ...entrenoVacio(), lugar: 'Casa', fin: '2026-08-19T19:00:00.000Z' };
    expect(empezarEntreno([ayer], 90).lugar).toBe('Casa');
    expect('lugar' in empezarEntreno([], 90)).toBe(false);
  });

  it('el cardio entra con una serie y lo demás con tres', () => {
    const cinta = EJERCICIOS.find((e) => e.medida === 'distancia-tiempo')!;
    const press = EJERCICIOS.find((e) => e.id === 'press-de-banca-con-barra')!;
    const e = anadirEjercicios(entrenoVacio(), [press, cinta], 120);
    expect(e.ejercicios.map((l) => l.series.length)).toEqual([3, 1]);
    expect(e.ejercicios[0].descanso).toBe(120);
  });
});

describe('qué se propone', () => {
  const ultima = [s({ peso: 77.5, reps: 8, hecha: true }), s({ peso: 77.5, reps: 7, hecha: true })];

  it('sin nada apuntado, lo de la última vez serie a serie', () => {
    const l = linea([s(), s(), s()]);
    expect(propuestaDe(l, 0, ultima)).toMatchObject({ peso: 77.5, reps: 8 });
    expect(propuestaDe(l, 1, ultima)).toMatchObject({ peso: 77.5, reps: 7 });
    expect(propuestaDe(l, 2, ultima)).toMatchObject({ peso: 77.5, reps: 7 });
  });

  it('si hoy se ha subido el peso, se sigue con el de hoy', () => {
    const l = linea([s({ peso: 80, reps: 8, hecha: true }), s()]);
    expect(propuestaDe(l, 1, ultima)).toMatchObject({ peso: 80, reps: 7 });
  });

  it('la primera vez, lo que diga la rutina', () => {
    expect(propuestaDe(linea([s({ peso: 60 })]), 0, null, '8-10')).toMatchObject({ peso: 60, reps: 8 });
    expect(propuestaDe(linea([s()]), 0, null)).toMatchObject({ peso: undefined, reps: undefined });
  });

  it('el calentamiento no hereda de las series en serio, ni al revés', () => {
    const l = linea([s({ tipo: 'calentamiento', peso: 40, reps: 12, hecha: true }), s(), s({ tipo: 'calentamiento' })]);
    expect(propuestaDe(l, 1, ultima)).toMatchObject({ peso: 77.5, reps: 8 });
    expect(propuestaDe(l, 2, ultima)).toMatchObject({ peso: 40, reps: 12 });
    expect(propuestaDe(linea([s({ tipo: 'calentamiento' })]), 0, ultima).peso).toBeUndefined();
  });

  it('saca las repeticiones de como se escriben en una rutina', () => {
    expect([repsDeTexto('8-10'), repsDeTexto('12'), repsDeTexto('10 por lado')]).toEqual([8, 12, 10]);
    expect([repsDeTexto('al fallo'), repsDeTexto('45 s'), repsDeTexto('5 km'), repsDeTexto(undefined)]).toEqual([
      undefined, undefined, undefined, undefined,
    ]);
  });
});

describe('apuntar una serie', () => {
  it('marcarla guarda lo que se veía y nada más', () => {
    const l = marcarHecha(linea([s(), s()]), 0, { peso: 80, reps: 8, segundos: undefined });
    expect(l.series[0]).toEqual({ peso: 80, reps: 8, hecha: true, tipo: 'normal' });
    expect(l.series[1]).toEqual(s());
  });

  it('el peso subido pasa a las que quedan con el mismo', () => {
    const l = linea([s({ peso: 80 }), s({ peso: 80 }), s({ peso: 90 }), s({ peso: 80, tipo: 'calentamiento' })]);
    expect(ponerPeso(l, 0, 82.5).series.map((x) => x.peso)).toEqual([82.5, 82.5, 90, 80]);
  });

  it('corregir una ya hecha no toca las demás', () => {
    const l = linea([s({ peso: 80, hecha: true }), s({ peso: 80 }), s({ peso: 80 })]);
    expect(ponerPeso(l, 0, 85).series.map((x) => x.peso)).toEqual([85, 80, 80]);
    expect(ponerPeso(l, 1, 85).series.map((x) => x.peso)).toEqual([80, 85, 85]);
  });

  it('las que no tienen peso lo siguen sin que haya que escribírselo', () => {
    const l = ponerPeso(linea([s(), s()]), 0, 60);
    expect(l.series[1].peso).toBeUndefined();
    expect(propuestaDe(l, 1, null).peso).toBe(60);
  });
});

describe('moverse por el entreno', () => {
  const e = {
    ...entrenoVacio(),
    ejercicios: [linea([s()], 'a'), linea([s({ hecha: true })], 'b'), linea([s()], 'c'), linea([s({ hecha: true })], 'd')],
  };

  it('después de uno va el siguiente a medias, y al final se vuelve a los saltados', () => {
    expect(siguienteLinea(e, 'b')?.id).toBe('c');
    expect(siguienteLinea(e, 'c')?.id).toBe('a');
    expect(siguienteLinea({ ...e, ejercicios: [e.ejercicios[1], e.ejercicios[3]] }, 'b')).toBeNull();
  });

  it('mover no se sale por los bordes', () => {
    expect(moverLinea(e, 'c', -1).ejercicios.map((l) => l.id)).toEqual(['a', 'c', 'b', 'd']);
    expect(moverLinea(e, 'a', -1)).toBe(e);
    expect(moverLinea(e, 'd', 1)).toBe(e);
  });

  it('la serie pendiente es la primera sin hacer', () => {
    expect(seriePendiente(linea([s({ hecha: true }), s(), s()]))).toBe(1);
    expect(seriePendiente(linea([s({ hecha: true })]))).toBeNull();
  });
});

describe('cuándo se descansa', () => {
  const con = (...lineas: EjercicioDelEntreno[]) => ({ ...entrenoVacio(), ejercicios: lineas });
  const otra = linea([s()], 'l2');

  it('entre series, y al pasar a otro ejercicio', () => {
    const varias = linea([s(), s()]);
    expect(tocaDescansar(con(varias), varias, 0)).toBe(true);
    const ultima = linea([s({ hecha: true }), s()]);
    expect(tocaDescansar(con(ultima, otra), ultima, 1)).toBe(true);
  });

  it('después de la última del entreno, no', () => {
    const ultima = linea([s({ hecha: true }), s()]);
    expect(tocaDescansar(con(ultima), ultima, 1)).toBe(false);
  });

  it('calentar no se descansa, ni antes de una descendente', () => {
    const l = linea([s({ tipo: 'calentamiento' }), s(), s({ tipo: 'descendente' }), s()]);
    expect(tocaDescansar(con(l), l, 0)).toBe(false);
    const sinCalentar = linea([s({ tipo: 'calentamiento', hecha: true }), s(), s({ tipo: 'descendente' }), s()]);
    expect(tocaDescansar(con(sinCalentar), sinCalentar, 1)).toBe(false);
    const trasLaDescendente = linea([s({ hecha: true }), s({ tipo: 'descendente' }), s()]);
    expect(tocaDescansar(con(trasLaDescendente), trasLaDescendente, 1)).toBe(true);
  });
});

describe('las series', () => {
  it('el calentamiento no gasta número', () => {
    const l = linea([s({ tipo: 'calentamiento' }), s(), s({ tipo: 'fallo' }), s({ tipo: 'descendente' })]);
    expect(l.series.map((_, i) => rotuloDeSerie(l, i))).toEqual(['Calentar', 'Serie 1', 'Fallo 2', 'Desc. 3']);
    expect(l.series.map((_, i) => serieEnFrase(l, i))).toEqual(['el calentamiento', 'la serie 1', 'la serie 2', 'la serie 3']);
  });

  it('una más copia la última en serio, sin marcarla', () => {
    const l = anadirSerie(linea([s({ peso: 80, reps: 8, rpe: 9, hecha: true }), s({ tipo: 'calentamiento', peso: 20 })]));
    expect(l.series[2]).toEqual({ peso: 80, reps: 8, hecha: false, tipo: 'normal' });
  });

  it('siempre queda al menos una', () => {
    const l = linea([s()]);
    expect(quitarSerie(l, 0)).toBe(l);
  });
});

describe('al volver a abrir la aplicación', () => {
  const ahora = Date.parse('2026-12-28T19:00:00Z');
  const tocado = (cuando: string) => ({ actualizadoEn: cuando });

  it('se vuelve derecho al entreno que se está haciendo', () => {
    expect(sigueEntrenando(tocado('2026-12-28T18:57:00Z'), ahora)).toBe(true);
    /* Una hora de cinta es una hora sin tocar el móvil. */
    expect(sigueEntrenando(tocado('2026-12-28T17:45:00Z'), ahora)).toBe(true);
  });

  it('pero no al que se quedó sin terminar, ni si no hay ninguno', () => {
    expect(sigueEntrenando(tocado('2026-12-27T20:00:00Z'), ahora)).toBe(false);
    expect(sigueEntrenando(tocado('cualquier cosa'), ahora)).toBe(false);
    expect(sigueEntrenando(null, ahora)).toBe(false);
  });
});
