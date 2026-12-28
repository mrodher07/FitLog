/** En el navegador de pruebas la versión es la que hay. `?version=lista` enseña cómo se ve el aviso. */

import type { EstadoDeVersion, Version } from './actualizaciones';

const pedido = new URLSearchParams(globalThis.location?.search).get('version') as EstadoDeVersion | null;

export function useVersion(_antesDeCambiar: () => Promise<void>, _ocupado: boolean): Version {
  return {
    estado: pedido ?? 'al-dia',
    de: new Date(),
    buscar: async () => {},
    aplicar: async () => globalThis.location?.reload(),
  };
}

export const abrirDescarga = async () => {};
export const reiniciar = async () => globalThis.location?.reload();
export const ponerArreglo = async () => false;
