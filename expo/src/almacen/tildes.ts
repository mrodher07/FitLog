/**
 * Arreglar las letras que estropeó una restauración antigua.
 *
 * Una versión anterior de la aplicación leía la copia de seguridad tomando cada byte por una
 * letra. El archivo está en UTF-8, donde una «í» son dos bytes, así que «Día 1» volvía como
 * «DÃ\u00ada 1». El JSON seguía siendo válido, no fallaba nada, y el nombre se quedaba roto y
 * guardado. Eso ya no pasa, pero lo que se estropeó sigue así, y se puede deshacer: los bytes
 * originales están intactos, sólo que cada uno disfrazado de letra.
 *
 * Es seguro pasarlo por textos sanos. Sólo se toca una cadena si **todas** sus letras caben en
 * un byte y juntas forman UTF-8 válido, y un texto normal en español no cumple lo segundo: a
 * una «é» suelta le faltaría el byte que la sigue.
 */

/** Los bytes leídos como UTF-8, o `null` si no lo son. Estricto: ante la duda, no toca nada. */
function utf8Estricto(bytes: number[]): string | null {
  let salida = '';
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i];
    let largo: number;
    let codigo: number;
    let minimo: number;
    if (b < 0x80) [largo, codigo, minimo] = [1, b, 0];
    else if (b >= 0xc2 && b <= 0xdf) [largo, codigo, minimo] = [2, b & 0x1f, 0x80];
    else if (b >= 0xe0 && b <= 0xef) [largo, codigo, minimo] = [3, b & 0x0f, 0x800];
    else if (b >= 0xf0 && b <= 0xf4) [largo, codigo, minimo] = [4, b & 0x07, 0x10000];
    else return null;

    if (i + largo > bytes.length) return null;
    for (let j = 1; j < largo; j++) {
      const sigue = bytes[i + j];
      if (sigue < 0x80 || sigue > 0xbf) return null;
      codigo = codigo * 64 + (sigue & 0x3f);
    }
    if (codigo < minimo || codigo > 0x10ffff || (codigo >= 0xd800 && codigo <= 0xdfff)) return null;
    salida += String.fromCodePoint(codigo);
    i += largo;
  }
  return salida;
}

export function arreglarTildes(texto: string): string {
  let actual = texto;
  /* En bucle porque restaurar, copiar y volver a restaurar lo estropeaba dos veces. El tope es
     por no dejar un bucle sin fin, no porque haga falta llegar. */
  for (let vuelta = 0; vuelta < 5; vuelta++) {
    const bytes: number[] = [];
    let hayAlguna = false;
    for (let i = 0; i < actual.length; i++) {
      const codigo = actual.charCodeAt(i);
      if (codigo > 0xff) return actual;
      if (codigo >= 0x80) hayAlguna = true;
      bytes.push(codigo);
    }
    if (!hayAlguna) return actual;
    const arreglado = utf8Estricto(bytes);
    if (arreglado === null) return actual;
    actual = arreglado;
  }
  return actual;
}

/** Lo mismo para todos los textos de un registro, por dentro que estén. */
export function arreglarTildesEn<T>(valor: T): T {
  if (typeof valor === 'string') return arreglarTildes(valor) as T;
  if (Array.isArray(valor)) return valor.map((v) => arreglarTildesEn(v)) as T;
  if (valor && typeof valor === 'object') {
    return Object.fromEntries(
      Object.entries(valor).map(([clave, v]) => [clave, arreglarTildesEn(v)]),
    ) as T;
  }
  return valor;
}
