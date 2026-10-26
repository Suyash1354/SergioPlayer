
package SergioPlayer.app

import android.Manifest
import android.content.ContentUris
import android.database.Cursor
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.util.Log
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

@CapacitorPlugin(
    name = "MusicLibrary",
    permissions = [
        Permission(
            alias = "audio",
            strings = [Manifest.permission.READ_MEDIA_AUDIO]
        ),
        Permission(
            alias = "legacyAudio",
            strings = [Manifest.permission.READ_EXTERNAL_STORAGE]
        )
    ]
)
class MusicLibraryPlugin : Plugin() {

    @PluginMethod
    fun scanAudio(call: PluginCall) {
        val permissionAlias = if (Build.VERSION.SDK_INT >= 33) {
            "audio"
        } else {
            "legacyAudio"
        }

        try {
            if (getPermissionState(permissionAlias).toString() != "granted") {
                requestPermissionForAlias(
                    permissionAlias,
                    call,
                    "permissionCallback"
                )
                return
            }

            scanAudioFiles(call)
        } catch (e: Exception) {
            Log.e("MusicLibrary", "Permission check failed", e)
            call.reject("Could not check music permission: ${e.message}", e)
        }
    }

    @PermissionCallback
    private fun permissionCallback(call: PluginCall) {
        val permissionAlias = if (Build.VERSION.SDK_INT >= 33) {
            "audio"
        } else {
            "legacyAudio"
        }

        if (getPermissionState(permissionAlias).toString() == "granted") {
            scanAudioFiles(call)
        } else {
            Log.w("MusicLibrary", "Audio permission denied")
            call.reject("Music permission was denied.")
        }
    }

    private fun scanAudioFiles(call: PluginCall) {
        try {
            Log.d("MusicLibrary", "Starting MediaStore audio scan")

            val songs = queryAudio()

            Log.d(
                "MusicLibrary",
                "Returning ${songs.length()} audio files to JavaScript"
            )

            val result = JSObject()
            result.put("songs", songs)
            result.put("count", songs.length())

            call.resolve(result)
        } catch (e: Exception) {
            Log.e("MusicLibrary", "Audio scan failed", e)
            call.reject("Failed to scan music: ${e.message}", e)
        }
    }

    private fun queryAudio(): JSArray {
        val songs = JSArray()
        val resolver = context.contentResolver

        val collection: Uri =
            MediaStore.Audio.Media.EXTERNAL_CONTENT_URI

        val projection = arrayOf(
            MediaStore.Audio.Media._ID,
            MediaStore.Audio.Media.TITLE,
            MediaStore.Audio.Media.ARTIST,
            MediaStore.Audio.Media.ALBUM,
            MediaStore.Audio.Media.DURATION,
            MediaStore.Audio.Media.DISPLAY_NAME,
            MediaStore.Audio.Media.MIME_TYPE,
            MediaStore.Audio.Media.RELATIVE_PATH
        )

        val sortOrder = "${MediaStore.Audio.Media.TITLE} ASC"

        resolver.query(
            collection,
            projection,
            null,
            null,
            sortOrder
        )?.use { cursor ->

            Log.d(
                "MusicLibrary",
                "MediaStore returned ${cursor.count} rows"
            )

            val idColumn = cursor.getColumnIndex(
                MediaStore.Audio.Media._ID
            )
            val titleColumn = cursor.getColumnIndex(
                MediaStore.Audio.Media.TITLE
            )
            val artistColumn = cursor.getColumnIndex(
                MediaStore.Audio.Media.ARTIST
            )
            val albumColumn = cursor.getColumnIndex(
                MediaStore.Audio.Media.ALBUM
            )
            val durationColumn = cursor.getColumnIndex(
                MediaStore.Audio.Media.DURATION
            )
            val displayNameColumn = cursor.getColumnIndex(
                MediaStore.Audio.Media.DISPLAY_NAME
            )
            val mimeTypeColumn = cursor.getColumnIndex(
                MediaStore.Audio.Media.MIME_TYPE
            )
            val relativePathColumn = cursor.getColumnIndex(
                MediaStore.Audio.Media.RELATIVE_PATH
            )

            while (cursor.moveToNext()) {
                val id = cursor.longOrZero(idColumn)
                val displayName =
                    cursor.stringOrEmpty(displayNameColumn)
                val mimeType =
                    cursor.stringOrEmpty(mimeTypeColumn)

                // MediaStore.Audio already limits this query to audio records.
                // Do not discard records just because MIME type is blank.
                val title = cursor.stringOrEmpty(titleColumn)
                    .ifBlank {
                        displayName.substringBeforeLast(".")
                    }
                    .ifBlank { "Unknown title" }

                val artist = cursor.stringOrEmpty(artistColumn)
                    .takeUnless { it == "<unknown>" || it.isBlank() }
                    ?: "Unknown Artist"

                val album = cursor.stringOrEmpty(albumColumn)
                    .takeUnless { it == "<unknown>" || it.isBlank() }
                    ?: "Unknown Album"

                val duration = cursor.longOrZero(durationColumn)

                // RELATIVE_PATH includes the containing directory, e.g.
                // Music/Artist/Album/. Keep the whole path for grouping.
                val folderPath = cursor
                    .stringOrEmpty(relativePathColumn)
                    .trim('/')
                    .ifBlank { "Other" }

                val folderName = folderPath
                    .substringAfterLast("/")
                    .ifBlank { "Other" }

                val contentUri = ContentUris.withAppendedId(
                    collection,
                    id
                )

                val song = JSObject().apply {
                    put("id", id.toString())
                    put("title", title)
                    put("artist", artist)
                    put("album", album)
                    put("durationMs", duration)
                    put("displayName", displayName)
                    put("mimeType", mimeType)
                    put("folderPath", folderPath)
                    put("folderName", folderName)
                    put("uri", contentUri.toString())
                }

                songs.put(song)
            }
        } ?: run {
            Log.w("MusicLibrary", "MediaStore query returned a null cursor")
        }

        Log.d(
            "MusicLibrary",
            "Accepted ${songs.length()} audio records"
        )

        return songs
    }

    private fun Cursor.stringOrEmpty(columnIndex: Int): String {
        if (columnIndex < 0 || isNull(columnIndex)) {
            return ""
        }

        return getString(columnIndex) ?: ""
    }

    private fun Cursor.longOrZero(columnIndex: Int): Long {
        if (columnIndex < 0 || isNull(columnIndex)) {
            return 0L
        }

        return getLong(columnIndex)
    }
}
