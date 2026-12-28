/** El centro de la pantalla del entreno: el peso puesto en su sitio, y cómo cambiarlo. */

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ritmoDe, velocidadDe } from '@comun/motor/entreno';
import { Icono } from '@/diseno/iconos';
import { useColores } from '@/diseno/tema';
import { Numero, Texto, Unidad } from '@/diseno/texto';
import { desglose, discosDe, ladosDe } from '@/motor/aparato';
import { barraPara, enPlacas, SUPLEMENTOS, sumarPeso } from '@/motor/discos';
import { cifra, kilos } from '@/motor/numeros';
import { cambiarSerie, ponerPeso } from '@/motor/sesion';
import { Toque } from '@/piezas/controles';
import { AEscala, ALTO_DE_BARRA, Barra, JuegoDeDiscos, Kettlebell, Mancuerna, Pila, Vuelta } from '@/piezas/hierro';
import { pedirNumero } from '@/piezas/pedir';
import { toque } from '@/sistema/vibrar';
import { cambiarMaterial, type LineaActual } from './usarEntreno';

/** Un número con un menos y un más. */
export function MasMenos({
  valor,
  unidad,
  menos,
  mas,
  alCambiar,
  alTocarNumero,
  alto = 52,
  debajo,
}: {
  valor: string;
  unidad: string;
  menos: string;
  mas: string;
  alCambiar: (pasos: 1 | -1) => void;
  alTocarNumero: () => void;
  alto?: number;
  /** La unidad debajo del número y no al lado, para cuando el número es lo único que hay. */
  debajo?: boolean;
}) {
  const c = useColores();
  const boton = (pasos: 1 | -1, dice: string) => (
    <Toque
      dice={dice}
      onPress={() => {
        toque();
        alCambiar(pasos);
      }}
      style={[estilos.masMenos, { backgroundColor: c.panelAlto }]}
    >
      <Icono nombre={pasos > 0 ? 'mas' : 'menos'} color={c.texto} grosor={3} />
    </Toque>
  );
  return (
    <View style={estilos.fila}>
      {boton(-1, menos)}
      <Toque
        dice={`${valor} ${unidad}. Tocar para escribirlo`}
        onPress={alTocarNumero}
        style={debajo ? { alignItems: 'center', gap: 4, flexShrink: 1 } : estilos.numeroConUnidad}
      >
        <Numero alto={alto}>{valor}</Numero>
        <Texto color="suave" maxFontSizeMultiplier={1.1} style={{ fontSize: 17 }}>{unidad}</Texto>
      </Toque>
      {boton(1, mas)}
    </View>
  );
}

