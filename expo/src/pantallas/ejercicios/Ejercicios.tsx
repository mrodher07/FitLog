/** La pestaña del catálogo. */

import { View } from 'react-native';
import { BotonDeIcono } from '@/piezas/controles';
import { Titulo, useAbajo } from '../Pantalla';
import { crearEjercicio } from './Crear';
import { abrirFicha } from './Ficha';
import { ListaDeEjercicios } from './Lista';

export function Ejercicios() {
  const abajo = useAbajo();
  return (
    <View style={{ flex: 1 }}>
      <Titulo titulo="Ejercicios" acciones={<BotonDeIcono icono="mas" dice="Crear un ejercicio" fondo onPress={() => crearEjercicio((e) => abrirFicha(e.id))} />} />
      <View style={{ flex: 1 }}>
        <ListaDeEjercicios alTocar={(e) => abrirFicha(e.id)} abajo={abajo + 28} />
      </View>
    </View>
  );
}
