/** Lo que se pregunta: un número, un sí o un no. Y lo que se dice sin preguntar. */

import { useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icono } from '@/diseno/iconos';
import { useColores } from '@/diseno/tema';
import { Numero, Texto } from '@/diseno/texto';
import { kilos, leerNumero } from '@/motor/numeros';
import { Hoja } from '@/navegacion/Capas';
import { navegacion } from '@/navegacion/pila';
import { toque } from '@/sistema/vibrar';
import { Boton, Toque } from './controles';

// ─────────────────────── Un número ───────────────────────

interface PeticionDeNumero {
  titulo: string;
  unidad?: string;
  valor: number | undefined;
  /** Las repeticiones y los segundos no los llevan. */
  conDecimales?: boolean;
  maximo?: number;
  /** Vaciarlo es una respuesta: «no me lo he medido». */
  alGuardar: (valor: number | undefined) => void;
}

/**
 * Un teclado propio para los números. El del móvil tapa media pantalla, cada marca pone la coma
 * en un sitio y hay que cerrarlo aparte. Entre series, con las manos sudadas, mejor teclas gordas.
 */
function TecladoDeNumeros({ titulo, unidad, valor, conDecimales, maximo = 9999, alGuardar }: PeticionDeNumero) {
  const c = useColores();
  const [texto, setTexto] = useState(valor === undefined ? '' : kilos(valor).replace('.', ''));
  /* Lo que hay al abrir se sustituye al teclear, sin tener que borrarlo antes. */
  const [intacto, setIntacto] = useState(true);

  const teclear = (t: string) => {
    toque();
    const base = intacto ? '' : texto;
    let nuevo = base;
    if (t === 'borrar') nuevo = intacto ? '' : texto.slice(0, -1);
    else if (t === ',') nuevo = base.includes(',') ? base : `${base || '0'},`;
    else if (!/,\d\d/.test(base)) nuevo = base === '0' ? t : base + t;
    if ((leerNumero(nuevo) ?? 0) <= maximo) {
      setTexto(nuevo);
      setIntacto(false);
    }
  };
  const filas = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], [conDecimales ? ',' : '', '0', 'borrar']];
  return (
    <Hoja titulo={titulo}>
      <View style={estilos.visor} accessibilityLiveRegion="polite">
        <Numero alto={76} style={{ opacity: intacto ? 0.55 : 1 }}>{texto || '0'}</Numero>
        {unidad ? <Texto papel="dato" color="suave" style={{ paddingBottom: 6 }}>{unidad}</Texto> : null}
      </View>
      <View style={{ gap: 8 }}>
        {filas.map((fila, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
            {fila.map((t, j) =>
              t === '' ? <View key={j} style={{ flex: 1 }} /> : (
                <Toque key={j} dice={t === 'borrar' ? 'Borrar' : t === ',' ? 'Coma' : t} onPress={() => teclear(t)} style={[estilos.tecla, { backgroundColor: c.panelAlto }]}>
                  {t === 'borrar'
                    ? <Icono nombre="volver" color={c.texto} grosor={2.6} />
                    : <Numero alto={30} style={{ fontFamily: 'SairaCondensed_700Bold', lineHeight: 34 }}>{t}</Numero>}
                </Toque>
              ),
            )}
          </View>
        ))}
        <Boton
          texto="Listo"
          tono="principal"
          grande
          onPress={() => {
            alGuardar(leerNumero(texto));
            navegacion.cerrarHoja();
          }}
        />
      </View>
    </Hoja>
  );
}

export const pedirNumero = (peticion: PeticionDeNumero) =>
  navegacion.abrirHoja(`numero ${peticion.titulo}`, <TecladoDeNumeros {...peticion} />);

// ─────────────────────── Un sí o un no ───────────────────────

interface PeticionDeConfirmar {
  titulo: string;
  texto: string;
  /** Lo que se hace, con su verbo: «Borrar la rutina», nunca «Aceptar». */
  si: string;
  no?: string;
  /** No borra nada: el botón va en verde y no en rojo. */
  tranquilo?: boolean;
  alConfirmar: () => void;
}

