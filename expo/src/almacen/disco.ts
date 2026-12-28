/**
 * Guardar sin poder quedarse a medias.
 *
 * Los datos son un archivo JSON por colección, igual que en la versión anterior: un año de
 * entrenos son unos cientos de kilobytes, la aplicación los lee enteros de todas formas —el
 * resumen y los récords tienen que mirarlo todo— y la copia de seguridad es ese mismo formato.
 *
 * Lo que hay que cuidar es el momento de escribir. Si el móvil se apaga a mitad, un JSON
 * cortado no se puede leer, y perder el historial entero es bastante peor que perder el último
 * entreno. Por eso nunca se escribe encima del bueno:
 *
 *   1. Se escribe entero en `nombre.nuevo`.
 *   2. El que había pasa a ser `nombre.anterior`.
 *   3. `nombre.nuevo` pasa a ser `nombre.json`.
 *
 * Se corte donde se corte, siempre queda al menos uno entero, y al leer se prueba en ese orden:
 * el bueno, el nuevo que no llegó a cambiarse de nombre y el anterior.
 */

/** Lo mínimo que hay que saber hacer con archivos. Así se puede probar sin un móvil. */
export interface Disco {
  existe(archivo: string): Promise<boolean>;
  /** El contenido, o `null` si el archivo no existe. */
  leer(archivo: string): Promise<string | null>;
  /** Escribe el archivo entero, creándolo si hace falta. */
  escribir(archivo: string, texto: string): Promise<void>;
  /** Cambia de nombre. El de destino no debe existir. */
  renombrar(de: string, a: string): Promise<void>;
  /** Borra. Si no existe, no pasa nada. */
  borrar(archivo: string): Promise<void>;
}

export async function guardarJson(disco: Disco, nombre: string, contenido: unknown): Promise<void> {
  const [bueno, nuevo, anterior] = [`${nombre}.json`, `${nombre}.nuevo`, `${nombre}.anterior`];
  await disco.escribir(nuevo, JSON.stringify(contenido));
  if (await disco.existe(bueno)) {
    await disco.borrar(anterior);
    await disco.renombrar(bueno, anterior);
  }
  await disco.renombrar(nuevo, bueno);
}

/** Lo guardado, o `null` si no hay nada que se pueda leer. */
export async function leerJson(disco: Disco, nombre: string): Promise<unknown> {
  for (const archivo of [`${nombre}.json`, `${nombre}.nuevo`, `${nombre}.anterior`]) {
    const texto = await disco.leer(archivo);
    if (texto === null) continue;
    try {
      return JSON.parse(texto);
    } catch {
      /* Está cortado. Se aparta en vez de dejar que la próxima escritura lo pise: si algún día
         hiciera falta rescatar algo a mano, está ahí. */
      if (archivo.endsWith('.json')) {
        await disco.borrar(`${nombre}.roto`);
        await disco.renombrar(archivo, `${nombre}.roto`);
      }
    }
  }
  return null;
}

export async function borrarJson(disco: Disco, nombre: string): Promise<void> {
  for (const fin of ['json', 'nuevo', 'anterior', 'roto']) await disco.borrar(`${nombre}.${fin}`);
}

/** Un disco de mentira, para las pruebas. */
export function discoDeMemoria(archivos: Record<string, string> = {}): Disco & { archivos: Record<string, string> } {
  return {
    archivos,
    async existe(archivo) {
      return archivo in archivos;
    },
    async leer(archivo) {
      return archivos[archivo] ?? null;
    },
    async escribir(archivo, texto) {
      archivos[archivo] = texto;
    },
    async renombrar(de, a) {
      if (!(de in archivos)) throw new Error(`No existe ${de}`);
      if (a in archivos) throw new Error(`Ya existe ${a}`);
      archivos[a] = archivos[de];
      delete archivos[de];
    },
    async borrar(archivo) {
      delete archivos[archivo];
    },
  };
}
