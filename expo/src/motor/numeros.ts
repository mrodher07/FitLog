/**
 * Cómo se escriben los números y cómo se entienden los que escribe uno.
 *
 * Los formatos se hacen a mano y no con `toLocaleString`: el motor de JavaScript del móvil no
 * siempre trae los datos del español, y entonces 1.284 sale como «1,284», que aquí significa
 * otra cosa.
 */

/** Con puntos en los miles y coma en los decimales: `1.284` y `82,5`. */
export function cifra(n: number, decimales = 0): string {
  const [enteros, resto] = Math.abs(n).toFixed(decimales).split('.');
  const conPuntos = enteros.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  /* Un «-0» no es un número que se quiera leer. */
  const esCero = !/[1-9]/.test(enteros + (resto ?? ''));
  return `${n < 0 && !esCero ? '−' : ''}${conPuntos}${resto ? `,${resto}` : ''}`;
}

/** Con los decimales que tenga, dos como mucho: `80`, `82,5` y `81,25`. */
export function kilos(n: number): string {
  const redondeado = Math.round(n * 100) / 100;
  const decimales = Number.isInteger(redondeado) ? 0 : Number.isInteger(redondeado * 10) ? 1 : 2;
  return cifra(redondeado, decimales);
}

/** El volumen: en kilos mientras se pueda leer, y en toneladas cuando ya son demasiadas cifras. */
export function volumen(kg: number): { numero: string; unidad: string } {
  return kg >= 100_000 ? { numero: cifra(kg / 1000, 1), unidad: 't' } : { numero: cifra(kg), unidad: 'kg' };
}

/** «1 serie», «3 series», «ninguna». El plural se hace bien porque se lee constantemente. */
export function contar(n: number, uno: string, varios: string, ninguno = 'ninguna'): string {
  if (n === 0) return ninguno;
  return `${cifra(n)} ${n === 1 ? uno : varios}`;
}

/**
 * El número que alguien ha tecleado, o `undefined` si no hay ninguno.
 *
 * Vale coma y vale punto: cada teclado numérico pone el suyo, y pelearse con eso entre series no
 * es plan. Los negativos no existen aquí.
 */
export function leerNumero(texto: string): number | undefined {
  const limpio = texto.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d*\.?\d*$/.test(limpio) || !/\d/.test(limpio)) return undefined;
  const n = Number(limpio);
  return Number.isFinite(n) ? Math.round(n * 1000) / 1000 : undefined;
}
