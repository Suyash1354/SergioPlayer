import React, { useCallback, useEffect, useRef, useState } from "react";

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
    chevronDown: <path d="m5 9 7 7 7-7" />,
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
    prev: (
      <>
        <path d="M6 5v14" strokeWidth="2.4" />
        <path d="M19 5.5v13L9 12Z" fill="currentColor" />
      </>
    ),
    next: (
      <>
        <path d="M18 5v14" strokeWidth="2.4" />
        <path d="M5 5.5v13L15 12Z" fill="currentColor" />
      </>
    ),
    play: <path d="M8 5.5v13L19 12Z" fill="currentColor" stroke="none" />,
    pause: <path d="M9 6v12M15 6v12" strokeWidth="3.2" />,
  };

  return <svg {...common}>{paths[name]}</svg>;
}

// ---------------------------------------------------------
// Background Style using your Bg.png (unchanged)
// ---------------------------------------------------------
const appBackgroundStyle = {
  backgroundImage: "url('/Bg.png')",
  backgroundSize: "cover",
  backgroundPosition: "center",
  backgroundAttachment: "fixed",
  backgroundColor: "#000",
};

// ---------------------------------------------------------
// Music Player
// ---------------------------------------------------------
const MusicPlayer = ({
  songs = defaultSongs,
  initialIndex = 0,
  playlistName = "Inspire & Progress",
  autoPlay = true,
  onBack = () => {},
  onSongChange,
  onPlayingChange,
}) => {
  const [index, setIndex] = useState(initialIndex);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [elapsed, setElapsed] = useState(0);
  const [isShuffled, setIsShuffled] = useState(false);
  const [repeat, setRepeat] = useState("off"); // "off" | "all" | "one"
  const [liked, setLiked] = useState({});
  const [seeking, setSeeking] = useState(false);

  const barRef = useRef(null);

  // Tell the parent (Home) what's playing so the CD stays in sync
  useEffect(() => {
    onSongChange?.(songs[index]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => {
    onPlayingChange?.(isPlaying);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying]);

  const song = songs[index];
  const total = song ? toSeconds(song.duration) : 0;
  const progress = total ? Math.min(elapsed / total, 1) : 0;

  // ---- track navigation ----
  const goTo = useCallback((i) => {
    setIndex(i);
    setElapsed(0);
    setIsPlaying(true);
  }, []);

  const next = useCallback(() => {
    if (!songs.length) return;
    if (isShuffled && songs.length > 1) {
      let r = index;
      while (r === index) r = Math.floor(Math.random() * songs.length);
      goTo(r);
    } else {
      goTo((index + 1) % songs.length);
    }
  }, [index, isShuffled, songs.length, goTo]);

  const prev = useCallback(() => {
    if (!songs.length) return;
    if (elapsed > 3) {
      setElapsed(0);
      return;
    }
    goTo((index - 1 + songs.length) % songs.length);
  }, [index, elapsed, songs.length, goTo]);

  // ---- simulated playback clock ----
  useEffect(() => {
    if (!isPlaying || seeking || !song) return;
    const id = setInterval(() => {
      setElapsed((e) => Math.min(e + 0.25, total));
    }, 250);
    return () => clearInterval(id);
  }, [isPlaying, seeking, song, total]);

  // ---- song finished ----
  useEffect(() => {
    if (!song || !isPlaying || seeking || elapsed < total) return;

    if (repeat === "one") {
      setElapsed(0);
    } else if (repeat === "off" && !isShuffled && index === songs.length - 1) {
      setIsPlaying(false);
    } else {
      next();
    }
  }, [elapsed, total, isPlaying, seeking, repeat, isShuffled, index, songs.length, song, next]);

  // ---- seek bar (click + drag) ----
  const seekFromEvent = (e) => {
    const rect = barRef.current.getBoundingClientRect();
    const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    setElapsed(ratio * total);
  };

  const onSeekDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setSeeking(true);
    seekFromEvent(e);
  };
  const onSeekMove = (e) => {
    if (seeking) seekFromEvent(e);
  };
  const onSeekUp = (e) => {
    e.currentTarget.releasePointerCapture(e.pointerId);
    setSeeking(false);
  };

  const cycleRepeat = () =>
    setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off"));

  const toggleLike = () => setLiked((l) => ({ ...l, [song.id]: !l[song.id] }));

  // ---- empty state ----
  if (!song) {
    return (
      <main
        className="flex min-h-dvh w-full items-center justify-center text-white"
        style={appBackgroundStyle}
      >
        <p className="text-sm text-white/60">No songs to play.</p>
      </main>
    );
  }

  const isLiked = !!liked[song.id];

  return (
    <main
      className="relative flex min-h-dvh w-full flex-col items-center overflow-hidden text-white"
      style={appBackgroundStyle}
    >
      {/* ---------- GLASS EFFECT LAYERS (bg image untouched) ---------- */}

      {/* 1. Blurred album art bleeding color through, like the reference */}
      <img
        key={`glow-${song.cover}`}
        src={song.cover}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-30 blur-[40px] transition-opacity duration-700"
      />

      {/* 2. Light frosted glass: dark tint + gentle blur (no white wash) */}
      <div
        className="pointer-events-none absolute inset-0 bg-black/25"
        style={{
          backdropFilter: "blur(6px)",
          WebkitBackdropFilter: "blur(12px)",
        }}
      />

      {/* 3. Dark vignette so text stays readable and colors stay deep */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/30 via-black/10 to-black/60" />

      {/* 4. Subtle edge highlight only */}
      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]" />

      {/* ---------------- CONTENT ---------------- */}
      <section className="relative z-10 flex h-full min-h-dvh w-full max-w-[420px] flex-col justify-between px-6 pb-12 pt-10 sm:px-8">
        {/* Top bar */}
        <header className="flex items-center justify-between">
          <button
            onClick={onBack}
            aria-label="Close player"
            className="flex h-10 w-10 items-center justify-start text-white/90 transition hover:text-white active:scale-95"
          >
            <Icon name="chevronDown" size={28} />
          </button>

          <div className="text-center leading-tight">
            <p className="text-[10px] font-semibold tracking-[0.15em] text-white/70 uppercase">
              Designed To
            </p>
            <p className="mt-0.5 text-[13px] font-semibold text-white drop-shadow-sm">
              {playlistName}
            </p>
          </div>

          <button
            aria-label="Queue"
            className="flex h-10 w-10 items-center justify-end text-white/90 transition hover:text-white active:scale-95"
          >
            <Icon name="queue" size={24} />
          </button>
        </header>

        {/* Flexible spacer */}
        <div className="flex-1 flex flex-col justify-center">
          {/* Album cover */}
          <div className="mx-auto w-full max-w-[340px] aspect-square overflow-hidden rounded-[24px] shadow-[0_30px_60px_rgba(0,0,0,0.5)]">
            <img
              key={song.cover}
              src={song.cover}
              alt={`${song.title} cover`}
              draggable={false}
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        <div className="w-full flex flex-col">
          {/* Title row */}
          <div className="flex items-center justify-between gap-3 px-1">
            <button
              onClick={toggleLike}
              aria-label={isLiked ? "Remove from liked" : "Add to liked"}
              aria-pressed={isLiked}
              className={`flex h-8 w-8 shrink-0 items-center justify-center transition active:scale-90 ${
                isLiked
                  ? "text-[#1ed760]"
                  : "text-white/60 hover:text-white"
              }`}
            >
              <Icon name="check" size={22} />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <h1 className="truncate text-[22px] font-bold leading-tight tracking-tight drop-shadow-md">
                {song.title}
              </h1>
              <p className="mt-1 truncate text-[14px] text-white/70 drop-shadow-sm">
                {song.artist} ©
              </p>
            </div>

            <button
              aria-label="More options"
              className="flex h-8 w-8 shrink-0 items-center justify-center text-white/80 transition hover:text-white"
            >
              <Icon name="more" size={24} />
            </button>
          </div>

          {/* Progress */}
          <div className="mt-8 px-1">
            <div
              ref={barRef}
              role="slider"
              aria-label="Seek"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={Math.floor(elapsed)}
              tabIndex={0}
              onPointerDown={onSeekDown}
              onPointerMove={onSeekMove}
              onPointerUp={onSeekUp}
              onPointerCancel={onSeekUp}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") setElapsed((v) => Math.min(v + 5, total));
                if (e.key === "ArrowLeft") setElapsed((v) => Math.max(v - 5, 0));
              }}
              className="group relative flex h-6 w-full cursor-pointer touch-none items-center outline-none"
            >
              <div className="relative h-[3px] w-full rounded-full bg-white/20">
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-white"
                  style={{ width: `${progress * 100}%` }}
                />
                <div
                  className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)] transition-transform ${
                    seeking ? "scale-125" : "scale-100 group-hover:scale-125"
                  }`}
                  style={{ left: `${progress * 100}%` }}
                />
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between text-[12px] font-medium tabular-nums text-white/70">
              <span>{formatTime(elapsed)}</span>
              <span>-{formatTime(total - elapsed)}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="mt-6 mb-2 flex items-center justify-between px-1">
            <button
              onClick={() => setIsShuffled((s) => !s)}
              aria-label="Shuffle"
              aria-pressed={isShuffled}
              className={`relative flex h-10 w-10 items-center justify-center transition active:scale-90 ${
                isShuffled ? "text-white" : "text-white/60 hover:text-white"
              }`}
            >
              <Icon name="shuffle" size={22} />
              {isShuffled && (
                <span className="absolute bottom-0 h-[3px] w-[3px] rounded-full bg-[#1ed760]" />
              )}
            </button>

            <button
              onClick={prev}
              aria-label="Previous song"
              className="flex h-12 w-12 items-center justify-center text-white transition hover:text-white/80 active:scale-90"
            >
              <Icon name="prev" size={28} />
            </button>

            <button
              onClick={() => setIsPlaying((p) => !p)}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="flex h-[72px] w-[72px] items-center justify-center rounded-full border-[2.5px] border-white text-white transition hover:scale-105 active:scale-95"
            >
              <Icon name={isPlaying ? "pause" : "play"} size={32} className={isPlaying ? "" : "translate-x-[2px]"} />
            </button>

            <button
              onClick={next}
              aria-label="Next song"
              className="flex h-12 w-12 items-center justify-center text-white transition hover:text-white/80 active:scale-90"
            >
              <Icon name="next" size={28} />
            </button>

            <button
              onClick={cycleRepeat}
              aria-label={`Repeat: ${repeat}`}
              className={`relative flex h-10 w-10 items-center justify-center transition active:scale-90 ${
                repeat === "off" ? "text-white/60 hover:text-white" : "text-white"
              }`}
            >
              <Icon name="repeat" size={22} />
              {repeat === "one" && (
                <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[8px] font-bold leading-none">
                  1
                </span>
              )}
              {repeat !== "off" && (
                <span className="absolute bottom-0 h-[3px] w-[3px] rounded-full bg-[#1ed760]" />
              )}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
};

export default MusicPlayer;