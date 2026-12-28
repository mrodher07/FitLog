/** Cómo se hace un ejercicio: tres párrafos y un vídeo. */

import { Linking, View } from 'react-native';
import type { Ejercicio } from '@comun/datos/ejercicios';
import { tecnicaDe, videoDe } from '@comun/datos/tecnica';
import { Texto } from '@/diseno/texto';
import { Hoja } from '@/navegacion/Capas';
import { navegacion } from '@/navegacion/pila';
import { decir } from '@/piezas/avisos';
import { Boton } from '@/piezas/controles';

function Parte({ titulo, texto, aviso }: { titulo: string; texto: string; aviso?: boolean }) {
  return (
    <View style={{ gap: 3 }}>
      <Texto papel="fuerte" color={aviso ? 'aviso' : 'texto'}>{titulo}</Texto>
      <Texto style={{ lineHeight: 23 }}>{texto}</Texto>
    </View>
  );
}

export function Tecnica({ ejercicio }: { ejercicio: Ejercicio }) {
  const t = tecnicaDe(ejercicio.id);
  return (
    <View style={{ gap: 16 }}>
      {t ? (
        <>
          <Parte titulo="Cómo te colocas" texto={t.preparacion} />
          <Parte titulo="El movimiento" texto={t.ejecucion} />
          <Parte titulo="Lo que más se hace mal" texto={t.fallo} aviso />
        </>
      ) : (
        <Texto color="suave">Este lo has creado tú, así que no trae explicación. El vídeo sí te puede ayudar.</Texto>
      )}
      <Boton
        texto="Buscar vídeos de este ejercicio"
        icono="video"
        onPress={() =>
          void Linking.openURL(videoDe(ejercicio.nombre, ejercicio.id)).catch(() => decir('No se ha podido abrir YouTube'))
        }
      />
    </View>
  );
}

export const verTecnica = (ejercicio: Ejercicio) =>
  navegacion.abrirHoja(
    'tecnica',
    <Hoja titulo={ejercicio.nombre}>
      <Tecnica ejercicio={ejercicio} />
    </Hoja>,
  );
