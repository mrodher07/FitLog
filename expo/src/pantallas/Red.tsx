/**
 * Lo que hay entre un fallo en una pantalla y que la aplicación se cierre de golpe.
 *
 * Las versiones nuevas llegan solas, así que también puede llegar sola una que falle con los datos
 * de alguien. Cerrarse una y otra vez no le deja ni arreglarlo ni sacar lo suyo; una página que lo
 * diga, sí: desde ella se busca la versión que lo arregla o se guarda una copia.
 */

import { Component, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Texto } from '@/diseno/texto';
import { Avisos, decir } from '@/piezas/avisos';
import { Boton } from '@/piezas/controles';
import { ponerArreglo, reiniciar } from '@/sistema/actualizaciones';
import { alFallar } from '@/sistema/caidas';
import { guardarCopia } from './ajustes/copias';

interface Estado {
  /** Lo que ha fallado, dentro de una caja porque se puede lanzar cualquier cosa, también nada. */
  caida: { fallo: unknown } | null;
}

export class Red extends Component<{ children: ReactNode }, Estado> {
  override state: Estado = { caida: null };
  /** Sólo está cuando ya hay algo puesto en la pantalla. */
  private dejarDeEscuchar: (() => void) | null = null;

  static getDerivedStateFromError(fallo: unknown): Estado {
    return { caida: { fallo } };
  }

  override componentDidMount() {
    /* React avisa de lo que falla al pintar. De lo demás —un botón, una cuenta atrás—, `caidas`. */
    this.dejarDeEscuchar = alFallar((fallo) => this.setState({ caida: { fallo } }));
  }

  override componentWillUnmount() {
    this.dejarDeEscuchar?.();
    this.dejarDeEscuchar = null;
  }

  override render() {
    const { caida } = this.state;
    if (!caida) return this.props.children;
    /* Sin haber llegado a verse nada es mejor caerse: Expo vuelve solo a la versión de antes. */
    if (!this.dejarDeEscuchar) throw caida.fallo;
    return <AlgoHaFallado alReintentar={() => this.setState({ caida: null })} />;
  }
}

function AlgoHaFallado({ alReintentar }: { alReintentar: () => void }) {
  const margen = useSafeAreaInsets();
  const [buscando, setBuscando] = useState(false);

  const buscar = async () => {
    setBuscando(true);
    try {
      if (!(await ponerArreglo())) decir('Todavía no hay ninguna. Prueba dentro de un rato.');
    } catch {
      decir('No he podido mirar si hay una. Comprueba que tienes internet.');
    }
    setBuscando(false);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 12, padding: 28, paddingTop: 28 + margen.top, paddingBottom: 28 + margen.bottom }}>
        <Texto papel="pagina">Algo ha fallado</Texto>
        <Texto color="suave" style={{ marginBottom: 12 }}>
          Lo que tenías apuntado sigue en el móvil. Abre FitLog otra vez y, si vuelve a pasar, busca una versión que lo arregle.
        </Texto>
        <Boton texto="Abrir otra vez" tono="principal" grande onPress={() => void reiniciar().catch(alReintentar)} />
        <Boton texto={buscando ? 'Buscando…' : 'Buscar una versión nueva'} disabled={buscando} onPress={() => void buscar()} />
        <Boton texto="Guardar una copia" onPress={() => void guardarCopia()} />
      </ScrollView>
      <Avisos abajo={margen.bottom} />
    </View>
  );
}
