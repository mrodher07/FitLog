/** Peso y medidas del cuerpo. */

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { diasEntre, fechaRelativa, formatoFecha, hoy, sumarDias } from '@comun/motor/fechas';
import { nuevoId } from '@comun/motor/ids';
import { CAMPOS_DEL_CUERPO, medidaVacia, type CampoDelCuerpo, type Medida } from '@comun/motor/medidas';
import { useColores } from '@/diseno/tema';
import { Texto } from '@/diseno/texto';
import { estado, useFoto } from '@/estado/usar';
import { kilos } from '@/motor/numeros';
import { Hoja } from '@/navegacion/Capas';
import { navegacion } from '@/navegacion/pila';
import { decir } from '@/piezas/avisos';
import { Boton, BotonDeIcono, Campo, Ficha, Toque } from '@/piezas/controles';
import { Linea } from '@/piezas/graficos';
import { confirmar, pedirNumero } from '@/piezas/pedir';
import { Tira } from '../ejercicios/Lista';

const enTexto = (m: Medida, clave: CampoDelCuerpo) => {
  const campo = CAMPOS_DEL_CUERPO.find((x) => x.clave === clave)!;
  return `${kilos(m[clave]!)}${campo.unidad === '%' ? ' %' : ` ${campo.unidad}`}`;
};

export function Cuerpo() {
  const c = useColores();
  const { medidas } = useFoto().datos;
  const conDatos = CAMPOS_DEL_CUERPO.filter((x) => medidas.some((m) => typeof m[x.clave] === 'number'));
  const [elegido, setElegido] = useState<CampoDelCuerpo>('peso');
  const campo = conDatos.find((x) => x.clave === elegido) ?? conDatos[0];

  if (medidas.length === 0 || !campo) {
    return (
      <View style={{ gap: 18 }}>
        <Texto color="suave">El peso y las medidas cuentan cosas que los kilos de la barra no ven. Con apuntarlo una vez por semana basta.</Texto>
        <Boton texto="Apuntar la primera" tono="principal" grande onPress={() => apuntar()} />
      </View>
    );
  }
  const serie = medidas.filter((m) => typeof m[campo.clave] === 'number').reverse();
  return (
    <View style={{ gap: 22 }}>
      {conDatos.length > 1 ? (
        <View style={{ marginHorizontal: -20 }}>
          <Tira>
            {conDatos.map((x) => <Ficha key={x.clave} texto={x.nombre} puesta={x.clave === campo.clave} onPress={() => setElegido(x.clave)} />)}
          </Tira>
        </View>
      ) : null}
      <Linea
        key={campo.clave}
        puntos={serie.map((m) => ({ clave: m.id, valor: m[campo.clave]!, titulo: formatoFecha(m.fecha), dia: diasEntre(serie[0].fecha, m.fecha) }))}
        formato={(n) => `${kilos(n)} ${campo.unidad}`}
      />
      <Boton texto="Apuntar medida" tono="principal" onPress={() => apuntar()} />
      <View>
        {medidas.map((m) => (
          <Toque key={m.id} onPress={() => apuntar(m)} style={[estilos.medida, { borderColor: c.linea }]}>
            <Texto papel="nota" color="suave">{fechaRelativa(m.fecha)}{m.notas ? ` · ${m.notas}` : ''}</Texto>
            <Texto>
              {CAMPOS_DEL_CUERPO.filter((x) => typeof m[x.clave] === 'number').map((x) => `${x.nombre} ${enTexto(m, x.clave)}`).join('   ')}
            </Texto>
          </Toque>
        ))}
      </View>
    </View>
  );
}

function Apuntar({ previa }: { previa?: Medida }) {
  const [m, setM] = useState<Medida>(() => previa ?? { id: nuevoId(), actualizadoEn: '', fecha: hoy() });
  const antes = estado.leer().datos.medidas.find((x) => x.id !== m.id);
  return (
    <Hoja
      titulo={previa ? 'Medida' : 'Apuntar medida'}
      nota="Rellena sólo lo que te hayas medido."
      pie={
        <>
          <Boton
            texto="Guardar"
            tono="principal"
            grande
            disabled={medidaVacia(m)}
            onPress={() => {
              estado.guardarMedida(m);
              navegacion.cerrarHoja();
              decir('Medida apuntada');
            }}
          />
          {previa ? (
            <Boton
              texto="Borrar medida"
              tono="peligro"
              onPress={() =>
                confirmar({
                  titulo: 'Borrar medida',
                  texto: `La del ${formatoFecha(previa.fecha)}. No se puede deshacer.`,
                  si: 'Borrar medida',
                  alConfirmar: () => {
                    navegacion.cerrarHoja();
                    estado.borrarMedida(previa.id);
                  },
                })
              }
            />
          ) : null}
        </>
      }
    >
      <View style={{ gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <BotonDeIcono icono="volver" dice="El día anterior" fondo onPress={() => setM({ ...m, fecha: sumarDias(m.fecha, -1) })} />
          <Texto papel="fuerte">{fechaRelativa(m.fecha)}</Texto>
          <BotonDeIcono icono="adelante" dice="El día siguiente" fondo disabled={m.fecha >= hoy()} onPress={() => setM({ ...m, fecha: sumarDias(m.fecha, 1) })} />
        </View>
        <View style={estilos.campos}>
          {CAMPOS_DEL_CUERPO.map((x) => (
            <View key={x.clave} style={estilos.campo}>
              <Texto papel="notaFuerte" color="suave">{x.nombre}</Texto>
              <Boton
                texto={typeof m[x.clave] === 'number' ? enTexto(m, x.clave) : '—'}
                onPress={() =>
                  pedirNumero({
                    titulo: x.nombre,
                    unidad: x.unidad,
                    /* Se parte de la última: el peso de hoy se parece al de la semana pasada. */
                    valor: m[x.clave] ?? antes?.[x.clave],
                    conDecimales: true,
                    maximo: 400,
                    alGuardar: (n) => setM((a) => ({ ...a, [x.clave]: n })),
                  })
                }
              />
            </View>
          ))}
        </View>
        <Campo etiqueta="Notas" valor={m.notas ?? ''} alEscribir={(t) => setM((a) => ({ ...a, notas: t || undefined }))} placeholder="En ayunas, después de entrenar" />
      </View>
    </Hoja>
  );
}

const apuntar = (previa?: Medida) => navegacion.abrirHoja('medida', <Apuntar previa={previa} />);

const estilos = StyleSheet.create({
  medida: { paddingVertical: 11, gap: 2, borderBottomWidth: 1 },
  campos: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6, rowGap: 14 },
  campo: { width: '50%', paddingHorizontal: 6, gap: 6 },
});