/** El peso en grande. Tocarlo abre el teclado, para quien ya sabe el número. */
function Peso({ kg, alto, nota, alTocar }: { kg: number; alto: number; nota?: string; alTocar: () => void }) {
  return (
    <Toque dice={`${kilos(kg)} kilos. Tocar para escribirlo`} onPress={alTocar} style={{ alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
        <Numero alto={alto}>{kilos(kg)}</Numero>
        <Unidad>kg</Unidad>
      </View>
      {nota ? <Texto papel="nota" color="suave" centrado style={{ fontSize: 15 }}>{nota}</Texto> : null}
    </Toque>
  );
}

/** Cuatro empujones para lo que no se carga con discos. */
function Pasos({ pasos, alSumar }: { pasos: number[]; alSumar: (cuanto: number) => void }) {
  const c = useColores();
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {pasos.map((p) => (
        <Toque
          key={p}
          dice={`${p > 0 ? 'Sumar' : 'Quitar'} ${kilos(Math.abs(p))}`}
          onPress={() => {
            toque();
            alSumar(p);
          }}
          style={[estilos.paso, { backgroundColor: c.panelAlto }]}
        >
          <Texto papel="dato" maxFontSizeMultiplier={1}>{p > 0 ? '+' : '−'}{kilos(Math.abs(p))}</Texto>
        </Toque>
      ))}
    </View>
  );
}

/**
 * Reparte la altura que hay para que las repeticiones no se queden fuera de la pantalla. Si falta,
 * cede primero el dibujo, que se entiende igual en pequeño, y después el número; si sobra, crece.
 */
function repartir(alto: number, entero: number): { escala: number; numero: number } {
  const sobra = alto - entero;
  if (sobra >= 0) return { escala: Math.min(1.3, 1 + (sobra * 0.5) / ALTO_DE_BARRA), numero: 92 };
  const escala = Math.max(0.6, 1 + sobra / ALTO_DE_BARRA);
  return { escala, numero: -sobra > (1 - escala) * ALTO_DE_BARRA + 1 ? 72 : 92 };
}

/** Lo que miden, sin encoger nada, la pantalla de los discos y la de las mancuernas. */
const ENTERO_CON_DISCOS = 404;
const ENTERO_CON_NUMERO = 412;

export function Aparatos({ actual, ancho, alto }: { actual: LineaActual; ancho: number; alto: number }) {
  const c = useColores();
  const { ejercicio, modo, indice, valores, aparato, material, cambiar } = actual;
  const kg = valores.peso ?? 0;
  const { reps = 0, segundos = 0 } = valores;

  const ponerKilos = (n: number | undefined) => cambiar((l) => ponerPeso(l, indice, n || undefined));
  const poner = (cambio: Parameters<typeof cambiarSerie>[2]) => cambiar((l) => cambiarSerie(l, indice, cambio));
  const escribirPeso = () =>
    pedirNumero({ titulo: modo === 'cuerpo' ? 'Lastre' : 'Peso', unidad: 'kg', valor: kg || undefined, conDecimales: true, maximo: 999, alGuardar: ponerKilos });

  const repeticiones = (grande?: number) => (
    <MasMenos
      valor={`${reps}`}
      unidad={reps === 1 ? 'repetición' : 'repeticiones'}
      menos="Una repetición menos"
      mas="Una repetición más"
      alto={grande}
      debajo={grande !== undefined}
      alCambiar={(p) => poner({ reps: Math.max(0, reps + p) })}
      alTocarNumero={() => pedirNumero({ titulo: 'Repeticiones', valor: reps, maximo: 500, alGuardar: (n) => poner({ reps: n ?? 0 }) })}
    />
  );
  const aguante = (grande?: number) => (
    <MasMenos
      valor={`${segundos}`}
      unidad="segundos"
      menos="Cinco segundos menos"
      mas="Cinco segundos más"
      alto={grande}
      debajo={grande !== undefined}
      alCambiar={(p) => poner({ segundos: Math.max(0, segundos + p * 5) })}
      alTocarNumero={() => pedirNumero({ titulo: 'Segundos', valor: segundos, maximo: 3600, alGuardar: (n) => poner({ segundos: n ?? 0 }) })}
    />
  );

  if (modo === 'cardio') return <Cardio actual={actual} poner={poner} alto={alto} />;

  if (modo === 'cuerpo' || modo === 'tiempo') {
    const conLastre = modo === 'cuerpo';
    return (
      <View style={{ flexGrow: 1, justifyContent: 'center', gap: 22, paddingHorizontal: 20, minHeight: Math.min(260, alto) }}>
        {conLastre ? repeticiones(132) : aguante(116)}
        {conLastre ? (
          <Toque onPress={escribirPeso} style={[estilos.lastre, { borderColor: c.lineaFuerte }]}>
            <Texto papel="notaFuerte" style={{ fontSize: 15 }}>{kg > 0 ? `Con ${kilos(kg)} kg de lastre` : 'Añadir lastre'}</Texto>
          </Toque>
        ) : null}
      </View>
    );
  }

  const abajo = ejercicio.medida === 'peso-tiempo' ? aguante() : repeticiones();

  if (aparato.carga === 'placas') {
    const { placas, suplementos } = enPlacas(kg, aparato.placa);
    const encima = suplementos.reduce((t, s) => t + s, 0);
    const altoDePila = Math.max(180, Math.min(390, alto - 76));
    const letras = kilos(kg).length;
    return (
      <View style={{ gap: 18 }}>
        <View style={{ flexDirection: 'row', gap: 20, paddingHorizontal: 20 }}>
          <Pila
            placas={placas}
            placa={aparato.placa}
            ancho={Math.min(210, Math.round(ancho * 0.5))}
            alto={altoDePila}
            alElegir={(n) => {
              toque();
              ponerKilos(n * aparato.placa + encima);
            }}
          />
          <View style={{ flex: 1, minWidth: 0, justifyContent: 'center', gap: 14 }}>
            <Toque dice={`${kilos(kg)} kilos. Tocar para escribirlo`} onPress={escribirPeso}>
              <Numero alto={letras > 3 ? 62 : letras > 2 ? 74 : 92} adjustsFontSizeToFit>{kilos(kg)}</Numero>
              <Unidad alto={28}>kg</Unidad>
            </Toque>
            <Texto papel="nota" color="suave" style={{ fontSize: 15 }}>{desglose(kg, aparato)}</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SUPLEMENTOS.filter((s) => s < aparato.placa).map((s) => {
                const puesto = suplementos.includes(s);
                return (
                  <Toque
                    key={s}
                    dice={`Suplemento de ${kilos(s)}`}
                    accessibilityState={{ selected: puesto }}
                    onPress={() => {
                      toque();
                      ponerKilos(sumarPeso(kg, puesto ? -s : s));
                    }}
                    style={[estilos.suplemento, { backgroundColor: puesto ? c.acento : undefined, borderColor: puesto ? c.acento : c.lineaFuerte }]}
                  >
                    <Texto papel="datoCorto" maxFontSizeMultiplier={1} color={puesto ? 'tintaAcento' : 'texto'}>+{kilos(s)}</Texto>
                  </Toque>
                );
              })}
            </View>
          </View>
        </View>
        <View style={{ paddingHorizontal: 20 }}>{abajo}</View>
      </View>
    );
  }

  if (aparato.carga === 'numero') {
    const Dibujo = ejercicio.equipo === 'mancuernas' ? Mancuerna : ejercicio.equipo === 'kettlebell' ? Kettlebell : null;
    const { escala, numero } = repartir(alto, ENTERO_CON_NUMERO);
    return (
      <View style={{ gap: 14, flexGrow: 1, justifyContent: 'center' }}>
        {Dibujo ? <AEscala escala={escala} ancho={ancho}>{(propio) => <Dibujo peso={kg} ancho={propio} />}</AEscala> : null}
        <Peso kg={kg} alto={Dibujo ? numero : 128} alTocar={escribirPeso} nota={ejercicio.equipo === 'mancuernas' ? 'Lo que pesa cada una' : undefined} />
        <View style={{ paddingHorizontal: 20, gap: 14 }}>
          <Pasos pasos={[-2.5, -1, 1, 2.5]} alSumar={(n) => ponerKilos(sumarPeso(kg, n))} />
          {abajo}
        </View>
      </View>
    );
  }

  const { discos } = discosDe(kg, aparato);
  const { escala, numero } = repartir(alto, ENTERO_CON_DISCOS);
  const lados = ladosDe(aparato);
  const sumar = (kgPorLado: number) => {
    toque();
    /* Si la barra se había adivinado por el peso —15 kilos no caben en una de 20—, al poner
       discos se queda la que era: cambiarla a mitad movería todos los discos de sitio. */
    const adivinada = material?.barra === undefined && aparato.barra !== barraPara(kg + kgPorLado * lados, undefined);
    if (adivinada && (ejercicio.equipo === 'barra' || ejercicio.equipo === 'multipower')) {
      cambiarMaterial(ejercicio.id, { barra: aparato.barra });
    }
    ponerKilos(sumarPeso(Math.max(kg, aparato.barra), kgPorLado * lados));
  };
  return (
    <View style={{ gap: 12 }}>
      <AEscala escala={escala} ancho={ancho}>
        {(propio) => (
          <Barra
            discos={discos}
            ancho={propio}
            conBarra={aparato.barra > 0}
            unLado={aparato.carga === 'un-lado'}
            alQuitar={() => sumar(-discos[discos.length - 1])}
          />
        )}
      </AEscala>
      <Peso kg={kg} alto={numero} alTocar={escribirPeso} nota={desglose(kg, aparato)} />
      <View style={{ paddingHorizontal: 20, gap: 16 }}>
        <JuegoDeDiscos lados={lados} ancho={ancho - 40} alPoner={sumar} />
        {abajo}
      </View>
    </View>
  );
}

