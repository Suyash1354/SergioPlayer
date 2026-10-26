import { registerPlugin } from "@capacitor/core";

const MusicLibrary = registerPlugin("MusicLibrary");

/**
 * Scan Android's MediaStore and return a plain array of song objects.
 * Folder.jsx expects an array, not { songs, folders }.
 */
export async function scanDeviceMusic() {
  try {
    const result = await MusicLibrary.scanAudio();
    const songs = Array.isArray(result?.songs) ? result.songs : [];

    console.log("[MusicLibrary] Native response:", result);
    console.log(`[MusicLibrary] Songs received by JavaScript: ${songs.length}`);

    return songs;
  } catch (error) {
    console.error("[MusicLibrary] Scan failed:", error);
    throw error;
  }
}
