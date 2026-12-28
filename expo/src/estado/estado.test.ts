import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rutinaVacia } from '@comun/motor/rutinas';
import { discoDeMemoria, leerJson } from '@/almacen/disco';
import { cambiarLinea, marcarHecha } from '@/motor/sesion';
import { crearEstado } from './estado';

const PRESS = 'press-de-banca-con-barra';
const rutina = {
  ...rutinaVacia('Fuerza'),
  id: 'r1',
  dias: [{ id: 'd1', nombre: 'Torso', ejercicios: [{ ejercicioId: PRESS, series: 2, reps: '8', peso: 80, descanso: 120 }] }],
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

async function abierto(disco = discoDeMemoria()) {
  const estado = crearEstado(disco);
  await estado.abrir();
  return { estado, disco };
}

describe('guardar', () => {
  it('varios cambios seguidos se escriben una vez', async () => {
    const { estado, disco } = await abierto();
    const escribir = vi.spyOn(disco, 'escribir');
    for (const nombre of ['a', 'ab', 'abc']) estado.cambiarAjustes({ nombre });
    expect(escribir).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(400);
    expect(escribir).toHaveBeenCalledTimes(1);
    expect(await leerJson(disco, 'ajustes')).toMatchObject({ nombre: 'abc' });
  });

  it('al irse al fondo se vuelca lo pendiente sin esperar', async () => {
    const { estado, disco } = await abierto();
    estado.cambiarAjustes({ nombre: 'Yo' });
    await estado.guardarYa();
    expect(await leerJson(disco, 'ajustes')).toMatchObject({ nombre: 'Yo' });
  });

  it('un entreno que empieza se guarda en el acto', async () => {
    const { estado, disco } = await abierto();
    estado.empezar();
    await vi.advanceTimersByTimeAsync(0);
    expect(await leerJson(disco, 'entrenos')).toHaveLength(1);
  });

  it('si no se puede escribir se dice, y se quita cuando vuelve a poderse', async () => {
    const { estado, disco } = await abierto();
    const fallo = vi.spyOn(disco, 'escribir').mockRejectedValue(new Error('sin espacio'));
    estado.cambiarAjustes({ nombre: 'Yo' });
    await estado.guardarYa();
    expect(estado.leer().falloAlGuardar).toBe(true);
    fallo.mockRestore();
    estado.cambiarAjustes({ nombre: 'Yo mismo' });
    await estado.guardarYa();
    expect(estado.leer().falloAlGuardar).toBe(false);
    expect(await leerJson(disco, 'ajustes')).toMatchObject({ nombre: 'Yo mismo' });
  });
});

describe('un entreno', () => {
  it('de principio a fin, y sigue ahí al volver a abrir', async () => {
    const { estado, disco } = await abierto();
    const e = estado.empezar({ rutina, dia: rutina.dias[0] });
    expect(estado.leer().enCurso?.id).toBe(e.id);
    expect(estado.leer().sesion.lineaId).toBe(e.ejercicios[0].id);

    estado.cambiarEntreno(e.id, (x) => cambiarLinea(x, x.ejercicios[0].id, (l) => marcarHecha(l, 0, { peso: 80, reps: 8 })));
    await estado.guardarYa();
    const otro = await abierto(disco);
    expect(otro.estado.leer().enCurso?.ejercicios[0].series[0]).toMatchObject({ peso: 80, reps: 8, hecha: true });

    expect(estado.terminar(e.id)).toEqual([]);
    expect(estado.leer().enCurso).toBeNull();
    expect(estado.leer().hechos).toHaveLength(1);
  });

  it('no se pueden tener dos a la vez', async () => {
    const { estado } = await abierto();
    const uno = estado.empezar();
    expect(estado.empezar({ rutina, dia: rutina.dias[0] }).id).toBe(uno.id);
    expect(estado.leer().datos.entrenos).toHaveLength(1);
  });

  it('al terminar avisa de los récords', async () => {
    const { estado } = await abierto();
    for (const [peso, esperados] of [[80, 0], [85, 1]] as const) {
      const e = estado.empezar({ rutina, dia: rutina.dias[0] });
      estado.cambiarEntreno(e.id, (x) => cambiarLinea(x, x.ejercicios[0].id, (l) => marcarHecha(l, 0, { peso, reps: 8 })));
      expect(estado.terminar(e.id)).toHaveLength(esperados);
      vi.advanceTimersByTime(1000);
    }
  });

  it('mientras se entrena, la lista de terminados es la misma', async () => {
    const { estado } = await abierto();
    estado.terminar(estado.empezar().id);
    const antes = estado.leer().hechos;
    const e = estado.empezar();
    estado.cambiarEntreno(e.id, (x) => ({ ...x, notas: 'hola' }));
    expect(estado.leer().hechos).toBe(antes);
  });
});

describe('el descanso', () => {
  it('sobrevive a que Android cierre la aplicación, si no ha terminado', async () => {
    const { estado, disco } = await abierto();
    const e = estado.empezar({ rutina, dia: rutina.dias[0] });
    const comienzo = Date.now();
    const descanso = { entrenoId: e.id, lineaId: e.ejercicios[0].id, serie: 0, comienzo, fin: comienzo + 120_000 };
    estado.descansar(descanso);
    await estado.guardarYa();

    expect((await abierto(disco)).estado.leer().sesion.descanso).toEqual(descanso);
    vi.advanceTimersByTime(121_000);
    const tarde = (await abierto(disco)).estado.leer().sesion;
    expect(tarde).toEqual({ lineaId: e.ejercicios[0].id, descanso: null });
  });

  it('no queda ninguno al terminar', async () => {
    const { estado } = await abierto();
    const e = estado.empezar();
    estado.descansar({ entrenoId: e.id, lineaId: 'x', serie: 0, comienzo: 0, fin: Date.now() + 1000 });
    estado.terminar(e.id);
    expect(estado.leer().sesion).toEqual({ lineaId: null, descanso: null });
  });
});

describe('lo demás', () => {
  it('un ejercicio propio entra en el catálogo y sale al borrarlo', async () => {
    const { estado } = await abierto();
    const antes = estado.leer().catalogo.length;
    estado.guardarEjercicio({ id: 'nuevo', nombre: 'Nuevo', grupo: 'Pecho', equipo: 'máquina', secundarios: [], medida: 'peso-reps', unilateral: false });
    expect(estado.leer().catalogo).toHaveLength(antes + 1);
    expect(estado.leer().porId.get('nuevo')).toMatchObject({ propio: true });
    estado.borrarEjercicio('nuevo');
    expect(estado.leer().catalogo).toHaveLength(antes);
  });

  it('duplicar una rutina no comparte nada con la original', async () => {
    const { estado } = await abierto();
    estado.guardarRutina({ ...rutina, favorita: true });
    const copia = estado.duplicarRutina(estado.leer().datos.rutinas[0]);
    expect(copia).toMatchObject({ nombre: 'Fuerza (copia)', favorita: false });
    expect(copia.dias[0].id).not.toBe('d1');
    expect(estado.leer().datos.rutinas.map((r) => r.nombre)).toEqual(['Fuerza', 'Fuerza (copia)']);
  });

  it('restaurar en un móvil nuevo cuenta como tener copia', async () => {
    const { estado } = await abierto();
    estado.terminar(estado.empezar().id);
    const copia = estado.copia();
    const nuevo = (await abierto()).estado;
    expect(nuevo.restaurar(copia)).toBe(1);
    expect(nuevo.leer().hechos).toHaveLength(1);
    expect(nuevo.leer().datos.ajustes.ultimaCopia).not.toBeNull();
  });

  it('empezar de cero lo borra todo de verdad', async () => {
    const { estado, disco } = await abierto();
    estado.terminar(estado.empezar().id);
    estado.cambiarAjustes({ nombre: 'Yo' });
    await estado.empezarDeCero();
    await vi.advanceTimersByTimeAsync(1000);
    expect(estado.leer().datos.entrenos).toEqual([]);
    expect((await abierto(disco)).estado.leer().datos).toEqual(estado.leer().datos);
  });
});
