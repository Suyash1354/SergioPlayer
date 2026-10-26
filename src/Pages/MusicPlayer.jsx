import React, { useCallback, useEffect, useRef, useState } from "react";
import SongArtwork from "../components/SongArtwork";
import { useBackHandler } from "../services/backNavigation";
// ---------------------------------------------------------
// Sample data (swap with your real songs / pass via props)
// ---------------------------------------------------------
const defaultSongs = [
  { id: 1, title: "flower petals", artist: "Blatant Vision Studio", duration: "3:26", cover: "https://picsum.photos/seed/song1/600/600" },
  { id: 2, title: "After Dark", artist: "Mr.Kitty", duration: "4:17", cover: "https://picsum.photos/seed/song2/600/600" },
  { id: 3, title: "Die For You", artist: "The Weeknd", duration: "4:20", cover: "https://picsum.photos/seed/song3/600/600" },
  { id: 4, title: "Sweater Weather", artist: "The Neighbourhood", duration: "4:00", cover: "https://picsum.photos/seed/song4/600/600" },
  { id: 5, title: "Night Changes", artist: "One Direction", duration: "3:46", cover: "https://picsum.photos/seed/song5/600/600" },
  { id: 6, title: "505", artist: "Arctic Monkeys", duration: "4:13", cover: "https://picsum.photos/seed/song6/600/600" },
  { id: 7, title: "I Wanna Be Yours", artist: "Arctic Monkeys", duration: "3:04", cover: "https://picsum.photos/seed/song7/600/600" },
];

const toSeconds = (time) => {
  const [min, sec] = time.split(":").map(Number);
  return min * 60 + sec;
};

const formatTime = (secs) => {
  const s = Math.max(0, Math.floor(secs));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

// ---------------------------------------------------------
// Dial geometry (smaller circle = rounder arc, like reference)
// ---------------------------------------------------------
const TICKS = 240; // tick spacing similar to reference
const DIAL = 640; // svg size
const C = DIAL / 2; // center
const R = 300; // outer radius of the ticks

const tickLines = Array.from({ length: TICKS }, (_, i) => {
  const a = (i / TICKS) * Math.PI * 2;
  const long = i % 10 === 0;
  const r2 = R - (long ? 20 : 12);
  return {
    long,
    x1: C + Math.sin(a) * R,
    y1: C - Math.cos(a) * R,
    x2: C + Math.sin(a) * r2,
    y2: C - Math.cos(a) * r2,
  };
});

const normAngle = (d) => ((d + 540) % 360) - 180;
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

// One whole song = this many degrees of dial rotation.
// Smaller number = faster scrubbing (the dial moves 1:1 with your finger).
const SONG_SWEEP = 120;

// ---------------------------------------------------------
// Icons
// ---------------------------------------------------------
function Icon({ name, size = 24, className = "" }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    className,
    "aria-hidden": true,
  };

  const paths = {
    close: <path d="m6 6 12 12M18 6 6 18" />,
    queue: (
      <>
        <path d="M4 7h11M4 12h11M4 17h6" />
        <path d="m17 14 4 2.5-4 2.5Z" fill="currentColor" stroke="none" />
      </>
    ),
    more: (
      <>
        <circle cx="5" cy="12" r="1.3" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
        <circle cx="19" cy="12" r="1.3" fill="currentColor" stroke="none" />
      </>
    ),
    check: <path d="m5 12.5 4.5 4.5L19 7" />,
    heart: (
      <path d="M20.8 8.7c0 4.1-8.8 10-8.8 10S3.2 12.8 3.2 8.7A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.8 2.3Z" />
    ),
    shuffle: (
      <>
        <path d="M3 7h3c5 0 7 10 12 10h2" />
        <path d="M3 17h3c1.6 0 2.8-.8 3.8-2M13.5 9.2C14.7 8 16.2 7 18 7h2" />
        <path d="m17 4 3 3-3 3M17 14l3 3-3 3" />
      </>
    ),
    repeat: (
      <>
        <path d="M4 11V9a3 3 0 0 1 3-3h13" />
        <path d="m17 3 3 3-3 3" />
        <path d="M20 13v2a3 3 0 0 1-3 3H4" />
        <path d="m7 21-3-3 3-3" />
      </>
    ),
    prevDouble: (
      <>
        <path d="m11 17-5-5 5-5" />
        <path d="m18 17-5-5 5-5" />
      </>
    ),
    nextDouble: (
      <>
        <path d="m6 17 5-5-5-5" />
        <path d="m13 17 5-5-5-5" />
      </>
    ),
    play: <path d="M8 5.5v13L19 12Z" fill="currentColor" stroke="none" />,
    pause: <path d="M9 6v12M15 6v12" strokeWidth="3.2" />,
  };

  return <svg {...common}>{paths[name]}</svg>;
}

