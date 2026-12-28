package es.fitlog.guardarcomo

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.IOException
import java.io.Serializable
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

internal data class Documento(val nombre: String, val tipo: String) : Serializable

/** La pregunta que se le hace a Android —¿dónde lo guardo?— y su respuesta, o `null` si se cancela. */
internal class DondeGuardar : AppContextActivityResultContract<Documento, Uri?> {
  override fun createIntent(context: Context, input: Documento): Intent =
    Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
      addCategory(Intent.CATEGORY_OPENABLE)
      type = input.tipo
      putExtra(Intent.EXTRA_TITLE, input.nombre)
    }

  override fun parseResult(input: Documento, resultCode: Int, intent: Intent?): Uri? =
    if (resultCode == Activity.RESULT_OK) intent?.data else null
}

/**
 * El «guardar como» de Android: se elige el sitio —Descargas, Drive, una tarjeta— y se escribe ahí.
 *
 * Es propio porque ninguna pieza de Expo lo tiene. `expo-file-system` sabe abrir un archivo y
 * elegir una carpeta, pero no crear un documento nuevo, y desde Android 11 la de Descargas no se
 * deja elegir. Con `expo-intent-launcher` sí se abre la ventana, pero lo que devuelve es una
 * descripción de la respuesta y no la dirección: el archivo se creaba y se quedaba vacío.
 */
class GuardarComoModule : Module() {
  private lateinit var dondeGuardar: AppContextActivityResultLauncher<Documento, Uri?>

  private val archivos
    get() = (appContext.reactContext ?: throw Exceptions.ReactContextLost()).contentResolver

  override fun definition() = ModuleDefinition {
    Name("GuardarComo")

    RegisterActivityContracts {
      dondeGuardar = registerForActivityResult(DondeGuardar())
    }

    /** Devuelve si se ha guardado. Si no se puede escribir, falla: una copia a medias no es una copia. */
    AsyncFunction("guardar") Coroutine { nombre: String, tipo: String, texto: String ->
      val sitio = dondeGuardar.launch(Documento(nombre, tipo)) ?: return@Coroutine false
      withContext(Dispatchers.IO) { escribir(sitio, texto) }
      true
    }
  }

  private fun escribir(sitio: Uri, texto: String) {
    try {
      /* La «t» vacía antes lo que hubiera: si se elige guardar encima de una copia más larga, sin
         eso quedaría detrás el final de la vieja y no se podría leer ninguna de las dos. */
      val salida = archivos.openOutputStream(sitio, "wt") ?: throw IOException("Android no deja escribir ahí")
      salida.use { it.write(texto.toByteArray(Charsets.UTF_8)) }
    } catch (e: Exception) {
      /* Un archivo vacío con nombre de copia es peor que ninguno: parece que hay copia. */
      runCatching { DocumentsContract.deleteDocument(archivos, sitio) }
      throw e
    }
  }
}
