
package SergioPlayer.app

import android.media.AudioAttributes
import android.media.MediaMetadataRetriever
import android.media.MediaPlayer
import android.net.Uri
import android.util.Base64
import android.util.Log
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "AudioPlayback")
class AudioPlaybackPlugin : Plugin() {
    private var player: MediaPlayer? = null
    private var currentUri: String? = null
    private var prepared = false
    private var pendingPlay = false

    @PluginMethod
    fun getArtwork(call: PluginCall) {
        val uri = call.getString("uri")

        if (uri.isNullOrBlank()) {
            call.resolve(JSObject().put("dataUrl", ""))
            return
        }

        try {
            val retriever = MediaMetadataRetriever()

            try {
                retriever.setDataSource(context, Uri.parse(uri))
                val bytes = retriever.embeddedPicture

                if (bytes == null || bytes.isEmpty()) {
                    call.resolve(JSObject().put("dataUrl", ""))
                    return
                }

                val encoded = Base64.encodeToString(bytes, Base64.NO_WRAP)

                val mime = when {
                    bytes.size > 3 &&
                        bytes[0] == 0x89.toByte() &&
                        bytes[1] == 0x50.toByte() -> "image/png"
                    else -> "image/jpeg"
                }

                call.resolve(
                    JSObject().put(
                        "dataUrl",
                        "data:$mime;base64,$encoded"
                    )
                )
            } finally {
                retriever.release()
            }
        } catch (e: Exception) {
            Log.w("AudioPlayback", "Could not read artwork", e)
            call.resolve(JSObject().put("dataUrl", ""))
        }
    }

    @PluginMethod
    fun play(call: PluginCall) {
        val uri = call.getString("uri")

        if (uri.isNullOrBlank()) {
            call.reject("A song URI is required")
            return
        }

        activity.runOnUiThread {
            try {
                if (currentUri == uri && player != null && prepared) {
                    if (player?.isPlaying == false) {
                        player?.start()
                    }
                    call.resolve(state())
                    return@runOnUiThread
                }

                releasePlayer()
                currentUri = uri
                pendingPlay = true
                prepared = false

                val mp = MediaPlayer()
                player = mp

                mp.setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build()
                )

                mp.setOnPreparedListener {
                    prepared = true
                    if (pendingPlay) it.start()
                }

                mp.setOnCompletionListener {
                    pendingPlay = false
                    notifyListeners("playbackEnded", JSObject())
                }

                mp.setOnErrorListener { _, what, extra ->
                    Log.e(
                        "AudioPlayback",
                        "MediaPlayer error: $what / $extra"
                    )
                    notifyListeners(
                        "playbackError",
                        JSObject().put(
                            "message",
                            "Unable to play audio ($what/$extra)"
                        )
                    )
                    true
                }

                mp.setDataSource(context, Uri.parse(uri))
                mp.prepareAsync()
                call.resolve(JSObject().put("accepted", true))
            } catch (e: Exception) {
                Log.e("AudioPlayback", "Playback failed", e)
                releasePlayer()
                call.reject("Could not play song: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun pause(call: PluginCall) {
        activity.runOnUiThread {
            try {
                pendingPlay = false
                if (prepared && player?.isPlaying == true) {
                    player?.pause()
                }
                call.resolve(state())
            } catch (e: Exception) {
                call.reject("Could not pause audio: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun seek(call: PluginCall) {
        activity.runOnUiThread {
            try {
                val position =
                    (call.getInt("positionMs") ?: 0).coerceAtLeast(0)

                if (prepared) {
                    player?.seekTo(position)
                }

                call.resolve(state())
            } catch (e: Exception) {
                call.reject("Could not seek audio: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun getState(call: PluginCall) {
        call.resolve(state())
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        activity.runOnUiThread {
            releasePlayer()
            call.resolve(state())
        }
    }

    private fun state(): JSObject {
        val mp = player

        val position = try {
            if (mp != null && prepared) mp.currentPosition else 0
        } catch (_: Exception) {
            0
        }

        val duration = try {
            if (mp != null && prepared) mp.duration else 0
        } catch (_: Exception) {
            0
        }

        val playing = try {
            mp != null && prepared && mp.isPlaying
        } catch (_: Exception) {
            false
        }

        return JSObject()
            .put("uri", currentUri ?: "")
            .put("positionMs", position)
            .put("durationMs", duration)
            .put("isPlaying", playing)
            .put("prepared", prepared)
    }

    private fun releasePlayer() {
        try {
            player?.setOnPreparedListener(null)
            player?.setOnCompletionListener(null)
            player?.setOnErrorListener(null)
            player?.release()
        } catch (_: Exception) {
        }

        player = null
        currentUri = null
        prepared = false
        pendingPlay = false
    }

    override fun handleOnDestroy() {
        releasePlayer()
        super.handleOnDestroy()
    }
}
