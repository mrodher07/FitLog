#!/usr/bin/env bash
# Compila un instalador y lo deja firmado con la clave de siempre.
#
#   publicar/compilar.sh movil    10042 salida   ← el del teléfono
#   publicar/compilar.sh emulador 10042 salida   ← el de la prueba
#
# Son el mismo programa. Cambian el procesador para el que se compila —el emulador de GitHub es un
# PC— y de dónde se bajan las versiones nuevas: el de la prueba, de un servidor de mentira.
set -euo pipefail
cd "$(dirname "$0")/.."
para=$1 numero=$2 salida=$3
mkdir -p "$salida"

if [ "$para" = emulador ]; then
  procesador=x86_64
  # 10.0.2.2 es como llama el emulador al ordenador en el que corre.
  node publicar/preparar.mjs --numero "$numero" --servidor http://10.0.2.2:8099/manifiesto | tee "$salida/preparar.txt"
else
  procesador=arm64-v8a
  node publicar/preparar.mjs --numero "$numero" | tee "$salida/preparar.txt"
fi
base=$(sed -n 's/^Base de Android: //p' "$salida/preparar.txt"); rm "$salida/preparar.txt"

npx expo prebuild --platform android --no-install
if [ "$para" = emulador ]; then
  # Android no deja hablar sin cifrar, y el servidor de la prueba no tiene certificado.
  sed -i 's/<application /<application android:usesCleartextTraffic="true" /' android/app/src/main/AndroidManifest.xml
fi

# Con las bibliotecas comprimidas dentro (`useLegacyPackaging`) ocupa lo mismo una vez instalado y
# la descarga es bastante más corta, que es lo que se atasca con mala cobertura.
compilar() {
  (cd android && ./gradlew :app:assembleRelease --no-daemon --console=plain \
    -PreactNativeArchitectures="$procesador" -Pexpo.useLegacyPackaging=true)
}
# Gradle baja piezas de varios sitios, y de vez en cuando uno no contesta durante unos segundos. Se
# vuelve a intentar: lo que ya estuviera hecho no se repite, y un fallo de verdad sale otra vez igual.
for espera in 20 60 no; do
  compilar && break
  [ "$espera" = no ] && exit 1
  echo "::warning::No ha salido. Lo intento otra vez dentro de $espera segundos."
  sleep "$espera"
done

# La clave es la misma que la de la aplicación de Flutter. Es lo que hace que Android la acepte
# encima de la otra y conserve los datos.
clave=../movil/android/app/fitlog.jks
herramientas=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
apk="$salida/fitlog-$para.apk"
"$herramientas/apksigner" sign --ks "$clave" --ks-key-alias fitlog --ks-pass pass:fitlog --key-pass pass:fitlog \
  --out "$apk" android/app/build/outputs/apk/release/app-release.apk
rm -f "$apk.idsig"

# Tres cosas que, si salen mal, no se notan hasta que ya es tarde.
"$herramientas/apksigner" verify --print-certs "$apk" | grep 'SHA-256' | head -1
"$herramientas/aapt2" dump badging "$apk" | grep -E '^(package|minSdkVersion|native-code)'
dentro=$(unzip -p "$apk" assets/fingerprint)
if [ "$dentro" != "$base" ]; then
  echo "::error::El instalador lleva dentro la base $dentro y las actualizaciones irían para $base: no le llegaría ninguna."
  exit 1
fi
echo "{\"numero\": $numero, \"base\": \"$base\"}" | tee "$salida/version.json"
ls -l "$apk"

if [ "$para" = emulador ]; then
  # Cuatro versiones para después: la misma que lleva el instalador, que es la primera con la que se
  # encuentra quien acaba de instalarlo; una con un cambio a la vista, para comprobar que llega sola; una
  # que se abre y falla, para comprobar que se arregla desde dentro, y otra que ni arranca, para
  # comprobar que ni aun así deja a nadie sin aplicación.
  npx expo export --platform android --output-dir "$salida/misma"
  sed -i "s/'Esta semana'/'Semana nueva'/" src/pantallas/semana/Semana.tsx
  git diff --quiet -- src/pantallas/semana/Semana.tsx && { echo '::error::No he podido cambiar el título para la prueba.'; exit 1; }
  npx expo export --platform android --output-dir "$salida/siguiente"
  sed -i "s/^  useAvisoDeDescanso();$/&\n  useEffect(() => { setTimeout(() => { throw new Error('falla a propósito'); }, 500); }, []);/" App.tsx
  git diff --quiet -- App.tsx && { echo '::error::No he podido estropear la pantalla para la prueba.'; exit 1; }
  npx expo export --platform android --output-dir "$salida/falla"
  sed -i '/falla a propósito/d' App.tsx
  echo "throw new Error('rota a propósito');" >> index.ts
  npx expo export --platform android --output-dir "$salida/rota"
fi