function Cardio({
  actual,
  poner,
  alto,
}: {
  actual: LineaActual;
  poner: (cambio: Parameters<typeof cambiarSerie>[2]) => void;
  alto: number;
}) {
  const c = useColores();
  const { ejercicio, valores, linea, indice, ultima } = actual;
  const minutos = Math.round((valores.segundos ?? 0) / 60);
  const serie = { ...linea.series[indice], segundos: valores.segundos };
  const velocidad = velocidadDe(serie);
  const lado = Math.max(170, Math.min(230, alto - 230));
  const [antes] = ultima?.series ?? [];
  const ponerMinutos = (n: number) => poner({ segundos: Math.max(0, n) * 60 });

  const cuadro = (nombre: string, valor: number | undefined, unidad: string, deAntes: number | undefined, conDecimales: boolean, alGuardar: (n: number | undefined) => void) => (
    <Toque
      dice={`${nombre}: ${valor === undefined ? 'sin apuntar' : `${kilos(valor)} ${unidad}`}`}
      onPress={() => pedirNumero({ titulo: nombre, unidad, valor, conDecimales, alGuardar })}
      style={[estilos.cuadro, { backgroundColor: c.panel }]}
    >
      <Texto papel="notaFuerte" color="suave">{nombre}</Texto>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5 }}>
        <Texto papel="cifra" color={valor === undefined ? 'suave' : 'texto'} style={{ fontSize: 32, lineHeight: 36 }}>
          {valor === undefined ? '—' : conDecimales ? kilos(valor) : cifra(valor)}
        </Texto>
        <Texto papel="nota" color="suave">{unidad}</Texto>
      </View>
      <Texto papel="nota" color="suave" numberOfLines={1}>
        {deAntes === undefined ? ' ' : `La última vez ${conDecimales ? kilos(deAntes) : cifra(deAntes)}`}
      </Texto>
    </Toque>
  );

  return (
    <View style={{ gap: 18, paddingHorizontal: 20, flexGrow: 1, justifyContent: 'center' }}>
      <View style={{ alignItems: 'center' }}>
        <Vuelta minutos={minutos} lado={lado}>
          <Toque
            dice={`${minutos} minutos. Tocar para escribirlos`}
            onPress={() => pedirNumero({ titulo: 'Minutos', unidad: 'min', valor: minutos, maximo: 900, alGuardar: (n) => ponerMinutos(n ?? 0) })}
            style={{ alignItems: 'center' }}
          >
            <Numero alto={minutos > 99 ? 74 : 92}>{minutos}</Numero>
            <Texto color="suave" maxFontSizeMultiplier={1.1}>{minutos === 1 ? 'minuto' : 'minutos'}</Texto>
          </Toque>
        </Vuelta>
      </View>
      <Pasos pasos={[-5, -1, 1, 5]} alSumar={(n) => ponerMinutos(minutos + n)} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {ejercicio.medida === 'distancia-tiempo'
          ? cuadro('Distancia', serie.distancia, 'km', antes?.distancia, true, (n) => poner({ distancia: n || undefined }))
          : null}
        {cuadro('Calorías', serie.calorias, 'kcal', antes?.calorias, false, (n) => poner({ calorias: n || undefined }))}
      </View>
      {velocidad ? (
        <Texto papel="nota" color="suave" centrado style={{ fontSize: 15 }}>
          {cifra(velocidad, 1)} km/h de media, a {ritmoDe(serie)} el kilómetro
        </Texto>
      ) : null}
    </View>
  );
}

/** Lo que mide de alto un hueco de la pantalla, para repartir lo que haya. */
export function useAlto() {
  const [alto, setAlto] = useState(0);
  return [alto, (e: { nativeEvent: { layout: { height: number } } }) => setAlto(Math.round(e.nativeEvent.layout.height))] as const;
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  masMenos: { width: 64, height: 58, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  numeroConUnidad: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 8, flexShrink: 1 },
  paso: { flex: 1, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  suplemento: { width: 54, height: 54, borderRadius: 27, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  lastre: { alignSelf: 'center', minHeight: 44, borderRadius: 22, borderWidth: 2, paddingHorizontal: 20, justifyContent: 'center' },
  cuadro: { flex: 1, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, gap: 2 },
});
