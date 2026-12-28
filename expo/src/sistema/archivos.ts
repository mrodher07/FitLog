/**
 * Los archivos, en el móvil: dónde se guarda todo y cómo entra y sale una copia.
 *
 * Tiene un gemelo, `archivos.web.ts`, para poder probar las pantallas en un navegador. Cada uno
 * hace lo mismo con lo que tiene.
 */

import { Directory, File, Paths } from 'expo-file-system';
import { ResultCode, startActivityAsync } from 'expo-intent-launcher';
import { shareAsync } from 'expo-sharing';
import type { DiscoAntiguo } from '@/almacen/almacen';
import type { Disco } from '@/almacen/disco';

const carpeta = new Directory(Paths.document, 'fitlog');

export const disco: Disco = {
  async existe(archivo) {
    return new File(carpeta, archivo).exists;
  },
  async leer(archivo) {
    const f = new File(carpeta, archivo);
    return f.exists ? f.text() : null;
  },
  async escribir(archivo, texto) {
    if (!carpeta.exists) carpeta.create({ intermediates: true, idempotent: true });
    await new File(carpeta, archivo).write(texto);
  },
  async renombrar(de, a) {
    new File(carpeta, de).rename(a);
  },
  async borrar(archivo) {
    const f = new File(carpeta, archivo);
    if (f.exists) f.delete();
  },
};

/**
 * La carpeta que usaba la aplicación de Flutter. Está al lado de la nuestra, dentro del espacio
 * privado de la aplicación: `…/es.fitlog.fitlog/app_flutter` junto a `…/files`.
 */
const deFlutter = Paths.document.uri.replace(/files\/*$/, 'app_flutter');

export const discoAntiguo: DiscoAntiguo = {
  async leer(archivo) {
    const f = new File(deFlutter, archivo);
    return f.exists ? f.text() : null;
  },
  async borrar(archivo) {
    const f = new File(deFlutter, archivo);
    if (f.exists) f.delete();
  },
};

/**
 * Abre el «guardar como» de Android, el mismo de cualquier otra aplicación, y escribe la copia
 * donde se elija: Descargas, Drive, una tarjeta. Devuelve si se ha guardado de verdad.
 */
export async function guardarFuera(nombre: string, texto: string): Promise<boolean> {
  const { resultCode, data } = await startActivityAsync('android.intent.action.CREATE_DOCUMENT', {
    category: 'android.intent.category.OPENABLE',
    type: 'application/json',
    extra: { 'android.intent.extra.TITLE': nombre },
  });
  if (resultCode !== ResultCode.Success || !data) return false;
  await new File(data).write(texto);
  return true;
}

/** Manda la copia por otra aplicación. Android no cuenta si al final se envió o no. */
export async function enviar(nombre: string, texto: string): Promise<void> {
  const f = new File(Paths.cache, nombre);
  if (f.exists) f.delete();
  await f.write(texto);
  await shareAsync(f.uri, { mimeType: 'application/json', dialogTitle: 'Copia de FitLog' });
}

/**
 * Deja elegir un archivo y devuelve lo que hay dentro, o `null` si se cancela. Se admite
 * cualquiera y no sólo `.json`: lo que llega por WhatsApp o por Drive a menudo ha perdido el tipo
 * por el camino, y entonces saldría en gris sin poderse tocar.
 */
export async function elegirCopia(): Promise<string | null> {
  const { canceled, result } = await File.pickFileAsync({ mimeTypes: '*/*' });
  return canceled || !result ? null : result.text();
}
