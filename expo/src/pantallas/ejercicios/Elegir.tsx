/** Elegir uno o varios ejercicios para meterlos en un entreno o en una rutina. */

import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Ejercicio } from '@comun/datos/ejercicios';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { estado } from '@/estado/usar';
import { useBordeDeAbajo } from '@/navegacion/Capas';
import { navegacion } from '@/navegacion/pila';
import { Boton, BotonDeIcono } from '@/piezas/controles';
import { toque } from '@/sistema/vibrar';
import { crearEjercicio } from './Crear';
import { ListaDeEjercicios } from './Lista';

function Elegir({ alElegir }: { alElegir: (ejercicios: Ejercicio[]) => void }) {
  const c = useColores();
  const margen = useSafeAreaInsets();
  const abajo = useBordeDeAbajo();
  /* En el orden en que se tocan, que es en el que se van a hacer. */
  const [elegidos, setElegidos] = useState<string[]>([]);
  const cambiar = (id: string) => {
    toque();
    setElegidos((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  };
  return (
    <View style={{ flex: 1, paddingTop: margen.top, paddingBottom: abajo }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingLeft: 6, paddingRight: 12 }}>
        <BotonDeIcono icono="cerrar" dice="Cerrar sin añadir" onPress={() => navegacion.cerrarPagina()} />
        <Texto papel="apartado" style={{ flex: 1, paddingLeft: 4 }}>Añadir ejercicios</Texto>
        <BotonDeIcono icono="mas" dice="Crear un ejercicio" onPress={() => crearEjercicio((e) => cambiar(e.id))} />
      </View>
      <View style={{ flex: 1 }}>
        <ListaDeEjercicios elegidos={elegidos} alTocar={(e) => cambiar(e.id)} abajo={24} />
      </View>
      {elegidos.length > 0 ? (
        <View style={{ padding: 20, paddingVertical: 14, borderTopWidth: 1, borderColor: c.linea }}>
          <Boton
            texto={elegidos.length === 1 ? 'Añadir ejercicio' : `Añadir ${elegidos.length} ejercicios`}
            tono="principal"
            grande
            onPress={() => {
              const { porId } = estado.leer();
              alElegir(elegidos.flatMap((id) => porId.get(id) ?? []));
              navegacion.cerrarPagina();
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

export const elegirEjercicios = (alElegir: (ejercicios: Ejercicio[]) => void) =>
  navegacion.abrirPagina('elegir', <Elegir alElegir={alElegir} />);
