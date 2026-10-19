import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import MusicPlayer from "./MusicPlayer";
import Playlist from "./Playlist";
import Folder from "./Folder";

const initialSongs = [
  { id: 1, title: "flower petals", artist: "Blatant Vision Studio", duration: "3:26", album: "flower petals", date: 6, cover: "https://picsum.photos/seed/song1/400/400" },
  { id: 2, title: "After Dark", artist: "Mr.Kitty", duration: "4:17", album: "After Dark", date: 5, cover: "https://picsum.photos/seed/song2/400/400" },
  { id: 3, title: "Die For You", artist: "The Weeknd", duration: "4:20", album: "Starboy", date: 4, cover: "https://picsum.photos/seed/song3/400/400" },
  { id: 4, title: "Sweater Weather", artist: "The Neighbourhood", duration: "4:00", album: "I Love You.", date: 3, cover: "https://picsum.photos/seed/song4/400/400" },
  { id: 5, title: "Night Changes", artist: "One Direction", duration: "3:46", album: "FOUR", date: 2, cover: "https://picsum.photos/seed/song5/400/400" },
  { id: 6, title: "505", artist: "Arctic Monkeys", duration: "4:13", album: "Favourite Worst Nightmare", date: 1, cover: "https://picsum.photos/seed/song6/400/400" },
  { id: 7, title: "I Wanna Be Yours", artist: "Arctic Monkeys", duration: "3:04", album: "AM", date: 0, cover: "https://picsum.photos/seed/song7/400/400" },
];

const CD_SIZE = 128;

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
const appBackgroundStyle = {
  backgroundImage: "url('/Bg.png')",
  backgroundSize: "cover",
  backgroundPosition: "center",
  backgroundAttachment: "fixed",
  backgroundColor: "#000",
};

const sortOptions = [
  { value: "date", label: "Date added" },
  { value: "title", label: "Title" },
  { value: "artist", label: "Artist" },
  { value: "album", label: "Album" },
  { value: "duration", label: "Duration" },
];

