import React, { useEffect, useRef, useState } from "react";
import { getNativeArtwork } from "../services/audioPlayback";

// Default cover for songs without official artwork (file lives in /public).
const FALLBACK_COVER = "/Cover.webp";

const MAX_PARALLEL = 2;
const MAX_CACHE = 300;

const cache = new Map(); // uri -> dataUrl ("" = no embedded artwork)
const inflight = new Map(); // uri -> job
const queue = [];
let running = 0;

function pump() {
  while (running < MAX_PARALLEL && queue.length) {
    const job = queue.shift();
    job.started = true;
    running++;
    Promise.resolve()
      .then(() => getNativeArtwork(job.uri))
      .then((result) => result?.dataUrl || "")
      .catch(() => "")
      .then((url) => {
        cache.set(job.uri, url);
        if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value);
        inflight.delete(job.uri);
        job.resolve(url);
      })
      .then(() => {
        running--;
        pump();
      });
  }
}

function requestArtwork(uri, urgent) {
  if (cache.has(uri)) {
    return { promise: Promise.resolve(cache.get(uri)), cancel() {} };
  }

  let job = inflight.get(uri);
  if (!job) {
    job = { uri, waiters: 0, started: false };
    job.promise = new Promise((resolve) => {
      job.resolve = resolve;
    });
    inflight.set(uri, job);
    queue.push(job);
  }

  if (urgent && !job.started) {
    const i = queue.indexOf(job);
    if (i > 0) {
      queue.splice(i, 1);
      queue.unshift(job);
    }
  }

  job.waiters++;
  pump();

  let cancelled = false;
  return {
    promise: job.promise,
    cancel() {
      if (cancelled) return;
      cancelled = true;
      job.waiters--;
      if (job.waiters <= 0 && !job.started) {
        const i = queue.indexOf(job);
        if (i >= 0) queue.splice(i, 1);
        inflight.delete(job.uri);
      }
    },
  };
}

export default function SongArtwork({
  song,
  className = "",
  alt = "",
  eager = false,
  ...props
}) {
  const imgRef = useRef(null);
  const [visible, setVisible] = useState(eager);
  const [src, setSrc] = useState(
    () => cache.get(song?.uri) || song?.cover || FALLBACK_COVER
  );

  useEffect(() => {
    if (eager) {
      setVisible(true);
      return;
    }
    const el = imgRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { rootMargin: "200px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [eager]);

  useEffect(() => {
    const uri = song?.uri;
    // Official/embedded artwork if we have it, otherwise the default cover.
    setSrc(cache.get(uri) || song?.cover || FALLBACK_COVER);
    if (!uri || !visible) return;

    const request = requestArtwork(uri, eager);
    let cancelled = false;
    request.promise.then((url) => {
      if (!cancelled && url) setSrc(url);
    });

    return () => {
      cancelled = true;
      request.cancel();
    };
  }, [song?.uri, song?.cover, visible, eager]);

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt || song?.title || "Album artwork"}
      className={className}
      draggable={false}
      decoding="async"
      onError={() => {
        // Broken artwork -> default cover (no loop if the default itself fails).
        setSrc((current) => (current === FALLBACK_COVER ? current : FALLBACK_COVER));
      }}
      {...props}
    />
  );
}