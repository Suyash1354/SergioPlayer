import React, { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import MusicPlayer from "./MusicPlayer";
import Playlist from "./Playlist";
import Folder from "./Folder";
import { scanDeviceMusic } from "../services/musicLibrary";
import { playNative, pauseNative, stopNative, getNativePlaybackState, addNativePlaybackListener, seekNative } from "../services/audioPlayback";
import { useBackHandler } from "../services/backNavigation";
import { useProgressiveList } from "../services/useProgressiveList";
import SongArtwork from "../components/SongArtwork";


const CD_SIZE = 128;
const LIKED_KEY = "music-player:liked-ids";

// Call / voice recordings are saved with names like "+2012345678-2024...". Keep them out of the song list.
const isRecording = (song) =>
  /^\+\d/.test(String(song.displayName || "").trim()) ||
  /^\+\d/.test(String(song.title || "").trim());

// Liked songs survive app restarts (songs are re-scanned from the device every launch).
const loadLikedIds = () => {
  try {
    const raw = localStorage.getItem(LIKED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch {
    return new Set();
  }
};

function Icon({ name, size = 20, className = "" }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    className,
    "aria-hidden": true,
  };

  const paths = {
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a8 8 0 0 0 0-6l1.4-1.1-1.5-2.6-1.7.7a8 8 0 0 0-2.2-1.3L15.1 3h-3l-.3 1.7a8 8 0 0 0-2.2 1.3l-1.7-.7-1.5 2.6L7.8 9a8 8 0 0 0 0 6l-1.4 1.1 1.5 2.6 1.7-.7a8 8 0 0 0 2.2 1.3l.3 1.7h3l.3-1.7a8 8 0 0 0 2.2-1.3l1.7.7 1.5-2.6Z" />
      </>
    ),
    sort: (
      <>
        <path d="M4 6h10M4 12h7M4 18h4" />
        <path d="m17 15 3 3 3-3M20 18V4" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    trash: (
      <>
        <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
        <path d="M10 10v6m4-6v6" />
      </>
    ),
    shuffle: (
      <>
        <path d="m16 3 5 5-5 5M3 7h3c5 0 7 10 12 10h3" />
        <path d="m16 16 5 5-5-5M3 17h3c2 0 3-1 4-3" />
      </>
    ),
    play: <path d="m8 5 12 7-12 7V5Z" fill="currentColor" stroke="none" />,
    pause: <path d="M8 5v14M16 5v14" strokeWidth="3" />,
    music: (
      <>
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </>
    ),
    heart: (
      <path d="M20.8 8.7c0 4.1-8.8 10-8.8 10S3.2 12.8 3.2 8.7A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.8 2.3Z" />
    ),
    folder: (
      <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H10l2 2h7.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5Z" />
    ),
    playlist: (
      <>
        <path d="M4 6h12M4 11h12M4 16h7" />
        <path d="m17 15 4 2.5-4 2.5Z" fill="currentColor" stroke="none" />
      </>
    ),
    chart: <path d="M4 20V10m5 10V4m5 16v-7m5 7V7" />,
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 4 4" />
      </>
    ),
    close: <path d="m6 6 12 12M18 6 6 18" />,
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    next: <path d="m7 5 12 7-12 7V5Zm14 0v14" fill="currentColor" stroke="none" />,
    back: <path d="m15 18-6-6 6-6" />,
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
      </>
    ),
    list: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  };

  return <svg {...common}>{paths[name] || paths.music}</svg>;
}

// Custom Image Background Style
// ("scroll" instead of "fixed": identical look here, but fixed backgrounds repaint constantly on Android)
const appBackgroundStyle = {
  backgroundImage: "url('/Bg.webp')",
  backgroundSize: "cover",
  backgroundPosition: "center",
  backgroundAttachment: "scroll",
  backgroundColor: "#000",
};

const sortOptions = [
  { value: "date", label: "Recently added" },
  { value: "title", label: "Title" },
  { value: "artist", label: "Artist" },
  { value: "album", label: "Album" },
  { value: "duration", label: "Duration" },
];

const navItems = [
  { label: "Search", icon: "search" },
  { label: "Playlists", icon: "playlist" },
  { label: "Folders", icon: "folder" },
  { label: "Wrapped", icon: "chart" },
];

