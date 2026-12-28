import { expect, it } from 'vitest';
import { crearNavegacion } from './pila';

const nada = null as never;

it('atrás quita la capa de más arriba, luego vuelve a la semana y luego sale', () => {
  const n = crearNavegacion();
  n.irA('rutinas');
  n.abrirPagina('rutina', nada);
  n.abrirHoja('borrar', nada);
  expect(n.atras()).toBe(true);
  expect(n.leer().hojas[0].saliendo).toBe(true);
  expect(n.leer().paginas[0].saliendo).toBe(false);
  expect(n.atras()).toBe(true);
  expect(n.leer().paginas[0].saliendo).toBe(true);
  expect(n.atras()).toBe(true);
  expect(n.leer().pestana).toBe('semana');
  expect(n.atras()).toBe(false);
});

it('un doble toque no abre dos veces la misma página', () => {
  const n = crearNavegacion();
  n.abrirPagina('ajustes', nada);
  n.abrirPagina('ajustes', nada);
  expect(n.leer().paginas).toHaveLength(1);
  n.cerrarPagina();
  n.abrirPagina('ajustes', nada);
  expect(n.leer().paginas).toHaveLength(2);
});

it('abrir una página cierra las hojas que hubiera', () => {
  const n = crearNavegacion();
  n.abrirHoja('menu', nada);
  n.abrirPagina('ajustes', nada);
  expect(n.leer().hojas[0].saliendo).toBe(true);
  n.quitar(n.leer().hojas[0].clave);
  expect(n.leer().hojas).toHaveLength(0);
});

it('una página sólo tapa lo de debajo desde que termina de entrar', () => {
  const n = crearNavegacion();
  n.abrirPagina('ajustes', nada);
  const { clave } = n.leer().paginas[0];
  expect(n.leer().paginas[0].puesta).toBe(false);
  n.haEntrado(clave);
  expect(n.leer().paginas[0]).toMatchObject({ puesta: true, saliendo: false });
  n.atras();
  expect(n.leer().paginas[0].saliendo).toBe(true);
});
