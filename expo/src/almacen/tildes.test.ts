import { describe, expect, it } from 'vitest';
import { arreglarTildes, arreglarTildesEn } from './tildes';

/** Lo que hacía el fallo: cada byte del UTF-8, tomado por una letra. */
const estropear = (texto: string) =>
  [...new TextEncoder().encode(texto)].map((b) => String.fromCharCode(b)).join('');

describe('las tildes estropeadas', () => {
  it('vuelven a ser lo que eran', () => {
    for (const texto of ['Día 1', 'Jalón al pecho', 'Bíceps y tríceps', 'Niño, ¿qué tal?', '40 € — «sí»', '💪 Récord']) {
      expect(estropear(texto)).not.toBe(texto);
      expect(arreglarTildes(estropear(texto))).toBe(texto);
    }
  });

  it('también si se estropearon dos o tres veces', () => {
    expect(arreglarTildes(estropear(estropear('Día 1')))).toBe('Día 1');
    expect(arreglarTildes(estropear(estropear(estropear('Día 1'))))).toBe('Día 1');
  });

  it('no toca un texto sano', () => {
    for (const texto of ['', 'Press de banca', 'Día 1', 'Jalón', 'ñ', 'MÁQUINA Ñ', 'Ç', '¿Ya?', 'año · él', '— «sí» 💪']) {
      expect(arreglarTildes(texto)).toBe(texto);
    }
  });

  it('entra en listas y objetos sin tocar lo que no es texto', () => {
    const roto = { nombre: estropear('Día 1'), series: 3, notas: null, dias: [{ nombre: estropear('Tirón') }] };
    expect(arreglarTildesEn(roto)).toEqual({ nombre: 'Día 1', series: 3, notas: null, dias: [{ nombre: 'Tirón' }] });
  });
});
