# FitLog para el móvil, con Expo

La aplicación de Android hecha con React Native y Expo. Sustituye a la de Flutter (`../movil`) por
un motivo: **las versiones nuevas llegan solas**. Aquélla obligaba a bajar e instalar un APK por
cada cambio; ésta baja los cambios al abrirse y se los pone cuando no molesta.

De la web comparte sin copiar nada el motor de cálculo, los 297 ejercicios y su técnica
(`../src/motor` y `../src/datos`, importados como `@comun/…`).

## Cómo llegan las versiones nuevas

Lo hace todo GitHub, en `.github/workflows/expo.yml`, cada vez que se sube un cambio:

| Qué ha cambiado | Qué llega al móvil |
|---|---|
| Pantallas, textos, cálculos, ejercicios | Una actualización. Se baja sola al abrir la aplicación |
| La parte de Android: un permiso, un módulo, el icono, la versión de Expo | Un instalador nuevo en el Release [`expo`](https://github.com/mrodher07/FitLog/releases/tag/expo). La aplicación avisa y da el enlace |

Cuál de las dos toca lo decide la **base**, una huella de todo lo que forma la parte de Android
(`fingerprint.config.js`). Si coincide con la del instalador publicado, basta con la actualización.

Una actualización **no se pone en mitad de un entreno**. Entra al abrir la aplicación la siguiente
vez, al volver a ella tras media hora fuera, o al tocar «Ponerla» en el aviso.

### Lo que hace falta una sola vez

Las actualizaciones se reparten desde una cuenta de Expo, que es gratis:

1. Crear la cuenta en <https://expo.dev/signup>.
2. En <https://expo.dev/settings/access-tokens>, **Create token**, y copiarlo. **Limit access** se
   deja sin activar: hace falta poder crear el proyecto y publicar en él.
3. En este repositorio: Settings → Secrets and variables → Actions → **New repository secret**, con
   el nombre `EXPO_TOKEN` y lo copiado como valor. Desde un móvil, en el navegador y en una pestaña
   de incógnito: la aplicación de GitHub no tiene esos ajustes, y se queda con los enlaces.
4. Actions → **Aplicación de Expo** → la última ejecución → **Re-run all jobs**.

De ahí sale el primer instalador que se actualiza solo. El proyecto de Expo lo crea GitHub la
primera vez, en la cuenta dueña del token; no hay nada más que rellenar. Sin el secreto todo lo
demás funciona igual, pero cada cambio hay que instalarlo a mano.

## Instalarla encima de la de Flutter

Es la misma aplicación para Android —mismo nombre interno, misma firma—, así que se instala encima
y al abrirse se trae los entrenos, las rutinas, las medidas y los ajustes. Los copia: los archivos
de antes se quedan donde estaban.

**Es un camino de ida.** Android no deja poner encima un número de versión menor, así que para
volver a la de Flutter hay que desinstalar, y eso sí borra los datos. Por eso conviene guardar antes
una copia desde Ajustes. Las copias de una valen para la otra.

En Android 10 hay que reiniciar el móvil una vez después de instalarla. La de Flutter no usaba
internet y ésta sí, para las actualizaciones, y ese Android no se entera del permiso nuevo hasta que
arranca otra vez. Para entrenar no hace falta.

## Desarrollo

```sh
npm ci && npm ci --prefix expo     # desde la raíz: usa cosas de las dos carpetas
cd expo
npm run comprobar                  # tipos
npm test                           # cálculo, almacén, textos y colores
npm run web                        # las pantallas, en el navegador
```

```
src/
  motor/       Cálculo propio de esta aplicación: discos, aparatos, la semana, los textos.
  almacen/     Los archivos JSON, la mudanza desde Flutter y las copias.
  estado/      Lo que hay abierto y lo que se puede hacer con ello.
  sistema/     Android: archivos, avisos, vibración, actualizaciones. Cada uno con su gemelo
               `.web.ts`, para poder mirar las pantallas en un navegador.
  diseno/      Colores, letras, iconos.
  piezas/      Botones, hierro, gráficos, hojas.
  navegacion/  Páginas y hojas, una encima de otra.
  pantallas/   Lo que se ve.
modules/       Lo que hay que pedirle a Android en su idioma: guardar un archivo donde diga quien
               la usa.
publicar/      Lo que ejecuta GitHub para compilar y publicar.
pruebas/       El recorrido por un Android de verdad.
```

### Lo que se prueba en un Android

Antes de publicar nada, GitHub arranca dos Android virtuales —uno reciente, el 16, y uno de hace
años, el 10—, instala **la aplicación de Flutter publicada**, le pone diez semanas de datos,
instala ésta encima y la recorre como una persona: busca lo que pone en la pantalla y lo toca
(`pruebas/emulador.mjs`). Comprueba que no se pierde ningún entreno, que un descanso sigue contando
aunque Android cierre la aplicación y que el aviso suena igual, que «atrás» cierra lo de delante,
que una copia sale y vuelve con sus tildes, que se lee con letra grande y en una pantalla pequeña,
que una versión nueva llega sola, que una que falla se arregla desde dentro y que una que ni arranca
no deja a nadie sin aplicación. Si algo de eso falla, no se publica. Las capturas quedan en la
ejecución, en **Artifacts**.

Y una vez mandada la versión, le pregunta a Expo lo mismo que preguntaría un móvil y comprueba que
es ésa la que reparte y que llega entera (`publicar/comprobar-envio.mjs`).

### Si una versión nueva sale mal

- **Falla antes de que se vea nada**: Expo vuelve solo a la anterior. Pero en cuanto ve algo pintado
  da la versión por buena, así que `src/sistema/caidas.ts` se encarga de que no se pinte nada a medias.
- **Falla ya abierta**: en vez de cerrarse sale una página (`src/pantallas/Red.tsx`) desde la que se
  abre otra vez, se busca la versión que lo arregla o se guarda una copia.

En los dos casos se arregla publicando otra. Los entrenos no se tocan: están en archivos aparte.

### Decisiones que conviene conocer antes de tocar nada

- **El dibujo es el dato.** Las barras se cargan con sus discos, las poleas con su pila y las
  mancuernas con su número, y lo que se ve es lo que hay que poner en el gimnasio. Los colores son
  los de los discos de competición, no un adorno: el rojo es el de 25.
- **Lima es lo que se puede hacer o lo que ya está hecho.** Nada más. Si todo fuera lima, no diría
  nada.
- **La carpeta `android/` no se guarda.** Se genera al compilar. Si se guardara, la huella de la
  base dependería de ella y cualquier roce obligaría a reinstalar.
- **Añadir un módulo nativo obliga a instalar otra vez.** No es malo, pero hay que saberlo: es la
  diferencia entre que un cambio llegue solo y que no.
- **Los datos se escriben en un archivo nuevo y luego se cambia el nombre**, para que un apagón a
  mitad no deje el historial cortado (`almacen/disco.ts`).
- **El aviso del descanso es una alarma de Android**, no un temporizador de la aplicación: suena
  aunque el sistema la haya cerrado. Era el límite que tenía la de Flutter.
- **Una fuente por grosor.** Android no sabe engordar una letra cargada: `fontWeight` no se usa, se
  elige otra familia (`diseno/letras.ts`).
