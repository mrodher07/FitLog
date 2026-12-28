/** Un ejercicio que no está en la lista. */

import { useState } from 'react';
import { View } from 'react-native';
import { EQUIPOS, GRUPOS, idDeNombre, type Ejercicio, type Equipo, type Grupo, type Medida } from '@comun/datos/ejercicios';
import { Texto } from '@/diseno/texto';
import { estado } from '@/estado/usar';
import { enMayuscula } from '@/motor/textos';
import { Hoja } from '@/navegacion/Capas';
import { navegacion } from '@/navegacion/pila';
import { decir } from '@/piezas/avisos';
import { Boton, Campo, Ficha, Interruptor } from '@/piezas/controles';

const MEDIDAS: { medida: Medida; nombre: string }[] = [
  { medida: 'peso-reps', nombre: 'Kilos y repeticiones' },
  { medida: 'reps', nombre: 'Sólo repeticiones' },
  { medida: 'tiempo', nombre: 'Segundos' },
  { medida: 'peso-tiempo', nombre: 'Kilos y segundos' },
  { medida: 'distancia-tiempo', nombre: 'Minutos y kilómetros' },
];

export function Opciones<T extends string>({
  titulo,
  opciones,
  valor,
  alElegir,
}: {
  titulo: string;
  opciones: { valor: T; nombre: string }[];
  valor: T | undefined;
  alElegir: (valor: T) => void;
}) {
  return (
    <View style={{ gap: 9 }}>
      <Texto papel="notaFuerte" color="suave">{titulo}</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {opciones.map((o) => (
          <Ficha key={o.valor} texto={o.nombre} puesta={o.valor === valor} onPress={() => alElegir(o.valor)} />
        ))}
      </View>
    </View>
  );
}

function Crear({ alCrear }: { alCrear?: (e: Ejercicio) => void }) {
  const [nombre, setNombre] = useState('');
  const [grupo, setGrupo] = useState<Grupo>('Pecho');
  const [equipo, setEquipo] = useState<Equipo>('máquina');
  const [medida, setMedida] = useState<Medida>('peso-reps');
  const [unilateral, setUnilateral] = useState(false);

  const limpio = nombre.trim();
  const id = idDeNombre(limpio);
  const repetido = estado.leer().porId.get(id);
  const vale = limpio.length >= 3 && id !== '' && !repetido;
  return (
    <Hoja
      titulo="Ejercicio nuevo"
      pie={
        <Boton
          texto="Crear"
          tono="principal"
          grande
          disabled={!vale}
          onPress={() => {
            const ejercicio: Ejercicio = { id, nombre: limpio, grupo, equipo, medida, unilateral, secundarios: [], propio: true };
            estado.guardarEjercicio(ejercicio);
            navegacion.cerrarHoja();
            decir(`${limpio} ya está en tu catálogo`);
            alCrear?.(ejercicio);
          }}
        />
      }
    >
      <View style={{ gap: 20, paddingBottom: 8 }}>
        <View style={{ gap: 6 }}>
          <Campo etiqueta="Nombre" valor={nombre} alEscribir={setNombre} placeholder="Como lo buscarías" maxLength={60} />
          {repetido ? <Texto papel="nota" color="aviso">Ya hay uno que se llama así: {repetido.nombre}.</Texto> : null}
        </View>
        <Opciones titulo="Qué se apunta" opciones={MEDIDAS.map((m) => ({ valor: m.medida, nombre: m.nombre }))} valor={medida} alElegir={setMedida} />
        <Opciones titulo="Qué trabaja" opciones={GRUPOS.map((g) => ({ valor: g, nombre: g }))} valor={grupo} alElegir={setGrupo} />
        <Opciones titulo="Con qué se hace" opciones={EQUIPOS.map((q) => ({ valor: q, nombre: enMayuscula(q) }))} valor={equipo} alElegir={setEquipo} />
        <Interruptor titulo="Un lado cada vez" nota="Primero un brazo o una pierna y luego la otra." puesto={unilateral} alCambiar={setUnilateral} />
      </View>
    </Hoja>
  );
}

export const crearEjercicio = (alCrear?: (e: Ejercicio) => void) =>
  navegacion.abrirHoja('crear ejercicio', <Crear alCrear={alCrear} />);
