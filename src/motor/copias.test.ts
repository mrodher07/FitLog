import { describe, expect, it } from 'vitest';
import { entrenosSinCopia, tocaRecordarCopia } from './copias';
import { entrenoVacio } from './rutinas';

const terminado = (actualizadoEn: string) => ({
  ...entrenoVacio(),
  actualizadoEn,
  fin: actualizadoEn,
});

describe('entrenos sin copia', () => {
  const lista = [
    terminado('2026-08-01T10:00:00.000Z'),
    terminado('2026-08-10T10:00:00.000Z'),
    terminado('2026-08-20T10:00:00.000Z'),
  ];

  it('sin ninguna copia cuentan todos', () => {
    expect(entrenosSinCopia(lista, null)).toBe(3);
  });

  it('con copia, sólo los tocados después', () => {
    expect(entrenosSinCopia(lista, '2026-08-10T10:00:00.000Z')).toBe(1);
  });

  it('el que está en curso no cuenta: todavía no hay nada que copiar', () => {
    expect(entrenosSinCopia([entrenoVacio()], null)).toBe(0);
  });
});

describe('cuándo recordar la copia', () => {
  const ahora = new Date('2026-08-30T10:00:00.000Z');

  it('nunca si no hay nada nuevo, por mucho tiempo que haya pasado', () => {
    expect(tocaRecordarCopia(0, '2020-01-01T00:00:00.000Z', ahora)).toBe(false);
  });

  it('a partir de cuatro entrenos, haya copia o no', () => {
    expect(tocaRecordarCopia(3, null, ahora)).toBe(false);
    expect(tocaRecordarCopia(4, null, ahora)).toBe(true);
    expect(tocaRecordarCopia(4, '2026-08-29T10:00:00.000Z', ahora)).toBe(true);
  });

  it('con pocos entrenos, a las tres semanas de la última copia', () => {
    expect(tocaRecordarCopia(1, '2026-08-10T10:00:00.000Z', ahora)).toBe(false);
    expect(tocaRecordarCopia(1, '2026-08-09T10:00:00.000Z', ahora)).toBe(true);
  });
});
