/**
 * Un identificador nuevo.
 *
 * Vive aparte del almacén porque lo necesitan las dos aplicaciones: la web y la del móvil.
 * `randomUUID` no existe en todas partes —en el navegador hace falta HTTPS y en el motor de
 * JavaScript de Android no está—, de ahí la reserva: el reloj más dos trozos de azar sobran
 * para no chocar con otro id de este mismo dispositivo, que es lo único que se le pide.
 */
export function nuevoId(): string {
  const azar = () => Math.random().toString(36).slice(2, 10);
  return globalThis.crypto?.randomUUID?.() ?? `id-${Date.now().toString(36)}-${azar()}${azar()}`;
}
