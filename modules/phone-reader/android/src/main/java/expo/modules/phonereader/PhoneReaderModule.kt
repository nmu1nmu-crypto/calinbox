package expo.modules.phonereader

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.prompt.Generation
import com.google.mlkit.genai.prompt.GenerativeModel
import com.google.mlkit.genai.prompt.ImagePart
import com.google.mlkit.genai.prompt.TextPart
import com.google.mlkit.genai.prompt.generateContentRequest
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.io.File

private class CannotOpenException : CodedException("That file couldn't be opened")

/** Reads what a parent shares with Gemini Nano and ML Kit, which both run on the phone. Nothing shared is uploaded. */
class PhoneReaderModule : Module() {
  private val context: Context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private var model: GenerativeModel? = null
  private var downloading = false

  override fun definition() = ModuleDefinition {
    Name("PhoneReader")

    AsyncFunction("aiStatus") Coroutine { ->
      try {
        when (client().checkStatus()) {
          FeatureStatus.AVAILABLE -> "ready"
          FeatureStatus.DOWNLOADABLE -> { fetchModel(); "downloading" }
          FeatureStatus.DOWNLOADING -> "downloading"
          else -> "none"
        }
      } catch (e: Exception) { "none" }
    }

    AsyncFunction("ask") Coroutine { prompt: String, imageUri: String? ->
      withContext(Dispatchers.IO) {
        val picture = imageUri?.let { runCatching { open(it) }.getOrNull() }
        val request = if (picture != null) generateContentRequest(ImagePart(picture), TextPart(prompt)) { temperature = 0f } else generateContentRequest(TextPart(prompt)) { temperature = 0f }
        client().generateContent(request).candidates.firstOrNull()?.text ?: ""
      }
    }

    AsyncFunction("recognizeText") Coroutine { uri: String -> withContext(Dispatchers.IO) { read(open(uri)) } }

    AsyncFunction("pdfText") Coroutine { uri: String -> withContext(Dispatchers.IO) { pages(uri) } }

    OnDestroy { scope.cancel(); model?.close() }
  }

  private fun client() = model ?: Generation.getClient().also { model = it }

  private fun fetchModel() {
    if (downloading) return
    downloading = true
    scope.launch { try { client().download().collect { } } catch (e: Exception) { /* tried again next time */ } finally { downloading = false } }
  }

  private fun open(uri: String): Bitmap {
    val parsed = Uri.parse(if (uri.startsWith("/")) "file://$uri" else uri)
    val source = if (parsed.scheme == "file" || parsed.scheme == "content") parsed else throw CannotOpenException()
    val bounds = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
    context.contentResolver.openInputStream(source)?.use { android.graphics.BitmapFactory.decodeStream(it, null, bounds) }
    var sample = 1
    while (maxOf(bounds.outWidth, bounds.outHeight) / sample > 3000) sample *= 2
    val picture = context.contentResolver.openInputStream(source)?.use { android.graphics.BitmapFactory.decodeStream(it, null, android.graphics.BitmapFactory.Options().apply { inSampleSize = sample }) } ?: throw CannotOpenException()
    val turn = context.contentResolver.openInputStream(source)?.use { androidx.exifinterface.media.ExifInterface(it).rotationDegrees } ?: 0
    if (turn == 0) return picture
    return Bitmap.createBitmap(picture, 0, 0, picture.width, picture.height, android.graphics.Matrix().apply { postRotate(turn.toFloat()) }, true)
  }

  private suspend fun read(picture: Bitmap): String {
    val reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    try { return reader.process(InputImage.fromBitmap(picture, 0)).await().text } finally { reader.close() }
  }

  private suspend fun pages(uri: String): String {
    val parsed = Uri.parse(uri)
    val file = if (parsed.scheme == "file") ParcelFileDescriptor.open(File(parsed.path ?: throw CannotOpenException()), ParcelFileDescriptor.MODE_READ_ONLY) else context.contentResolver.openFileDescriptor(parsed, "r")
    val out = mutableListOf<String>()
    (file ?: throw CannotOpenException()).use { descriptor ->
      PdfRenderer(descriptor).use { pdf ->
        for (index in 0 until minOf(pdf.pageCount, 12)) {
          val bitmap = pdf.openPage(index).use { page ->
            val scale = minOf(3f, 2400f / maxOf(page.width, page.height))
            Bitmap.createBitmap((page.width * scale).toInt(), (page.height * scale).toInt(), Bitmap.Config.ARGB_8888).also { it.eraseColor(Color.WHITE); page.render(it, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY) }
          }
          out.add(read(bitmap)); bitmap.recycle()
        }
      }
    }
    return out.joinToString("\n\n")
  }
}
