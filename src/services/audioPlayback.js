
import { registerPlugin } from "@capacitor/core";

const AudioPlayback = registerPlugin("AudioPlayback");

export async function getNativeArtwork(uri) {
  if (!uri) return null;
  return AudioPlayback.getArtwork({ uri });
}

export async function playNative(uri) {
  if (!uri) {
    throw new Error("This song has no Android media URI.");
  }

  return AudioPlayback.play({ uri });
}

export async function pauseNative() {
  return AudioPlayback.pause();
}

export async function seekNative(positionMs) {
  return AudioPlayback.seek({
    positionMs: Math.max(0, Math.round(positionMs || 0)),
  });
}

export async function getNativePlaybackState() {
  return AudioPlayback.getState();
}

export async function stopNative() {
  return AudioPlayback.stop();
}

export function addNativePlaybackListener(eventName, callback) {
  return AudioPlayback.addListener(eventName, callback);
}

export default AudioPlayback;