/** Para lo que no se puede deshacer, o lo que conviene pensar dos veces. */
export const confirmar = ({ titulo, texto, si, no = 'Cancelar', tranquilo, alConfirmar }: PeticionDeConfirmar) =>
  navegacion.abrirHoja(
    `confirmar ${titulo}`,
    <Hoja
      titulo={titulo}
      pie={
        <>
          <Boton
            texto={si}
            tono={tranquilo ? 'principal' : 'peligro'}
            onPress={() => {
              navegacion.cerrarHoja();
              alConfirmar();
            }}
          />
          <Boton texto={no} onPress={() => navegacion.cerrarHoja()} />
        </>
      }
    >
      <Texto color="suave">{texto}</Texto>
    </Hoja>,
  );

// ─────────────────────── Un aviso que se va solo ───────────────────────

interface Aviso {
  texto: string;
  /** Para deshacer o para ir a ver lo que se acaba de hacer. */
  accion?: { nombre: string; alTocar: () => void };
}

let actual: Aviso | null = null;
let espera: ReturnType<typeof setTimeout> | undefined;
const oyentes = new Set<() => void>();
const poner = (aviso: Aviso | null) => {
  actual = aviso;
  for (const avisar of oyentes) avisar();
};

export function decir(texto: string, accion?: Aviso['accion']) {
  clearTimeout(espera);
  poner({ texto, accion });
  espera = setTimeout(() => poner(null), accion ? 6000 : 3500);
}

export function Avisos({ abajo }: { abajo: number }) {
  const c = useColores();
  const margen = useSafeAreaInsets();
  const aviso = useSyncExternalStore(
    (avisar) => {
      oyentes.add(avisar);
      return () => void oyentes.delete(avisar);
    },
    () => actual,
    () => actual,
  );
  if (!aviso) return null;
  return (
    <View pointerEvents="box-none" style={[estilos.capaDeAviso, { bottom: abajo + margen.bottom + 12 }]}>
      <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={[estilos.aviso, { backgroundColor: c.texto }]}>
        <Texto papel="notaFuerte" style={{ color: c.fondo, flex: 1, fontSize: 15, lineHeight: 20 }}>{aviso.texto}</Texto>
        {aviso.accion ? (
          <Toque
            hitSlop={12}
            onPress={() => {
              poner(null);
              aviso.accion?.alTocar();
            }}
          >
            <Texto papel="notaFuerte" style={{ color: c.oscuro ? '#456100' : '#A9DC12', fontSize: 15, lineHeight: 20 }}>
              {aviso.accion.nombre}
            </Texto>
          </Toque>
        ) : null}
      </View>
    </View>
  );
}

/** Un número con su nombre debajo. */
export function Dato({ numero, nombre, nota, bueno }: { numero: string; nombre: string; nota?: string; bueno?: boolean }) {
  return (
    <View style={{ gap: 1, flexShrink: 1 }}>
      <Texto papel="cifra" numberOfLines={1} adjustsFontSizeToFit>{numero}</Texto>
      <Texto papel="nota" style={{ fontSize: 15 }} numberOfLines={1}>{nombre}</Texto>
      {nota ? <Texto papel={bueno ? 'notaFuerte' : 'nota'} color={bueno ? 'acentoTexto' : 'suave'} numberOfLines={1}>{nota}</Texto> : null}
    </View>
  );
}

/** Tres datos en fila, separados por una línea. */
export function Datos({ datos }: { datos: { numero: string; nombre: string; nota?: string; bueno?: boolean }[] }) {
  const c = useColores();
  return (
    <View style={{ flexDirection: 'row' }}>
      {datos.map((d, i) => (
        <View
          key={d.nombre}
          style={[{ flex: 1 }, i > 0 && { paddingLeft: 16, marginLeft: 4, borderLeftWidth: 1, borderColor: c.linea }]}
        >
          <Dato {...d} />
        </View>
      ))}
    </View>
  );
}


const estilos = StyleSheet.create({
  visor: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 8, paddingBottom: 14 },
  tecla: { flex: 1, height: 58, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  capaDeAviso: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  aviso: { flexDirection: 'row', alignItems: 'center', gap: 16, maxWidth: 520, width: '100%', minHeight: 50, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 14 },
});
