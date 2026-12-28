/** Los archivos, en un navegador. Sólo se usa para probar las pantallas sin un móvil. */

import type { DiscoAntiguo } from '@/almacen/almacen';
import type { Disco } from '@/almacen/disco';

const con = (archivo: string) => `fitlog/${archivo}`;

export const disco: Disco = {
  async existe(archivo) {
    return localStorage.getItem(con(archivo)) !== null;
  },
  async leer(archivo) {
    return localStorage.getItem(con(archivo));
  },
  async escribir(archivo, texto) {
    localStorage.setItem(con(archivo), texto);
  },
  async renombrar(de, a) {
    localStorage.setItem(con(a), localStorage.getItem(con(de)) ?? '');
    localStorage.removeItem(con(de));
  },
  async borrar(archivo) {
    localStorage.removeItem(con(archivo));
  },
};

export const discoAntiguo: DiscoAntiguo = {
  async leer(archivo) {
    return localStorage.getItem(`app_flutter/${archivo}`);
  },
  async borrar(archivo) {
    localStorage.removeItem(`app_flutter/${archivo}`);
  },
};

export async function guardarFuera(nombre: string, texto: string): Promise<boolean> {
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(enlace.href);
  return true;
}

export async function enviar(nombre: string, texto: string): Promise<void> {
  await guardarFuera(nombre, texto);
}

export function elegirCopia(): Promise<string | null> {
  return new Promise((resolver) => {
    const entrada = document.createElement('input');
    entrada.type = 'file';
    entrada.onchange = async () => resolver((await entrada.files?.[0]?.text()) ?? null);
    entrada.oncancel = () => resolver(null);
    entrada.click();
  });
}