// ---------------------------------------------------------
// Background Style using your Bg.webp (unchanged)
// ---------------------------------------------------------
const appBackgroundStyle = {
  backgroundImage: "url('/Bg.webp')",
  backgroundSize: "cover",
  backgroundPosition: "center",
  backgroundAttachment: "scroll",
  backgroundColor: "#000",
};

// ---------------------------------------------------------
// Music Player
// ---------------------------------------------------------
const MusicPlayer = ({
  songs = defaultSongs,
  initialIndex = 0,
  currentSongId,
  playlistName = "Home",
  showQueue = false,
  autoPlay = true,
  onBack = () => {},
  onSongChange,
  onPlayingChange,
  isShuffled = false,
  onShuffleChange,
  repeatMode = "off",
  onRepeatModeChange,
  nativePlayback = {
    positionMs: 0,
    durationMs: 0,
    isPlaying: false,
    prepared: false,
  },
  onSeek,
  likedIds,
  onToggleLike,
}) => {
  const [index, setIndex] = useState(initialIndex);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [seekPreview, setSeekPreview] = useState(null);
  const elapsed =
    seekPreview !== null
      ? seekPreview
      : Number(nativePlayback.positionMs || 0) / 1000;
  const [liked, setLiked] = useState({});
  const [seeking, setSeeking] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);

  const dialRef = useRef(null);
  const dragRef = useRef({ active: false, lastAngle: 0, acc: 0, startElapsed: 0, preview: null });
  const seekTargetRef = useRef(null);
  const seekTimerRef = useRef(null);

  useBackHandler(() => {
    if (queueOpen) setQueueOpen(false);
    else onBack();
    return true;
  });

  // Keep the player screen aligned when Home changes tracks automatically.
  useEffect(() => {
    if (currentSongId == null) return;
    const nextIndex = songs.findIndex((item) => item.id === currentSongId);
    if (nextIndex >= 0 && nextIndex !== index) {
      setIndex(nextIndex);
      setSeekPreview(0);
    }
  }, [currentSongId, songs, index]);

  useEffect(() => {
    onPlayingChange?.(isPlaying);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying]);

  // Follow Home when it stops/starts playback by itself (e.g. last song ended with
  // Repeat Off), so the play/pause button never shows the wrong icon.
  useEffect(() => {
    setIsPlaying(autoPlay);
  }, [autoPlay]);

  const song = songs[index];
  const total = song
    ? Number(nativePlayback.durationMs || song.durationMs || 0) / 1000 ||
      toSeconds(song.duration || "0:00")
    : 0;
  const progress = total ? Math.min(elapsed / total, 1) : 0;

  // ---- smooth dial engine ----
  // Native position arrives a few times a second; between updates we run our own
  // clock and move the dial every animation frame (directly on the DOM node, so
  // React never re-renders for it).
  const dialGroupRef = useRef(null);
  const clockRef = useRef({ pos: 0, t: 0 }); // last known position + when we got it
  const shownRef = useRef(0); // seconds currently drawn by the dial
  const liveRef = useRef({ total: 0, seeking: false, preview: null, playing: false });
  liveRef.current = {
    total,
    seeking,
    preview: seekPreview,
    playing: Boolean(nativePlayback.isPlaying || (isPlaying && nativePlayback.prepared)),
  };

  // Re-anchor the clock whenever native reports a new position (unless a seek is pending).
  useEffect(() => {
    if (seekTargetRef.current !== null) return;
    clockRef.current = {
      pos: Number(nativePlayback.positionMs || 0) / 1000,
      t: performance.now(),
    };
  }, [nativePlayback.positionMs, nativePlayback.isPlaying, seekPreview]);

  useEffect(() => {
    let raf;
    const frame = (now) => {
      const { total: len, seeking: dragging, preview, playing } = liveRef.current;
      if (len > 0) {
        let target;
        if (dragging && preview !== null) {
          target = preview;
        } else {
          const c = clockRef.current;
          target = c.pos + (playing ? (now - c.t) / 1000 : 0);
        }
        target = clamp(target, 0, len);

        const diff = target - shownRef.current;
        if (!dragging && Math.abs(diff) > len * 0.06) {
          shownRef.current = target; // song change / big jump: snap, never spin back
        } else {
          shownRef.current += diff * (dragging ? 0.45 : 0.25);
          if (Math.abs(target - shownRef.current) < 0.001) shownRef.current = target;
        }

        const el = dialGroupRef.current;
        if (el) {
          el.style.transform = `rotate(${-(shownRef.current / len) * SONG_SWEEP}deg)`;
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  // ---- track navigation ----
  const goTo = useCallback(
    (i) => {
      if (!songs.length) return;
      const safeIndex = ((i % songs.length) + songs.length) % songs.length;
      const nextSong = songs[safeIndex];
      if (!nextSong) return;

      onSongChange?.(nextSong);
      setIndex(safeIndex);
      setSeekPreview(0);
      setIsPlaying(true);
    },
    [songs, onSongChange],
  );

  const next = useCallback(() => {
    if (!songs.length) return;
    if (isShuffled && songs.length > 1) {
      const choices = songs.map((_, i) => i).filter((i) => i !== index);
      const r = choices[Math.floor(Math.random() * choices.length)];
      goTo(r);
    } else {
      goTo((index + 1) % songs.length);
    }
  }, [index, isShuffled, songs.length, goTo]);

  const prev = useCallback(() => {
    if (!songs.length) return;
    goTo((index - 1 + songs.length) % songs.length);
  }, [index, songs.length, goTo]);

  // Progress comes from native Android MediaPlayer; never simulate playback time.
  useEffect(() => {
    if (seeking || seekPreview === null) return;
    if (seekTargetRef.current === null) {
      setSeekPreview(null);
      return;
    }
    const posSec = Number(nativePlayback.positionMs || 0) / 1000;
    if (Math.abs(posSec - seekTargetRef.current) < 1.2) {
      seekTargetRef.current = null;
      setSeekPreview(null);
    }
  }, [nativePlayback.positionMs, seeking, seekPreview]);

  const commitSeek = (targetSec) => {
    seekTargetRef.current = targetSec;
    clockRef.current = { pos: targetSec, t: performance.now() };
    setSeekPreview(targetSec);
    onSeek?.(Math.round(targetSec * 1000));
    clearTimeout(seekTimerRef.current);
    seekTimerRef.current = setTimeout(() => {
      seekTargetRef.current = null;
      setSeekPreview(null);
    }, 1500);
  };

  // ---- dial seek (drag along the arc) ----
  const pointerAngle = (e) => {
    const r = dialRef.current.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    return (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
  };

  const onDialDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      lastAngle: pointerAngle(e),
      acc: 0,
      startElapsed: shownRef.current,
      preview: null,
    };
    setSeeking(true);
  };

  const onDialMove = (e) => {
    const d = dragRef.current;
    if (!d.active) return;
    const a = pointerAngle(e);
    d.acc += normAngle(a - d.lastAngle);
    d.lastAngle = a;
    if (Math.abs(d.acc) < 0.3 && d.preview === null) return;
    // SONG_SWEEP degrees of dial = the whole song.
    const p = clamp(d.startElapsed - (d.acc / SONG_SWEEP) * total, 0, total);
    d.preview = p;
    setSeekPreview(p);
  };

  const onDialUp = (e) => {
    const d = dragRef.current;
    if (!d.active) return;
    d.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // pointer already released
    }
    setSeeking(false);
    if (d.preview !== null) commitSeek(d.preview);
    else setSeekPreview(null);
  };

  const cycleRepeat = () => {
    const nextMode =
      repeatMode === "off" ? "all" : repeatMode === "all" ? "one" : "off";
    onRepeatModeChange?.(nextMode);
  };

  const toggleLike = () => {
    if (onToggleLike) onToggleLike(song.id);
    else setLiked((l) => ({ ...l, [song.id]: !l[song.id] }));
  };

  // ---- empty state ----
  if (!song) {
    return (
      <main
        style={appBackgroundStyle}
        className="flex min-h-dvh w-full items-center justify-center text-white"
      >
        <p className="text-sm text-white/60">No songs to play.</p>
      </main>
    );
  }

  const isLiked = likedIds ? likedIds.has(song.id) : !!liked[song.id];

  return (
    <main
      style={appBackgroundStyle}
      className="relative flex min-h-dvh w-full flex-col items-center overflow-hidden text-white"
    >
      {/* ---------- GLASS EFFECT LAYERS (bg image untouched) ---------- */}

      {/* colour glow from artwork, blurrier like reference */}
      <SongArtwork
        key={`glow-${song.uri}`}
        eager
        song={song}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-40 blur-[70px] transition-opacity duration-700"
      />

      {/* heavy frosted blur over the background */}
      <div
        className="pointer-events-none absolute inset-0 bg-black/20"
        style={{
          backdropFilter: "blur(28px)",
          WebkitBackdropFilter: "blur(28px)",
        }}
      />

      {/* big soft black blurred shadow behind the dial / controls */}
      <div className="pointer-events-none absolute -bottom-24 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-black/80 blur-[80px]" />

      {/* soft vertical dark band behind title area */}
      <div className="pointer-events-none absolute left-1/2 top-[45%] h-[40%] w-[60%] -translate-x-1/2 rounded-full bg-black/40 blur-[70px]" />

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 via-black/10 to-black/60" />

      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]" />

      {/* ---------------- CONTENT ---------------- */}
      <section className="relative z-10 flex h-full min-h-dvh w-full max-w-[420px] flex-col px-6 pt-10 sm:px-8">
        {/* Top bar: close (left) / playlist (right) */}
        <header className="flex items-center justify-between">
          <button
            onClick={onBack}
            aria-label="Close player"
            className="flex h-10 w-10 items-center justify-start text-white/90 transition hover:text-white active:scale-95"
          >
            <Icon name="close" size={26} />
          </button>

          <div className="text-center leading-tight">
            <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-white/70">
              Designed To
            </p>
            <p className="mt-0.5 text-[13px] font-semibold text-white drop-shadow-sm">
              {playlistName}
            </p>
          </div>

          {showQueue ? (
            <button
              onClick={() => setQueueOpen((open) => !open)}
              aria-label="Show playlist songs"
              aria-expanded={queueOpen}
              className="flex h-10 w-10 items-center justify-end text-white/90 transition hover:text-white active:scale-95"
            >
              <Icon name="queue" size={24} />
            </button>
          ) : (
            <div className="h-10 w-10" />
          )}
        </header>

        {/* Album cover + title (sits where the timer was in the reference) */}
        <div className="flex flex-1 flex-col items-center justify-center py-3">
          <div className="aspect-square w-full max-w-[250px] overflow-hidden rounded-[28px] shadow-[0_30px_60px_rgba(0,0,0,0.5)]">
            <SongArtwork
              key={song.uri}
              eager
              song={song}
              alt={`${song.title} cover`}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="mt-5 flex w-full items-center justify-between gap-3 px-1">
            <button
              onClick={toggleLike}
              aria-label={isLiked ? "Remove from liked" : "Add to liked"}
              aria-pressed={isLiked}
              className={`flex h-8 w-8 shrink-0 items-center justify-center transition active:scale-90 ${
                isLiked ? "text-[#ff4d6d]" : "text-white/60 hover:text-white"
              }`}
            >
              <Icon
                name="heart"
                size={22}
                className={isLiked ? "fill-current" : ""}
              />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <h1 className="truncate text-[22px] font-bold leading-tight tracking-tight drop-shadow-md">
                {song.title}
              </h1>
              <p className="mt-1 truncate text-[14px] text-white/70 drop-shadow-sm">
                {song.artist}
              </p>
            </div>

            <button
              aria-label="More options"
              className="flex h-8 w-8 shrink-0 items-center justify-center text-white/80 transition hover:text-white"
            >
              <Icon name="more" size={24} />
            </button>
          </div>
        </div>

        {/* ---------------- DIAL + CONTROLS (full width) ---------------- */}
        <div className="relative -mx-6 h-[300px] overflow-hidden sm:-mx-8">
          {/* soft blurred dark shadow inside the dial (own static layer = no jank) */}
          <div
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full"
            style={{
              top: C - (R + 14),
              width: (R + 14) * 2,
              height: (R + 14) * 2,
              background:
                "radial-gradient(circle closest-side, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.65) 82%, rgba(0,0,0,0) 100%)",
            }}
          />

          <svg
            ref={dialRef}
            width={DIAL}
            height={DIAL}
            viewBox={`0 0 ${DIAL} ${DIAL}`}
            className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2"
            aria-hidden="true"
          >
            <g
              ref={dialGroupRef}
              style={{
                transformOrigin: `${C}px ${C}px`,
                transformBox: "view-box",
                willChange: "transform",
              }}
            >
              {tickLines.map((t, i) => (
                <line
                  key={i}
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  stroke={
                    i / TICKS <= (progress * SONG_SWEEP) / 360
                      ? "rgba(255,255,255,0.95)"
                      : "rgba(255,255,255,0.3)"
                  }
                  strokeWidth={t.long ? 2.4 : 1.6}
                  strokeLinecap="round"
                />
              ))}
            </g>

            {/* fixed pointer = current time */}
            <polygon
              points={`${C - 5},${C - R + 38} ${C + 5},${C - R + 38} ${C},${C - R + 46}`}
              fill="white"
            />
          </svg>

          {/* times at both ends of the arc */}
          <span className="pointer-events-none absolute left-4 top-[92px] -rotate-[8deg] text-[13px] font-medium tabular-nums text-white/70">
            {formatTime(elapsed)}
          </span>
          <span className="pointer-events-none absolute right-4 top-[92px] rotate-[8deg] text-[13px] font-medium tabular-nums text-white/70">
            -{formatTime(total - elapsed)}
          </span>

          {/* touch area for dragging the dial */}
          <div
            role="slider"
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={Math.floor(elapsed)}
            tabIndex={0}
            onPointerDown={onDialDown}
            onPointerMove={onDialMove}
            onPointerUp={onDialUp}
            onPointerCancel={onDialUp}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") commitSeek(Math.min(elapsed + 5, total));
              if (e.key === "ArrowLeft") commitSeek(Math.max(elapsed - 5, 0));
            }}
            className="absolute inset-x-0 top-0 h-[120px] cursor-grab touch-none outline-none active:cursor-grabbing"
          />

          {/* « » prev / next */}
          <div className="absolute inset-x-0 top-[122px] flex items-center justify-between px-[22%]">
            <button
              onClick={prev}
              aria-label="Previous song"
              className="flex h-12 w-12 items-center justify-center text-white transition hover:text-white/80 active:scale-90"
            >
              <Icon name="prevDouble" size={32} />
            </button>
            <button
              onClick={next}
              aria-label="Next song"
              className="flex h-12 w-12 items-center justify-center text-white transition hover:text-white/80 active:scale-90"
            >
              <Icon name="nextDouble" size={32} />
            </button>
          </div>

          {/* bottom row: shuffle - play/pause - repeat */}
          <div className="absolute inset-x-0 bottom-6 flex items-center justify-between px-7">
            <button
              onClick={() => onShuffleChange?.(!isShuffled)}
              aria-label="Shuffle"
              aria-pressed={isShuffled}
              className={`relative flex h-11 w-11 items-center justify-center rounded-full bg-white/10 backdrop-blur-md transition active:scale-90 ${
                isShuffled ? "text-white" : "text-white/60 hover:text-white"
              }`}
            >
              <Icon name="shuffle" size={20} />
              {isShuffled && (
                <span className="absolute bottom-1 h-[3px] w-[3px] rounded-full bg-[#1ed760]" />
              )}
            </button>

            <button
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="flex h-[60px] w-[60px] items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition hover:scale-105 active:scale-95"
            >
              <Icon
                name={isPlaying ? "pause" : "play"}
                size={28}
                className={isPlaying ? "" : "translate-x-[2px]"}
              />
            </button>

            <button
              onClick={cycleRepeat}
              aria-label={`Repeat: ${repeatMode}`}
              className={`relative flex h-11 w-11 items-center justify-center rounded-full bg-white/10 backdrop-blur-md transition active:scale-90 ${
                repeatMode === "off"
                  ? "text-white/60 hover:text-white"
                  : "text-white"
              }`}
            >
              <Icon name="repeat" size={20} />
              {repeatMode === "one" && (
                <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[8px] font-bold leading-none">
                  1
                </span>
              )}
              {repeatMode !== "off" && (
                <span className="absolute bottom-1 h-[3px] w-[3px] rounded-full bg-[#1ed760]" />
              )}
            </button>
          </div>
        </div>
      </section>

      {showQueue && queueOpen && (
        <div className="absolute inset-0 z-30 flex flex-col bg-black/85 px-5 pb-8 pt-12 backdrop-blur-2xl">
          <div className="mb-5 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.2em] text-white/50">
                Playing from playlist
              </p>
              <h2 className="mt-1 truncate text-xl font-semibold">
                {playlistName}
              </h2>
              <p className="mt-1 text-xs text-white/50">{songs.length} songs</p>
            </div>
            <button
              onClick={() => setQueueOpen(false)}
              aria-label="Close playlist queue"
              className="ml-3 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 text-white/80"
            >
              <span className="text-2xl leading-none">×</span>
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {songs.map((item, itemIndex) => {
              const activeSong = item.id === song.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    goTo(itemIndex);
                    setQueueOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition ${activeSong ? "border-white/25 bg-white/15" : "border-transparent bg-white/5 hover:bg-white/10"}`}
                >
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-white/10">
                    <SongArtwork
                      song={item}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-medium ${activeSong ? "text-white" : "text-white/85"}`}
                    >
                      {item.title}
                    </p>
                    <p className="mt-1 truncate text-xs text-white/50">
                      {item.artist}
                    </p>
                  </div>
                  {activeSong && (
                    <span className="shrink-0 text-[9px] font-bold tracking-wider text-emerald-300">
                      PLAYING
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </main>
  );
};

export default MusicPlayer;