// The slide-down nav lives in its own component so opening/closing it
// does not re-render the whole song list.
function TopNav({ activeTab, onSelect, resetKey }) {
  const [expanded, setExpanded] = useState(false);
  const navRef = useRef(null);

  useEffect(() => {
    if (!navRef.current) return;
    gsap.to(navRef.current, {
      y: expanded ? 0 : "-100%",
      duration: expanded ? 0.5 : 0.4,
      ease: expanded ? "power4.out" : "power4.inOut",
      force3D: true,
      overwrite: "auto",
    });
  }, [expanded, resetKey]);

  return (
    <div className="pointer-events-none fixed left-0 right-0 top-0 z-[9999]">
      <div
        ref={navRef}
        className="pointer-events-auto relative flex w-full -translate-y-full flex-col rounded-b-3xl border-b border-white/20 bg-white/90 px-6 py-2 shadow-xl will-change-transform"
      >
        <div className="flex w-full items-center justify-around">
          {navItems.map((item) => {
            const active = activeTab === item.label;
            return (
              <button
                key={item.label}
                onClick={() => {
                  onSelect(item.label);
                  setExpanded(false);
                }}
                aria-label={item.label}
                title={item.label}
                className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors active:scale-95 ${
                  active
                    ? "bg-black text-white"
                    : "bg-transparent text-black hover:bg-black/10"
                }`}
              >
                <Icon name={item.icon} size={18} />
              </button>
            );
          })}
        </div>

        <button
          onClick={() => setExpanded((prev) => !prev)}
          aria-label={expanded ? "Close menu" : "Open menu"}
          aria-expanded={expanded}
          className="absolute -bottom-3 left-1/2 h-3 w-16 -translate-x-1/2 cursor-pointer rounded-b-full bg-white/90 shadow-md transition-colors hover:bg-white"
        />
      </div>
    </div>
  );
}

// The player owns the native-playback polling. Keeping that state here means
// the (big) Home list does not re-render several times a second while the player is open.
function PlayerHost(props) {
  const [nativePlayback, setNativePlayback] = useState({
    positionMs: 0,
    durationMs: 0,
    isPlaying: false,
    prepared: false,
  });

  useEffect(() => {
    let alive = true;
    const sync = async () => {
      try {
        const state = await getNativePlaybackState();
        if (alive && state) setNativePlayback((previous) => ({ ...previous, ...state }));
      } catch (error) {
        console.warn("[AudioPlayback] State sync failed:", error);
      }
    };
    sync();
    const id = window.setInterval(sync, 250);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  return <MusicPlayer {...props} nativePlayback={nativePlayback} />;
}

const Home = () => {
  const [songs, setSongs] = useState([]);
  const [currentSong, setCurrentSong] = useState(null);
  const [playbackContext, setPlaybackContext] = useState({ type: "home", playlistId: null, playlistName: "Home", songs: [] });
  const [isPlaying, setIsPlaying] = useState(false);
  const [libraryLoading, setLibraryLoading] = useState(true);
  const [libraryError, setLibraryError] = useState("");
  const audioRef = useRef(null); // retained for compatibility with existing components
  const currentSongUriRef = useRef(null);
  currentSongUriRef.current = currentSong?.uri || null;

  // Load only real audio files indexed by Android MediaStore. No sample tracks.
  useEffect(() => {
    let cancelled = false;
    const loadLibrary = async () => {
      setLibraryLoading(true);
      setLibraryError("");
      try {
        const result = await scanDeviceMusic();
        if (cancelled) return;
        const storedLikes = loadLikedIds();
        const deviceSongs = (Array.isArray(result) ? result : []).map((song) => {
          const durationMs = Number(song.durationMs || 0);
          const seconds = Math.floor(durationMs / 1000);
          const id = String(song.id ?? song.uri ?? song.displayName);
          return {
            ...song,
            id,
            title: song.title || song.displayName || "Unknown title",
            artist: song.artist || "Unknown artist",
            album: song.album || "Unknown album",
            duration: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
            cover: song.cover || "",
            date: Number(song.dateAdded || 0),
            uri: song.uri || "",
            liked: storedLikes.has(id),
          };
        }).filter((song) => Boolean(song.uri) && !isRecording(song));
        setSongs(deviceSongs);
      } catch (error) {
        if (!cancelled) {
          console.error("Could not load device music:", error);
          setLibraryError(error?.message || "Couldn't read music from this device.");
          setSongs([]);
        }
      } finally {
        if (!cancelled) setLibraryLoading(false);
      }
    };
    loadLibrary();
    return () => { cancelled = true; };
  }, []);

  // Save liked songs whenever they change (never overwrite with an empty library).
  useEffect(() => {
    if (libraryLoading || songs.length === 0) return;
    try {
      localStorage.setItem(
        LIKED_KEY,
        JSON.stringify(songs.filter((song) => song.liked).map((song) => song.id))
      );
    } catch {
      // storage unavailable: likes still work for this session
    }
  }, [songs, libraryLoading]);

  // Native Android playback: content:// MediaStore URIs must never be sent to HTMLAudio.
  useEffect(() => {
    let alive = true;
    let endedListener;
    let errorListener;

    let handlingEnded = false;
    addNativePlaybackListener("playbackEnded", async () => {
      if (!alive || handlingEnded) return;
      handlingEnded = true;
      try {
        const options = playbackOptionsRef.current;
        const list = options.songs || [];
        const current = options.currentSong;
        if (!current || !list.length) {
          if (alive) setIsPlaying(false);
          return;
        }

        // Restart the finished track from 0:00.
        // MediaPlayer may be in PlaybackCompleted state; recreate it to restart reliably.
        const restartCurrent = async () => {
          await stopNative().catch(() => {});
          if (alive) {
            await playNative(current.uri);
            setIsPlaying(true);
          }
        };

        // Repeat One: restart the same track. Otherwise choose the next track.
        if (options.repeatMode === "one") {
          await restartCurrent();
          return;
        }

        const currentIndex = list.findIndex((song) => song.id === current.id);
        if (currentIndex < 0) {
          if (alive) setIsPlaying(false);
          return;
        }

        let nextSong;
        if (options.isShuffled && list.length > 1) {
          const choices = list.filter((song) => song.id !== current.id);
          nextSong = choices[Math.floor(Math.random() * choices.length)];
        } else if (currentIndex < list.length - 1) {
          nextSong = list[currentIndex + 1];
        } else if (options.repeatMode === "all" || options.contextType === "playlist") {
          // End of the list: loop back to the first song (always for playlists).
          nextSong = list[0];
        } else {
          // Repeat Off at the end of the library: release the completed player.
          await stopNative().catch(() => {});
          if (alive) setIsPlaying(false);
          return;
        }

        if (alive && nextSong) {
          if (nextSong.id === current.id) {
            // Only one song in the list (Repeat All / playlist loop): setCurrentSong would
            // change nothing and playback would stay silent, so restart it manually.
            await restartCurrent();
          } else {
            setCurrentSong(nextSong);
            setIsPlaying(true);
          }
        }
      } catch (error) {
        console.error("[AudioPlayback] Auto-next failed:", error);
        if (alive) setIsPlaying(false);
      } finally {
        // Give React/native MediaPlayer time to process the next track before
        // accepting another completion event.
        window.setTimeout(() => { handlingEnded = false; }, 350);
      }
    }).then((listener) => { endedListener = listener; }).catch(() => {});
    addNativePlaybackListener("playbackError", (event) => {
      if (!alive) return;
      console.error("[AudioPlayback] Native playback error:", event?.message || event);
      setIsPlaying(false);
      setLibraryError(event?.message || "Android could not play this audio file.");
    }).then((listener) => { errorListener = listener; }).catch(() => {});

    return () => {
      alive = false;
      endedListener?.remove();
      errorListener?.remove();
    };
  }, []);

  // Drive the native MediaPlayer from the shared Home/player state.
  useEffect(() => {
    let cancelled = false;
    const syncPlayback = async () => {
      try {
        if (!currentSong?.uri) {
          await stopNative();
          return;
        }
        if (isPlaying) {
          await playNative(currentSong.uri);
        } else {
          await pauseNative();
        }
      } catch (error) {
        console.error("[AudioPlayback] Command failed:", error);
        if (!cancelled) {
          setIsPlaying(false);
          setLibraryError(error?.message || "Couldn't play this file on Android.");
        }
      }
    };
    syncPlayback();
    return () => { cancelled = true; };
  }, [currentSong?.uri, isPlaying]);

  const seekPlayback = (positionMs) => {
    seekNative(positionMs).catch((error) => console.error("[AudioPlayback] Seek failed:", error));
  };

  const [isShuffled, setIsShuffled] = useState(false);
  const [repeatMode, setRepeatMode] = useState("off"); // off | all | one
  const playbackOptionsRef = useRef({ songs: [], currentSong: null, isShuffled: false, repeatMode: "off" });
  const [sortBy, setSortBy] = useState("date");
  const [sortOpen, setSortOpen] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState([]);
  const [activeTab, setActiveTab] = useState("Home");
  const [showNowPlaying, setShowNowPlaying] = useState(false);
  const [viewMode, setViewMode] = useState("list");
  const [query, setQuery] = useState("");

  const clickTimer = useRef(null);
  const sortDropdownRef = useRef(null);
  const searchInputRef = useRef(null);

  const cdRef = useRef(null); // moves around (physics)
  const cdScaleRef = useRef(null); // scales while dragging
  const cdPhysics = useRef({ x: null, y: null, vx: 0, vy: 0, dragging: false, moved: false });

  useEffect(() => {
    return () => clearTimeout(clickTimer.current);
  }, []);

  // Close sort dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(event.target)) {
        setSortOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Search: focus the input when the nav Search button is pressed, clear it when leaving
  useEffect(() => {
    if (activeTab === "Search") {
      const id = setTimeout(() => searchInputRef.current?.focus(), 350);
      return () => clearTimeout(id);
    }
    setQuery("");
  }, [activeTab]);

  // Smooth drag + throw physics for the CD (acts like a ball)
  useEffect(() => {
    const el = cdRef.current;
    if (!el || showNowPlaying) return;

    const p = cdPhysics.current;
    const FRICTION = 0.25; // velocity kept after 1s (lower = stops sooner)
    const RESTITUTION = 0.35; // bounciness off the walls (1 = perfect bounce)
    const MAX_SPEED = 3500; // px/s cap on throws

    const maxX = () => Math.max(0, window.innerWidth - CD_SIZE);
    const maxY = () => Math.max(0, window.innerHeight - CD_SIZE);
    const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

    if (p.x === null) {
      p.x = maxX() / 2;
      p.y = maxY() - 32;
    }

    const render = () => gsap.set(el, { x: p.x, y: p.y });
    render();

    let offX = 0,
      offY = 0,
      downX = 0,
      downY = 0;
    let samples = [];

    const onMove = (e) => {
      p.x = clamp(e.clientX - offX, 0, maxX());
      p.y = clamp(e.clientY - offY, 0, maxY());

      if (!p.moved && Math.hypot(e.clientX - downX, e.clientY - downY) > 6) {
        p.moved = true;
      }

      const now = performance.now();
      samples.push({ t: now, x: p.x, y: p.y });
      samples = samples.filter((s) => now - s.t < 100);
      render();
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);

      p.dragging = false;
      gsap.to(cdScaleRef.current, { scale: 1, duration: 0.35, ease: "back.out(2)" });

      // Release velocity from the last ~100ms of movement
      const now = performance.now();
      const recent = samples.filter((s) => now - s.t < 100);
      if (p.moved && recent.length > 1 && now - recent[recent.length - 1].t < 60) {
        const first = recent[0];
        const last = recent[recent.length - 1];
        const dt = (last.t - first.t) / 1000 || 1;
        p.vx = clamp((last.x - first.x) / dt, -MAX_SPEED, MAX_SPEED);
        p.vy = clamp((last.y - first.y) / dt, -MAX_SPEED, MAX_SPEED);
      } else {
        p.vx = 0;
        p.vy = 0;
      }
    };

    const onDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      p.dragging = true;
      p.moved = false;
      p.vx = 0;
      p.vy = 0;
      samples = [];
      downX = e.clientX;
      downY = e.clientY;
      offX = e.clientX - p.x;
      offY = e.clientY - p.y;

      gsap.to(cdScaleRef.current, { scale: 1.08, duration: 0.25, ease: "power2.out" });

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    };

    const tick = (_time, deltaTime) => {
      if (p.dragging || (p.vx === 0 && p.vy === 0)) return;

      const dt = Math.min(deltaTime, 50) / 1000;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Bounce off screen edges
      if (p.x < 0) { p.x = 0; p.vx = Math.abs(p.vx) * RESTITUTION; }
      else if (p.x > maxX()) { p.x = maxX(); p.vx = -Math.abs(p.vx) * RESTITUTION; }
      if (p.y < 0) { p.y = 0; p.vy = Math.abs(p.vy) * RESTITUTION; }
      else if (p.y > maxY()) { p.y = maxY(); p.vy = -Math.abs(p.vy) * RESTITUTION; }

      // Frame-rate independent friction
      const damp = Math.pow(FRICTION, dt);
      p.vx *= damp;
      p.vy *= damp;

      if (Math.hypot(p.vx, p.vy) < 8) { p.vx = 0; p.vy = 0; }
      render();
    };

    const onResize = () => {
      p.x = clamp(p.x, 0, maxX());
      p.y = clamp(p.y, 0, maxY());
      render();
    };

    el.addEventListener("pointerdown", onDown);
    window.addEventListener("resize", onResize);
    gsap.ticker.add(tick);

    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("resize", onResize);
      gsap.ticker.remove(tick);
    };
  }, [showNowPlaying]);

  const sortedSongs = useMemo(
    () =>
      [...songs].sort((a, b) => {
        if (sortBy === "title") return a.title.localeCompare(b.title);
        if (sortBy === "artist") return a.artist.localeCompare(b.artist);
        if (sortBy === "album") return a.album.localeCompare(b.album);
        if (sortBy === "duration") {
          const seconds = (time) => {
            const [min = 0, sec = 0] = String(time || "0:00").split(":").map(Number);
            return min * 60 + sec;
          };
          return seconds(a.duration) - seconds(b.duration);
        }
        return b.date - a.date;
      }),
    [songs, sortBy]
  );

  // Ids of liked songs (the player's heart reads this; Playlist's "Liked Songs" reads song.liked)
  const likedIds = useMemo(
    () => new Set(songs.filter((song) => song.liked).map((song) => song.id)),
    [songs]
  );

  playbackOptionsRef.current = {
    songs: playbackContext.type === "playlist" ? playbackContext.songs : sortedSongs,
    currentSong,
    isShuffled,
    repeatMode,
    contextType: playbackContext.type,
  };

  // ---- search (title, artist, album) ----
  const searching = activeTab === "Search";
  const q = query.trim().toLowerCase();
  const visibleSongs =
    searching && q
      ? sortedSongs.filter((song) =>
          [song.title, song.artist, song.album].some((field) =>
            field?.toLowerCase().includes(q)
          )
        )
      : sortedSongs;

  // Mount the song list in chunks so the Home screen (and every re-render) stays light
  const { limit, sentinelRef } = useProgressiveList(
    visibleSongs.length,
    `${sortBy}|${q}|${viewMode}`
  );

  const closeSearch = () => {
    setQuery("");
    setActiveTab("Home");
  };

  const toggleSelected = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const deleteSelected = () => {
    setSongs((prev) => prev.filter((song) => !selected.includes(song.id)));

    if (selected.includes(currentSong?.id)) {
      setCurrentSong(null);
      setIsPlaying(false);
    }

    setSelected([]);
    setSelectMode(false);
  };

  // Like / unlike (shared by the song list, the player heart and the Liked Songs folder)
  const toggleLike = (id) => {
    setSongs((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, liked: !item.liked } : item
      )
    );
  };

  // Rename a song everywhere (list, folders, playlists, player, CD)
  const renameSong = (id, title) => {
    const next = title.trim();
    if (!next) return;
    setSongs((prev) =>
      prev.map((item) => (item.id === id ? { ...item, title: next } : item))
    );
    setCurrentSong((prev) =>
      prev && prev.id === id ? { ...prev, title: next } : prev
    );
  };

  // Home playback always uses the Home library; playlist playback stays inside
  // the exact playlist (including Liked Songs) that started it.
  const playSong = (song) => {
    if (selectMode) {
      toggleSelected(song.id);
      return;
    }
    setPlaybackContext({ type: "home", playlistId: null, playlistName: "Home", songs: sortedSongs });
    if (currentSong?.id === song.id) {
      setIsPlaying((prev) => !prev);
    } else {
      setCurrentSong(song);
      setIsPlaying(true);
    }
  };

  const startSong = (song, playlistId = null, playlistName = "Home", playlistSongs = sortedSongs, shuffle = false) => {
    if (!song) return;
    const fromPlaylist = playlistId !== null && playlistId !== undefined;
    setPlaybackContext({
      type: fromPlaylist ? "playlist" : "home",
      playlistId: fromPlaylist ? playlistId : null,
      playlistName: fromPlaylist ? playlistName : "Home",
      songs: fromPlaylist ? playlistSongs : sortedSongs,
    });
    setIsShuffled(Boolean(shuffle));
    setCurrentSong(song);
    setIsPlaying(true);
  };

  // Delay single-click playback slightly so a double-click can open the player
  // without the two underlying click events toggling playback off.
  const handleSongClick = (song) => {
    if (selectMode) {
      playSong(song);
      return;
    }

    clearTimeout(clickTimer.current);

    clickTimer.current = setTimeout(() => {
      playSong(song);
    }, 250);
  };

  const playPlaylistSong = (song, playlistId, playlistName, playlistSongs) => {
    if (!song) return;
    setPlaybackContext({
      type: "playlist",
      playlistId,
      playlistName,
      songs: playlistSongs || [],
    });
    if (currentSong?.id === song.id) {
      setIsPlaying((prev) => !prev);
    } else {
      setCurrentSong(song);
      setIsPlaying(true);
    }
  };

  const handlePlaylistSongClick = (song, playlistId, playlistName, playlistSongs) => {
    clearTimeout(clickTimer.current);
    clickTimer.current = setTimeout(() => {
      playPlaylistSong(song, playlistId, playlistName, playlistSongs);
    }, 250);
  };

  const openSong = (
    song,
    playlistId = null,
    playlistName = "Home",
    playlistSongs = sortedSongs
  ) => {
    clearTimeout(clickTimer.current);

    if (selectMode) return;

    if (playlistId !== null && playlistId !== undefined) {
      setPlaybackContext({
        type: "playlist",
        playlistId,
        playlistName,
        songs: playlistSongs,
      });
    } else {
      setPlaybackContext({
        type: "home",
        playlistId: null,
        playlistName: "Home",
        songs: sortedSongs,
      });
    }

    if (currentSong?.id !== song.id) {
      setCurrentSong(song);
      setIsPlaying(true);
    }

    setShowNowPlaying(true);
  };

  const toggleMiniPlayer = () => {
    if (currentSong) {
      setIsPlaying((prev) => !prev);
    }
  };

  // Single click = play/pause, double click = open the music player
  const handleMiniPlayerClick = () => {
    if (cdPhysics.current.moved) return;
    clearTimeout(clickTimer.current);
    clickTimer.current = setTimeout(toggleMiniPlayer, 220);
  };

  const handleMiniPlayerDoubleClick = () => {
    if (cdPhysics.current.moved) return;
    clearTimeout(clickTimer.current);
    if (currentSong) setShowNowPlaying(true);
  };

  const startShuffle = () => {
    setPlaybackContext({ type: "home", playlistId: null, playlistName: "Home", songs: sortedSongs });
    setIsShuffled(true);
    if (!songs.length) return;

    const otherSongs = songs.filter((song) => song.id !== currentSong?.id);
    const next =
      otherSongs[Math.floor(Math.random() * otherSongs.length)] || songs[0];

    setCurrentSong(next);
    setIsPlaying(true);
  };

  const playAll = () => {
    if (!songs.length) return;
    setPlaybackContext({ type: "home", playlistId: null, playlistName: "Home", songs: sortedSongs });
    setIsShuffled(false);
    setCurrentSong(songs[0]);
    setIsPlaying(true);
  };

  // Android Back for Home: select mode, sort menu, then any open page.
  // (Playlists / Folders register their own handler on top of this one, so they
  // slide away with their closing animation instead of vanishing.)
  useBackHandler(() => {
    if (selectMode) { setSelectMode(false); setSelected([]); return true; }
    if (sortOpen) { setSortOpen(false); return true; }
    if (activeTab !== "Home") { setActiveTab("Home"); return true; }
    return false; // nothing left to close: app exits
  });

  // The full player is rendered on top while Home stays mounted underneath,
  // so the Playlist page keeps its state when you come back from the player.
  const playerOpen = showNowPlaying && !!currentSong;

  return (
    <>
      {/* ---------------------------------------------------------
          NOW PLAYING SCREEN (opens on CD double click)
         --------------------------------------------------------- */}
      {playerOpen && (
        <PlayerHost
          songs={playbackContext.type === "playlist" ? playbackContext.songs : sortedSongs}
          playlistName={playbackContext.type === "playlist" ? playbackContext.playlistName : "Home"}
          showQueue={playbackContext.type === "playlist"}
          initialIndex={Math.max(
            0,
            (playbackContext.type === "playlist" ? playbackContext.songs : sortedSongs).findIndex((s) => s.id === currentSong.id)
          )}
          currentSongId={currentSong.id}
          autoPlay={isPlaying}
          isShuffled={isShuffled}
          onShuffleChange={setIsShuffled}
          repeatMode={repeatMode}
          onRepeatModeChange={setRepeatMode}
          audioRef={audioRef}
          likedIds={likedIds}
          onToggleLike={toggleLike}
          onSeek={seekPlayback}
          onBack={() => setShowNowPlaying(false)}
          onSongChange={(song) => setCurrentSong(song)}
          onPlayingChange={(playing) => setIsPlaying(playing)}
        />
      )}

      {/* ---------------------------------------------------------
          MAIN LIST SCREEN
         --------------------------------------------------------- */}
      <main
        style={appBackgroundStyle}
        className={`relative h-dvh overflow-hidden text-white ${
          playerOpen ? "hidden" : ""
        }`}
      >
        {/* Expandable top navigation */}
        <TopNav activeTab={activeTab} onSelect={setActiveTab} resetKey={showNowPlaying} />

        {/* Scroll area reaches the bottom of the screen; pb-44 on the scroller lets the last song scroll above the CD */}
        <div className="mx-auto h-full w-full px-4 pb-0 pt-10 sm:px-6 lg:px-10">
          <section className="mx-auto flex h-full w-full max-w-7xl flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-44 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <header className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.25em] text-white/60">
                    Good evening,
                  </p>

                  <h1 className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl drop-shadow-md">
                    Suyash<span className="text-white/80">.</span>
                  </h1>

                  <p className="mt-2 text-sm text-white/70">
                    What's in your mind today?
                  </p>
                </div>

                <button
                  aria-label="Settings"
                  title="Settings"
                  onClick={() => setActiveTab("Settings")}
                  className="mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 text-white/90 transition hover:border-white/40 hover:bg-white/10 bg-white/5 backdrop-blur-md shadow-lg"
                >
                  <Icon name="settings" size={19} />
                </button>
              </header>

              {/* Search bar: always mounted, expands/collapses smoothly so the page never jumps */}
              <div
                aria-hidden={!searching}
                className={`grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  searching
                    ? "grid-rows-[1fr] opacity-100"
                    : "pointer-events-none grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="overflow-hidden">
                  <div className="flex items-center gap-2 pb-1 pt-6">
                    <div className="flex h-12 flex-1 items-center gap-3 rounded-full border border-white/20 bg-white/10 px-4 shadow-lg backdrop-blur-xl transition focus-within:border-white/50">
                      <Icon name="search" size={18} className="shrink-0 text-white/70" />
                      <input
                        ref={searchInputRef}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => e.key === "Escape" && closeSearch()}
                        tabIndex={searching ? 0 : -1}
                        placeholder="Search songs, artists, albums"
                        className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-white/50 outline-none"
                      />
                      {query && (
                        <button
                          onClick={() => {
                            setQuery("");
                            searchInputRef.current?.focus();
                          }}
                          tabIndex={searching ? 0 : -1}
                          aria-label="Clear search"
                          className="shrink-0 text-white/60 transition hover:text-white"
                        >
                          <Icon name="close" size={16} />
                        </button>
                      )}
                    </div>
                    <button
                      onClick={closeSearch}
                      tabIndex={searching ? 0 : -1}
                      className="h-12 shrink-0 rounded-full px-3 text-sm text-white/80 transition hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-8 flex items-center justify-between gap-3 border-y border-white/15 py-4">
                <div className="min-w-0">
                  <h2 className="text-sm font-medium drop-shadow-sm">
                    {searching && q
                      ? `${visibleSongs.length} ${visibleSongs.length === 1 ? "Result" : "Results"}`
                      : `${songs.length} Songs`}
                  </h2>

                  <p className="mt-1 text-[9px] tracking-[0.12em] text-white/60">
                    YOUR MUSIC COLLECTION
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {selectMode && selected.length > 0 && (
                    <button
                      onClick={deleteSelected}
                      aria-label="Remove selected songs from this view"
                      title="Delete selected"
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-red-400/60 text-red-400 bg-red-950/40 backdrop-blur-md shadow-lg"
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  )}

                  <button
                    onClick={() => {
                      setSelectMode((prev) => !prev);
                      setSelected([]);
                    }}
                    aria-label={selectMode ? "Cancel selection" : "Select songs"}
                    title={selectMode ? "Cancel selection" : "Select songs"}
                    className={`flex h-10 w-10 items-center justify-center rounded-full border transition backdrop-blur-md shadow-lg ${
                      selectMode
                        ? "border-white bg-white text-black"
                        : "border-white/20 text-white/90 hover:border-white/40 bg-white/5"
                    }`}
                  >
                    <Icon name={selectMode ? "close" : "check"} size={18} />
                  </button>

                  <div className="relative" ref={sortDropdownRef}>
                    <button
                      onClick={() => setSortOpen(!sortOpen)}
                      aria-label="Sort songs"
                      title="Sort songs"
                      className={`flex h-10 w-10 items-center justify-center rounded-full border transition backdrop-blur-md shadow-lg ${
                        sortOpen
                          ? "border-white/40 bg-white/10"
                          : "border-white/20 bg-white/5 hover:border-white/40"
                      }`}
                    >
                      <Icon name="sort" size={19} className="text-white/90" />
                    </button>

                    {sortOpen && (
                      <div className="absolute right-0 top-12 z-50 w-32 overflow-hidden rounded-xl border border-white/20 bg-black/70 backdrop-blur-xl shadow-2xl">
                        <div className="flex flex-col py-1">
                          {sortOptions.map((option) => (
                            <button
                              key={option.value}
                              onClick={() => {
                                setSortBy(option.value);
                                setSortOpen(false);
                              }}
                              className={`px-3 py-2 text-left text-xs transition-colors hover:bg-white/20 ${
                                sortBy === option.value
                                  ? "text-white font-medium bg-white/10"
                                  : "text-white/70"
                              }`}
                            >
                              {option.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex gap-2 py-4">
                <button
                  onClick={startShuffle}
                  className={`flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full border text-xs sm:text-sm transition backdrop-blur-md shadow-lg ${
                    isShuffled
                      ? "border-white bg-white text-black"
                      : "border-white/20 text-white hover:bg-white/10 bg-white/5"
                  }`}
                >
                  <Icon name="shuffle" size={16} />
                  <span className="hidden sm:inline">Shuffle</span>
                </button>

                <button
                  onClick={playAll}
                  disabled={!songs.length}
                  className="flex h-11 flex-[1.5] items-center justify-center gap-1.5 rounded-full bg-white text-xs sm:text-sm font-medium text-black transition hover:bg-white/90 disabled:opacity-40 shadow-xl"
                >
                  <Icon name="play" size={16} />
                  Play all
                </button>

                <button
                  onClick={() => setViewMode((prev) => (prev === "list" ? "grid" : "list"))}
                  className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-white/20 text-white text-xs sm:text-sm transition hover:bg-white/10 bg-white/5 backdrop-blur-md shadow-lg"
                >
                  <Icon name={viewMode === "list" ? "grid" : "list"} size={16} />
                  {viewMode === "list" ? "Cover" : "Title"}
                </button>
              </div>

              <div className="pb-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-white/50">
                    All tracks
                  </p>

                  {selectMode && (
                    <button
                      onClick={() =>
                        setSelected(
                          selected.length === songs.length
                            ? []
                            : songs.map((song) => song.id)
                        )
                      }
                      className="text-xs text-white/80 transition hover:text-white"
                    >
                      {selected.length === songs.length ? "Deselect all" : "Select all"}
                    </button>
                  )}
                </div>

                {libraryLoading ? (
                  <p className="rounded-2xl border border-white/10 bg-black/25 px-4 py-8 text-center text-sm text-white/65">Scanning music on this device…</p>
                ) : libraryError && songs.length === 0 ? (
                  <p className="rounded-2xl border border-red-300/20 bg-black/30 px-4 py-8 text-center text-sm text-white/75">{libraryError}</p>
                ) : songs.length === 0 ? (
                  <p className="rounded-2xl border border-white/10 bg-black/25 px-4 py-8 text-center text-sm text-white/65">No music files found. Allow audio access and try again.</p>
                ) : viewMode === "list" ? (
                  <div className="space-y-2">
                    {visibleSongs.slice(0, limit).map((song) => {
                      const isCurrent = currentSong?.id === song.id;
                      const isSelected = selected.includes(song.id);

                      return (
                        <div
                          key={song.id}
                          onClick={() => handleSongClick(song)}
                          onDoubleClick={() => openSong(song)}
                          className={`group flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-3 transition-colors duration-200 border ${
                            isSelected
                              ? "bg-white/20 border-white/30 backdrop-blur-md shadow-lg"
                              : isCurrent
                                ? "bg-white/15 border-white/25 backdrop-blur-md shadow-lg"
                                : "bg-black/25 border-transparent hover:bg-white/10 hover:border-white/10"
                          }`}
                        >
                          {selectMode ? (
                            <div
                              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                                isSelected
                                  ? "border-white bg-white text-black"
                                  : "border-white/30 text-transparent bg-black/30"
                              }`}
                            >
                              <Icon name="check" size={19} />
                            </div>
                          ) : (
                            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/20 bg-black/40 shadow-inner">
                              <SongArtwork
                                song={song}
                                alt=""
                                className="absolute inset-0 w-full h-full object-cover opacity-75"
                              />
                              <Icon
                                name="music"
                                size={19}
                                className="relative z-10 text-white/60 drop-shadow-md"
                              />

                              {isCurrent && isPlaying && (
                                <div className="absolute inset-0 z-20 flex items-center justify-center gap-1 bg-black/50">
                                  <span className="h-3 w-1 animate-pulse rounded-full bg-white" />
                                  <span className="h-5 w-1 animate-pulse rounded-full bg-white" />
                                  <span className="h-3 w-1 animate-pulse rounded-full bg-white" />
                                </div>
                              )}
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <p
                              className={`truncate text-[14px] font-medium drop-shadow-sm ${
                                isCurrent ? "text-white" : "text-white/90"
                              }`}
                            >
                              {song.title}
                            </p>

                            <p className="mt-0.5 truncate text-[12px] text-white/60">
                              {song.artist}
                            </p>
                          </div>

                          <span className="shrink-0 text-[11px] tabular-nums text-white/50">
                            {song.duration}
                          </span>

                          {!selectMode && (
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                toggleLike(song.id);
                              }}
                              aria-label={song.liked ? "Unlike song" : "Like song"}
                              className={`ml-2 shrink-0 p-1 transition ${
                                song.liked
                                  ? "text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]"
                                  : "text-white/30 hover:text-white/80"
                              }`}
                            >
                              <Icon
                                name="heart"
                                size={18}
                                className={song.liked ? "fill-white" : ""}
                              />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-4">
                    {visibleSongs.slice(0, limit).map((song) => {
                      const isCurrent = currentSong?.id === song.id;
                      const isSelected = selected.includes(song.id);

                      return (
                        <div
                          key={song.id}
                          onClick={() => handleSongClick(song)}
                          onDoubleClick={() => openSong(song)}
                          className={`relative aspect-square overflow-hidden rounded-2xl cursor-pointer transition-all duration-300 hover:scale-[1.03] hover:shadow-2xl shadow-lg ${
                            isSelected
                              ? "ring-2 ring-white ring-offset-2 ring-offset-black/50"
                              : isCurrent
                                ? "ring-2 ring-white/70 ring-offset-2 ring-offset-black/20"
                                : "border border-white/10"
                          }`}
                        >
                          <SongArtwork
                            song={song}
                            alt={song.title}
                            className="w-full h-full object-cover opacity-95"
                          />

                          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent p-3 flex flex-col justify-end">
                            <p className="truncate text-sm font-medium text-white drop-shadow-md">
                              {song.title}
                            </p>
                            <p className="truncate text-[11px] text-white/70 mt-0.5">
                              {song.artist}
                            </p>
                          </div>

                          {selectMode && (
                            <div
                              className={`absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full border transition-colors ${
                                isSelected
                                  ? "bg-white border-white"
                                  : "bg-black/40 border-white/40 backdrop-blur-md"
                              }`}
                            >
                              {isSelected && (
                                <Icon name="check" size={14} className="text-black" />
                              )}
                            </div>
                          )}

                          {!selectMode && isCurrent && isPlaying && (
                            <div className="absolute top-2 right-2 flex items-center justify-center gap-0.5 bg-black/60 px-2 py-1.5 rounded-full backdrop-blur-md border border-white/10 shadow-lg">
                              <span className="h-2.5 w-0.5 animate-pulse rounded-full bg-white" />
                              <span className="h-4 w-0.5 animate-pulse rounded-full bg-white" />
                              <span className="h-2.5 w-0.5 animate-pulse rounded-full bg-white" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {!libraryLoading && limit < visibleSongs.length && (
                  <div ref={sentinelRef} className="h-10" />
                )}

                {searching && q && visibleSongs.length === 0 && (
                  <p className="py-12 text-center text-sm text-white/50">
                    No results for "{query.trim()}"
                  </p>
                )}

                {songs.length === 0 && (
                  <p className="py-12 text-center text-sm text-white/50">
                    No songs in this sample library.
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Playlists page: slides up from the bottom when the nav "Playlists" button is pressed.
            z-40 keeps it under the floating CD (z-50) so the CD stays draggable on top. */}
        {activeTab === "Playlists" && (
          <Playlist
            songs={songs}
            currentSong={currentSong}
            isPlaying={isPlaying}
            onClose={() => setActiveTab("Home")}
            onPlaySong={startSong}
            onToggleSong={handlePlaylistSongClick}
            onOpenSong={openSong}
            onToggleLike={toggleLike}
          />
        )}

        {/* Folders page: same slide-up behavior as Playlists */}
        {activeTab === "Folders" && (
          <Folder
            songs={songs}
            currentSong={currentSong}
            isPlaying={isPlaying}
            onClose={() => setActiveTab("Home")}
            onPlaySong={startSong}
            onToggleSong={playSong}
            onOpenSong={openSong}
            onRenameSong={renameSong}
          />
        )}

        {/* Floating, Draggable CD (double click opens the music player) */}
        <div className="fixed inset-0 pointer-events-none z-50">
          <div
            ref={cdRef}
            className="absolute left-0 top-0 touch-none select-none will-change-transform pointer-events-auto cursor-grab active:cursor-grabbing"
            style={{ width: CD_SIZE, height: CD_SIZE }}
          >
            <div ref={cdScaleRef} className="relative h-full w-full">
              <button
                aria-label={`Play or pause ${currentSong?.title ?? "song"}`}
                title="Drag or throw it. Click to play/pause, double-click to open player"
                onClick={handleMiniPlayerClick}
                onDoubleClick={handleMiniPlayerDoubleClick}
                disabled={!currentSong}
                className="relative block h-full w-full rounded-full outline-none disabled:opacity-40"
                style={{
                  boxShadow:
                    "0 18px 40px rgba(0,0,0,0.55), 0 0 30px rgba(180,200,255,0.12)",
                }}
              >
                {/* Spinning layer: artwork + grooves */}
                <div
                  className="absolute inset-0 animate-spin overflow-hidden rounded-full"
                  style={{
                    animationDuration: "6s",
                    animationTimingFunction: "linear",
                    animationPlayState: isPlaying ? "running" : "paused",
                  }}
                >
                  {currentSong ? (
                    <SongArtwork
                      song={currentSong}
                      eager
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-zinc-700 to-zinc-900">
                      <Icon name="music" size={32} className="text-white/50" />
                    </div>
                  )}

                  {/* Fine data-track grooves */}
                  <div
                    className="absolute inset-0 rounded-full"
                    style={{
                      background:
                        "repeating-radial-gradient(circle at center, rgba(255,255,255,0) 0px, rgba(255,255,255,0) 2px, rgba(255,255,255,0.07) 3px)",
                    }}
                  />
                  <div className="absolute inset-0 rounded-full bg-black/20" />
                </div>

                {/* Static light reflections (don't spin, like a real disc) */}
                <div
                  className="pointer-events-none absolute inset-0 rounded-full mix-blend-screen"
                  style={{
                    background:
                      "conic-gradient(from 20deg, transparent 0deg, rgba(255,255,255,0.45) 25deg, transparent 70deg, rgba(120,200,255,0.25) 120deg, rgba(255,120,220,0.22) 150deg, transparent 200deg, rgba(255,255,255,0.4) 205deg, transparent 250deg, rgba(255,240,150,0.2) 300deg, transparent 340deg)",
                  }}
                />

                {/* Soft rim light instead of a hard border */}
                <div
                  className="pointer-events-none absolute inset-0 rounded-full"
                  style={{
                    boxShadow:
                      "inset 0 0 0 1px rgba(255,255,255,0.18), inset 0 0 12px rgba(255,255,255,0.12)",
                  }}
                />

                {/* Clear plastic hub ring */}
                <div className="pointer-events-none absolute inset-[31%] rounded-full border border-white/25 bg-white/10 backdrop-blur-[2px]" />

                {/* Center hole */}
                <div
                  className="pointer-events-none absolute inset-[42%] rounded-full"
                  style={{
                    background: "radial-gradient(circle, #0b0b0f 0%, #1a1a22 100%)",
                    boxShadow:
                      "inset 0 2px 5px rgba(0,0,0,0.9), 0 0 0 1px rgba(255,255,255,0.25)",
                  }}
                />
              </button>

              {/* Static playing indicator */}
              {isPlaying && (
                <span className="pointer-events-none absolute bottom-1.5 right-1.5 z-10 h-3 w-3 rounded-full bg-[#ff4d5e] shadow-[0_0_12px_rgba(255,77,94,0.9)]" />
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
};

export default Home;