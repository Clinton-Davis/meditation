package expo.modules.stilloraalarm

import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import android.net.Uri
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.nio.ByteBuffer

/** Audio helpers for the recorder (PRD L2). Lives beside the alarm code to keep one native module folder. */
class StilloraAudioModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("StilloraAudio")

    /** Copies startMs..endMs of an M4A/MP4 recording into a new file, without re-encoding. Returns the kept length in ms. */
    AsyncFunction("trimAudio") { inputUri: String, outputUri: String, startMs: Double, endMs: Double ->
      AudioTrim.trim(pathOf(inputUri), pathOf(outputUri), (startMs * 1000).toLong(), (endMs * 1000).toLong())
    }
  }

  private fun pathOf(uri: String): String =
    if (uri.startsWith("file:")) Uri.parse(uri).path ?: uri else uri
}

object AudioTrim {
  fun trim(input: String, output: String, startUs: Long, endUs: Long): Double {
    val extractor = MediaExtractor()
    var muxer: MediaMuxer? = null
    var started = false
    try {
      extractor.setDataSource(input)
      val track = (0 until extractor.trackCount).firstOrNull {
        extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
      } ?: throw IllegalArgumentException("No audio track in $input")
      extractor.selectTrack(track)
      val format = extractor.getTrackFormat(track)
      val maxSize = if (format.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE)) {
        format.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE)
      } else {
        256 * 1024
      }

      File(output).delete()
      val m = MediaMuxer(output, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
      muxer = m
      val outTrack = m.addTrack(format)
      m.start()
      started = true

      extractor.seekTo(startUs, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)
      val buffer = ByteBuffer.allocate(maxSize)
      val info = MediaCodec.BufferInfo()
      var firstUs = -1L
      var lastUs = 0L
      while (true) {
        val size = extractor.readSampleData(buffer, 0)
        if (size < 0) break
        val t = extractor.sampleTime
        if (t > endUs) break
        if (t >= startUs) {
          if (firstUs < 0) firstUs = t
          val key = (extractor.sampleFlags and MediaExtractor.SAMPLE_FLAG_SYNC) != 0
          info.set(0, size, t - firstUs, if (key) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0)
          m.writeSampleData(outTrack, buffer, info)
          lastUs = t - firstUs
        }
        extractor.advance()
      }
      if (firstUs < 0) throw IllegalArgumentException("Nothing between ${startUs / 1000} and ${endUs / 1000} ms")
      m.stop()
      started = false
      return lastUs / 1000.0
    } finally {
      try {
        if (started) muxer?.stop()
      } catch (_: Exception) {
      }
      muxer?.release()
      extractor.release()
    }
  }
}