const Home = () => {
  const [songs, setSongs] = useState(initialSongs);
  const [currentSong, setCurrentSong] = useState(initialSongs[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);
  const [sortBy, setSortBy] = useState("date");
  const [sortOpen, setSortOpen] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState([]);
  const [menuExpanded, setMenuExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState("Home");
  const [showNowPlaying, setShowNowPlaying] = useState(false);
  const [viewMode, setViewMode] = useState("list");
  const [query, setQuery] = useState("");

  const clickTimer = useRef(null);
  const navContainerRef = useRef(null);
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

  // GSAP animation for top slide-down navigation
  useEffect(() => {
    if (!navContainerRef.current) return;

    if (menuExpanded) {
      gsap.to(navContainerRef.current, {
        y: 0,
        duration: 0.6,
        ease: "power4.out",
      });
    } else {
      gsap.to(navContainerRef.current, {
        y: "-100%",
        duration: 0.5,
        ease: "power4.inOut",
      });
    }
  }, [menuExpanded, showNowPlaying]);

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

  const sortedSongs = [...songs].sort((a, b) => {
    if (sortBy === "title") return a.title.localeCompare(b.title);
    if (sortBy === "artist") return a.artist.localeCompare(b.artist);
    if (sortBy === "album") return a.album.localeCompare(b.album);
    if (sortBy === "duration") {
      const seconds = (time) => {
        const [min, sec] = time.split(":").map(Number);
        return min * 60 + sec;
      };
      return seconds(a.duration) - seconds(b.duration);
    }
    return b.date - a.date;
  });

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

  // Like / unlike (shared by the song list and the Liked Songs folder)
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

  const playSong = (song) => {
    if (selectMode) {
      toggleSelected(song.id);
      return;
    }

    if (currentSong?.id === song.id) {
      setIsPlaying((prev) => !prev);
    } else {
      setCurrentSong(song);
      setIsPlaying(true);
    }
  };

  // Always start this song (used by Play / Shuffle inside playlists)
  const startSong = (song) => {
    if (!song) return;
    setCurrentSong(song);
    setIsPlaying(true);
  };

  const openSong = (song) => {
    if (selectMode) return;
    setCurrentSong(song);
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

    setIsShuffled(false);
    setCurrentSong(songs[0]);
    setIsPlaying(true);
  };

  // The full player is rendered on top while Home stays mounted underneath,
  // so the Playlist page keeps its state when you come back from the player.
  const playerOpen = showNowPlaying && !!currentSong;

  return (
    <>
      {/* ---------------------------------------------------------
          NOW PLAYING SCREEN (opens on CD double click)
         --------------------------------------------------------- */}
      {playerOpen && (
        <MusicPlayer
          songs={sortedSongs}
          initialIndex={Math.max(
            0,
            sortedSongs.findIndex((s) => s.id === currentSong.id)
          )}
          autoPlay={true}
          onBack={() => setShowNowPlaying(false)}
          onSongChange={(song) => setCurrentSong(song)}
          onPlayingChange={(playing) => setIsPlaying(playing)}
        />
      )}

      {/* ---------------------------------------------------------
          MAIN LIST SCREEN
         --------------------------------------------------------- */}
      <main
        className={`relative h-dvh overflow-hidden text-white ${
          playerOpen ? "hidden" : ""
        }`}
        style={appBackgroundStyle}
      >
        {/* GSAP Expandable Top Navigation Fixed */}
        <div className="fixed left-0 right-0 top-0 z-[9999] pointer-events-none">
          <div
            ref={navContainerRef}
            className="relative flex w-full flex-col rounded-b-3xl bg-white/80 backdrop-blur-xl px-6 py-2 shadow-xl pointer-events-auto -translate-y-full border-b border-white/20"
          >
            <div className="flex w-full items-center justify-around">
              {[
                { label: "Search", icon: "search" },
                { label: "Playlists", icon: "playlist" },
                { label: "Folders", icon: "folder" },
                { label: "Wrapped", icon: "chart" },
              ].map((item) => {
                const active = activeTab === item.label;
                return (
                  <button
                    key={item.label}
                    onClick={() => {
                      setActiveTab(item.label);
                      setMenuExpanded(false);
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
              onClick={() => setMenuExpanded((prev) => !prev)}
              aria-label={menuExpanded ? "Close menu" : "Open menu"}
              aria-expanded={menuExpanded}
              className="absolute -bottom-3 left-1/2 h-3 w-16 -translate-x-1/2 cursor-pointer rounded-b-full bg-white/90 backdrop-blur-md shadow-md transition-colors hover:bg-white"
            />
          </div>
        </div>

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
                      : `${songs.length === initialSongs.length ? 405 : songs.length} Songs`}
                  </h2>

                  <p className="mt-1 text-[9px] tracking-[0.12em] text-white/60">
                    YOUR MUSIC COLLECTION
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {selectMode && selected.length > 0 && (
                    <button
                      onClick={deleteSelected}
                      aria-label="Delete selected sample songs"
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

                {viewMode === "list" ? (
                  <div className="space-y-2">
                    {visibleSongs.map((song) => {
                      const isCurrent = currentSong?.id === song.id;
                      const isSelected = selected.includes(song.id);

                      return (
                        <div
                          key={song.id}
                          onClick={() => playSong(song)}
                          onDoubleClick={() => openSong(song)}
                          className={`group flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-3 transition-all duration-200 border ${
                            isSelected
                              ? "bg-white/20 border-white/30 backdrop-blur-md shadow-lg"
                              : isCurrent
                                ? "bg-white/15 border-white/25 backdrop-blur-md shadow-lg"
                                : "bg-black/20 border-transparent hover:bg-white/10 hover:border-white/10 backdrop-blur-sm"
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
                              <img
                                src={song.cover}
                                alt=""
                                className="absolute inset-0 w-full h-full object-cover opacity-60 mix-blend-luminosity"
                              />
                              <Icon
                                name="music"
                                size={19}
                                className="relative z-10 text-white/60 drop-shadow-md"
                              />

                              {isCurrent && isPlaying && (
                                <div className="absolute inset-0 z-20 flex items-center justify-center gap-1 bg-black/50 backdrop-blur-sm">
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
                    {visibleSongs.map((song) => {
                      const isCurrent = currentSong?.id === song.id;
                      const isSelected = selected.includes(song.id);

                      return (
                        <div
                          key={song.id}
                          onClick={() => playSong(song)}
                          onDoubleClick={() => openSong(song)}
                          className={`relative aspect-square overflow-hidden rounded-2xl cursor-pointer transition-all duration-300 hover:scale-[1.03] hover:shadow-2xl shadow-lg ${
                            isSelected
                              ? "ring-2 ring-white ring-offset-2 ring-offset-black/50"
                              : isCurrent
                                ? "ring-2 ring-white/70 ring-offset-2 ring-offset-black/20"
                                : "border border-white/10"
                          }`}
                        >
                          <img
                            src={song.cover}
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
            onToggleSong={playSong}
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
                  {currentSong?.cover ? (
                    <img
                      src={currentSong.cover}
                      alt=""
                      draggable={false}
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