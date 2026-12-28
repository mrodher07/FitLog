import { describe, expect, it } from 'vitest';
import {
  AJUSTES_POR_DEFECTO,
  ajustesDe,
  ejercicioDe,
  entrenoDe,
  instante,
  listaDe,
  ordenarEntrenos,
  rutinaDe,
} from './formato';

/** Un entreno tal y como lo escribe la aplicación de Flutter: con `null` y hora local. */
const DE_FLUTTER = {
  id: 'id-abc',
  actualizadoEn: '2026-08-19T19:05:10.123456',
  fecha: '2026-08-19',
  nombre: 'Torso · Día 1',
  rutinaId: null,
  diaId: null,
  comienzo: '2026-08-19T18:00:00.000001',
  fin: '2026-08-19T19:05:10.123456',
  notas: null,
  sensacion: null,
  lugar: 'Gimnasio',
  ejercicios: [
    {
      id: 'id-l1',
      ejercicioId: 'press-de-banca-con-barra',
      notas: null,
      descanso: 90,
      series: [
        { peso: 82.5, reps: 8, segundos: null, distancia: null, calorias: null, rpe: 8, hecha: true, tipo: 'normal' },
        { peso: null, reps: null, segundos: null, distancia: null, calorias: null, rpe: null, hecha: false, tipo: 'calentamiento' },
      ],
    },
  ],
};

describe('los instantes', () => {
  it('sin zona son hora local', () => {
    expect(instante('2026-08-19T18:00:00.123456')).toBe(new Date(2026, 7, 19, 18, 0, 0, 123).toISOString());
    expect(instante('2026-08-19T18:00')).toBe(new Date(2026, 7, 19, 18, 0).toISOString());
  });

  it('con zona se pasan a UTC', () => {
    expect(instante('2026-08-19T18:00:00.000Z')).toBe('2026-08-19T18:00:00.000Z');
    expect(instante('2026-08-19T18:00:00+02:00')).toBe('2026-08-19T16:00:00.000Z');
    expect(instante('2026-08-19T18:00:00-0330')).toBe('2026-08-19T21:30:00.000Z');
  });

  it('lo que no es una fecha no se inventa', () => {
    for (const v of [null, undefined, 3, '', 'ayer', '2026-08-19']) expect(instante(v)).toBeUndefined();
  });
});

describe('un entreno de Flutter', () => {
  it('se entiende entero y sin arrastrar huecos', () => {
    const e = entrenoDe(DE_FLUTTER)!;
    expect(e).toMatchObject({ id: 'id-abc', nombre: 'Torso · Día 1', rutinaId: null, lugar: 'Gimnasio' });
    expect(e.comienzo).toBe(new Date(2026, 7, 19, 18, 0, 0, 0).toISOString());
    expect(e.ejercicios[0].series).toEqual([
      { peso: 82.5, reps: 8, rpe: 8, hecha: true, tipo: 'normal' },
      { hecha: false, tipo: 'calentamiento' },
    ]);
    expect('notas' in e).toBe(false);
  });

  it('en curso sigue en curso', () => {
    expect(entrenoDe({ ...DE_FLUTTER, fin: null })!.fin).toBeNull();
  });

  it('uno roto no se lleva por delante a los demás', () => {
    const lista = listaDe([DE_FLUTTER, null, 'x', { id: 'sin-fecha' }, { ...DE_FLUTTER, id: 'otro' }], entrenoDe);
    expect(lista.map((e) => e.id)).toEqual(['id-abc', 'otro']);
  });
});

describe('lo demás', () => {
  it('una rutina sin días es una rutina sin días, no un error', () => {
    expect(rutinaDe({ id: 'r', nombre: 'Torso', actualizadoEn: '2026-08-19T18:00:00' })).toMatchObject({ dias: [] });
  });

  it('un ejercicio propio con un material que no se conoce se queda en «otro»', () => {
    const e = ejercicioDe({ id: 'x', nombre: 'Prensa nueva', grupo: 'Cuádriceps', equipo: 'prensa', medida: 'peso-reps' });
    expect(e).toMatchObject({ grupo: 'Cuádriceps', equipo: 'otro', propio: true, unilateral: false });
  });

  it('los ajustes viejos se completan con los nuevos', () => {
    const a = ajustesDe({ nombre: null, tema: 'claro', descansoPorDefecto: 120, avisoDescanso: false });
    expect(a).toEqual({ ...AJUSTES_POR_DEFECTO, tema: 'claro', descansoPorDefecto: 120, avisoDescanso: false });
    expect(ajustesDe(null)).toEqual(AJUSTES_POR_DEFECTO);
  });

  it('salen del más reciente al más antiguo y con uno en curso como mucho', () => {
    const viejo = entrenoDe({ ...DE_FLUTTER, id: 'viejo', fin: null, comienzo: '2026-08-01T10:00:00Z', actualizadoEn: '2026-08-01T11:00:00Z' })!;
    const nuevo = entrenoDe({ ...DE_FLUTTER, id: 'nuevo', fin: null, comienzo: '2026-08-20T10:00:00Z' })!;
    const orden = ordenarEntrenos([viejo, nuevo]);
    expect(orden.map((e) => [e.id, e.fin])).toEqual([['nuevo', null], ['viejo', '2026-08-01T11:00:00.000Z']]);
  });
});
