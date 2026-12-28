/** Convertir un entreno que ha salido bien en algo que se pueda repetir. */

import { useState } from 'react';
import { View } from 'react-native';
import { serieCuenta, type Entreno } from '@comun/motor/entreno';
import { diaDesdeEntreno, rutinaDesdeEntreno } from '@comun/motor/rutinas';
import { Texto } from '@/diseno/texto';
import { estado, useFoto } from '@/estado/usar';
import { kilos } from '@/motor/numeros';
import { nombreCorto } from '@/motor/textos';
import { Hoja } from '@/navegacion/Capas';
import { navegacion } from '@/navegacion/pila';
import { decir } from '@/piezas/avisos';
import { Boton, Campo } from '@/piezas/controles';
import { Opciones } from '../ejercicios/Crear';
import { abrirRutina } from './Rutina';

const NUEVA = 'nueva';

function GuardarComoRutina({ entreno }: { entreno: Entreno }) {
  const { datos, porId } = useFoto();
  const [destino, setDestino] = useState(NUEVA);
  const suyo = entreno.nombre === 'Entreno libre' ? '' : nombreCorto(entreno);
  const [nombre, setNombre] = useState(suyo);
  const [dia, setDia] = useState('');
  const enNueva = destino === NUEVA;
  const rutina = datos.rutinas.find((r) => r.id === destino);
  const nombreDelDia = dia.trim() || (enNueva ? 'Día 1' : suyo || `Día ${(rutina?.dias.length ?? 0) + 1}`);
  /* Se enseña el mismo cálculo que se va a guardar, no uno parecido. */
  const previa = diaDesdeEntreno(entreno, nombreDelDia);
  const conSeries = entreno.ejercicios.some((l) => l.series.some(serieCuenta));

  const guardar = () => {
    let id: string;
    if (rutina) {
      estado.anadirDia(rutina.id, previa);
      id = rutina.id;
    } else {
      const nueva = rutinaDesdeEntreno(entreno, nombre.trim() || 'Rutina nueva', nombreDelDia);
      estado.guardarRutina(nueva, true);
      id = nueva.id;
    }
    navegacion.cerrarHoja();
    decir(rutina ? `Añadido a ${rutina.nombre}` : 'Rutina creada', { nombre: 'Ver', alTocar: () => abrirRutina(id) });
  };

  return (
    <Hoja titulo="Guardar como rutina" pie={<Boton texto="Guardar" tono="principal" grande onPress={guardar} />}>
      <View style={{ gap: 20 }}>
        {datos.rutinas.length > 0 ? (
          <Opciones
            titulo="Dónde"
            opciones={[{ valor: NUEVA, nombre: 'Rutina nueva' }, ...datos.rutinas.map((r) => ({ valor: r.id, nombre: r.nombre }))]}
            valor={destino}
            alElegir={setDestino}
          />
        ) : null}
        {enNueva ? <Campo etiqueta="Nombre de la rutina" valor={nombre} alEscribir={setNombre} placeholder="Rutina nueva" maxLength={60} /> : null}
        <Campo etiqueta="Nombre del día" valor={dia} alEscribir={setDia} placeholder={nombreDelDia} maxLength={40} />
        <View style={{ gap: 6 }}>
          <Texto papel="notaFuerte" color="suave">Lo que se guarda</Texto>
          {previa.ejercicios.map((p, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
              <Texto style={{ flex: 1 }} numberOfLines={1}>{porId.get(p.ejercicioId)?.nombre ?? 'Ejercicio borrado'}</Texto>
              <Texto color="suave">{p.series} × {p.reps}{p.peso ? ` · ${kilos(p.peso)} kg` : ''}</Texto>
            </View>
          ))}
          {conSeries ? null : <Texto papel="nota" color="aviso">No había series marcadas, así que se cuentan todas.</Texto>}
        </View>
      </View>
    </Hoja>
  );
}

export const guardarComoRutina = (entreno: Entreno) =>
  navegacion.abrirHoja('guardar como rutina', <GuardarComoRutina entreno={entreno} />);
