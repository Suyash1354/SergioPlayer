import SongArtwork from "../components/SongArtwork";
import { useBackHandler } from "../services/backNavigation";
import { useProgressiveList } from "../services/useProgressiveList";

import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import gsap from "gsap";

// ---------------------------------------------------------
// Constants + helpers
// ---------------------------------------------------------
const STORAGE_KEY = "music-player:playlists";
const LIKED_ID = "__liked__";

// Same background as Home / MusicPlayer.
// "scroll" instead of "fixed": identical look here, but far cheaper while the sheet slides.
const appBackgroundStyle = {
  backgroundImage: "url('/Bg.webp')",
  backgroundSize: "cover",
  backgroundPosition: "center",
  backgroundAttachment: "scroll",
  backgroundColor: "#000",
};

// Soft colour glows behind the glass default covers
const glowTints = [
  "bg-orange-400/45",
  "bg-violet-400/45",
  "bg-emerald-400/45",
  "bg-sky-400/45",
  "bg-fuchsia-400/45",
  "bg-amber-300/45",
];

const glowFor = (id = "") => {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return glowTints[sum % glowTints.length];
};

const loadPlaylists = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore (private mode, bad JSON, ...)
  }
  return [];
};

// Center-crop + shrink the chosen image so it stays small in localStorage
const fileToCover = (file, size = 480) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

const countLabel = (n) => `${n} ${n === 1 ? "song" : "songs"}`;

// ---------------------------------------------------------
// Icons
// ---------------------------------------------------------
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
    chevronDown: <path d="m5 9 7 7 7-7" />,
    back: <path d="m15 18-6-6 6-6" />,
    more: (
      <>
        <circle cx="5" cy="12" r="1.3" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
        <circle cx="19" cy="12" r="1.3" fill="currentColor" stroke="none" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    check: <path d="m5 12 4 4L19 6" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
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
    camera: (
      <>
        <path d="M4 8h3l1.5-2h7L17 8h3v11H4Z" />
        <circle cx="12" cy="13" r="3.5" />
      </>
    ),
    edit: <path d="M4 20h4L19 9l-4-4L4 16Zm9.5-13.5 4 4" />,
    addSong: (
      <>
        <path d="M4 7h10M4 12h7M4 17h7" />
        <path d="M17 12v8M13 16h8" />
      </>
    ),
    removeSong: (
      <>
        <path d="M4 7h10M4 12h7M4 17h7" />
        <path d="M13 16h8" />
      </>
    ),
  };

  return <svg {...common}>{paths[name] || paths.music}</svg>;
}

// ---------------------------------------------------------
// Small reusable pieces
// ---------------------------------------------------------

// Glassmorphism default cover: frosted pane, glossy highlight, soft colour glow
const GlassCover = ({
  glow = "bg-sky-400/45",
  icon = "music",
  iconSize = 30,
  filled = false,
}) => (
  <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.5),inset_0_0_0_1px_rgba(255,255,255,0.2)]">
    <span
      className={`absolute -left-[18%] -top-[18%] h-[65%] w-[65%] rounded-full blur-2xl ${glow}`}
    />
    <span className="absolute -bottom-[22%] -right-[18%] h-[60%] w-[60%] rounded-full bg-white/25 blur-2xl" />
    <span className="absolute inset-0 bg-gradient-to-br from-white/35 via-white/5 to-transparent" />
    <span className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/15 to-transparent" />
    <Icon
      name={icon}
      size={iconSize}
      className={`relative text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)] ${
        filled ? "fill-current" : ""
      }`}
    />
  </div>
);

const PlaylistCover = ({ playlist, iconSize = 30 }) => {
  if (playlist.id === LIKED_ID) {
    return (
      <GlassCover
        glow="bg-pink-500/60"
        icon="heart"
        iconSize={iconSize}
        filled
      />
    );
  }

  if (playlist.cover) {
    return (
      <img
        src={playlist.cover}
        alt=""
        draggable={false}
        className="h-full w-full object-cover"
      />
    );
  }

  return <GlassCover glow={glowFor(playlist.id)} iconSize={iconSize} />;
};

const SongRow = ({
  song,
  isCurrent,
  isPlaying,
  selecting = false,
  selected = false,
  onClick,
  onDoubleClick,
  trailing = null,
}) => (
  <div
    onClick={onClick}
    onDoubleClick={onDoubleClick}
    className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-3 py-3 transition-colors duration-200 ${
      selected
        ? "border-white/30 bg-white/20"
        : isCurrent
          ? "border-white/25 bg-white/15"
          : "border-transparent bg-black/30 hover:border-white/10 hover:bg-white/10"
    }`}
  >
    {selecting && (
      <div
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
          selected
            ? "border-white bg-white text-black"
            : "border-white/40 text-transparent"
        }`}
      >
        <Icon name="check" size={14} />
      </div>
    )}

    <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black/40">
      <SongArtwork song={song} alt="" className="h-full w-full object-cover" />
      {isCurrent && isPlaying && (
        <div className="absolute inset-0 flex items-center justify-center gap-1 bg-black/50">
          <span className="h-3 w-1 animate-pulse rounded-full bg-white" />
          <span className="h-5 w-1 animate-pulse rounded-full bg-white" />
          <span className="h-3 w-1 animate-pulse rounded-full bg-white" />
        </div>
      )}
    </div>

    <div className="min-w-0 flex-1">
      <p className="truncate text-[14px] font-medium text-white drop-shadow-sm">
        {song.title}
      </p>
      <p className="mt-0.5 truncate text-[12px] text-white/60">{song.artist}</p>
    </div>

    <span className="shrink-0 text-[11px] tabular-nums text-white/50">
      {song.duration}
    </span>

    {trailing}
  </div>
);

// ---------------------------------------------------------
// Playlist page
// ---------------------------------------------------------
const Playlist = ({
  songs = [],
  currentSong = null,
  isPlaying = false,
  onClose = () => {},
  onPlaySong = () => {}, // always starts the song
  onToggleSong = () => {}, // play / pause toggle (row click)
  onOpenSong = () => {}, // open full player (double click)
  onToggleLike = () => {},
}) => {
  const [playlists, setPlaylists] = useState(loadPlaylists);
  const [activeId, setActiveId] = useState(null); // null = grid view
  const [menuOpen, setMenuOpen] = useState(false);
  const [removeMode, setRemoveMode] = useState(false);
  const [removeSel, setRemoveSel] = useState([]);
  const [addOpen, setAddOpen] = useState(false);
  const [addSel, setAddSel] = useState([]);
  const [editor, setEditor] = useState(null); // { mode, id, name, cover }

  const sheetRef = useRef(null);
  const fileRef = useRef(null);
  const tweenRef = useRef(null);
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // ---- slide up from the bottom (closing plays this exact animation in reverse) ----
  useLayoutEffect(() => {
    const tween = gsap.fromTo(
      sheetRef.current,
      { yPercent: 100 },
      {
        yPercent: 0,
        duration: 0.6,
        ease: "power3.out",
        force3D: true,
        onReverseComplete: () => onCloseRef.current(),
      },
    );
    tweenRef.current = tween;
    return () => tween.kill();
  }, []);

  const close = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    tweenRef.current?.timeScale(1.1).reverse();
  };

  // ---- persist playlists ----
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(playlists));
    } catch {
      // storage full / unavailable: playlists still work for this session
    }
  }, [playlists]);

  // ---- derived data ----
  const songById = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs]);
  const likedSongs = useMemo(() => songs.filter((s) => s.liked), [songs]);

  const likedFolder = {
    id: LIKED_ID,
    name: "Liked Songs",
    cover: null,
    special: true,
    songIds: likedSongs.map((s) => s.id),
  };

  const active =
    activeId === LIKED_ID
      ? likedFolder
      : playlists.find((p) => p.id === activeId) || null;

  const activeSongs = active
    ? active.songIds.map((id) => songById.get(id)).filter(Boolean)
    : [];

  // Mount long track lists in chunks so opening a playlist stays instant
  const { limit, sentinelRef } = useProgressiveList(
    activeSongs.length,
    activeId || "grid",
  );

  const availableToAdd =
    active && !active.special
      ? songs.filter((s) => !active.songIds.includes(s.id))
      : [];

  const countFor = (p) => p.songIds.filter((id) => songById.has(id)).length;

  // ---- navigation ----
  const resetModes = () => {
    setMenuOpen(false);
    setRemoveMode(false);
    setRemoveSel([]);
    setAddOpen(false);
    setAddSel([]);
  };

  const openPlaylist = (id) => {
    resetModes();
    setActiveId(id);
  };

  const goBack = () => {
    resetModes();
    setActiveId(null);
  };

  // ---- create / edit ----
  const openCreate = () =>
    setEditor({ mode: "create", id: null, name: "", cover: null });

  const openEdit = () => {
    if (!active || active.special) return;
    setMenuOpen(false);
    setEditor({
      mode: "edit",
      id: active.id,
      name: active.name,
      cover: active.cover,
    });
  };

  const onPickImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const cover = await fileToCover(file);
      setEditor((prev) => (prev ? { ...prev, cover } : prev));
    } catch {
      // ignore unreadable images
    }
  };

  const saveEditor = () => {
    if (!editor) return;
    const name = editor.name.trim() || "New playlist";

    if (editor.mode === "create") {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setPlaylists((prev) => [
        ...prev,
        { id, name, cover: editor.cover, songIds: [] },
      ]);
      setEditor(null);
      // jump straight into the new playlist and offer to add songs
      resetModes();
      setActiveId(id);
      setAddSel([]);
      setAddOpen(true);
    } else {
      setPlaylists((prev) =>
        prev.map((p) =>
          p.id === editor.id ? { ...p, name, cover: editor.cover } : p,
        ),
      );
      setEditor(null);
    }
  };

  const deletePlaylist = () => {
    if (!active || active.special) return;
    setMenuOpen(false);
    if (!window.confirm(`Delete "${active.name}"?`)) return;
    setPlaylists((prev) => prev.filter((p) => p.id !== active.id));
    goBack();
  };

  // ---- add / remove songs ----
  const toggleIn = (setter, id) =>
    setter((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const confirmAdd = () => {
    if (!active || active.special) return;
    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === active.id
          ? {
              ...p,
              songIds: [
                ...p.songIds,
                ...addSel.filter((id) => !p.songIds.includes(id)),
              ],
            }
          : p,
      ),
    );
    setAddOpen(false);
    setAddSel([]);
  };

  const confirmRemove = () => {
    if (!active || active.special) return;
    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === active.id
          ? { ...p, songIds: p.songIds.filter((id) => !removeSel.includes(id)) }
          : p,
      ),
    );
    setRemoveMode(false);
    setRemoveSel([]);
  };

  // Android Back: close the innermost thing first, then slide the sheet away.
  useBackHandler(() => {
    if (editor) { setEditor(null); return true; }
    if (addOpen) { setAddOpen(false); return true; }
    if (menuOpen) { setMenuOpen(false); return true; }
    if (removeMode) { setRemoveMode(false); setRemoveSel([]); return true; }
    if (active) { goBack(); return true; }
    close();
    return true;
  });

  // ---- playback shortcuts ----
  const playFirst = () => {
    if (activeSongs.length)
      onPlaySong(activeSongs[0], active.id, active.name, activeSongs, false);
  };

  const playRandom = () => {
    if (!activeSongs.length) return;
    onPlaySong(
      activeSongs[Math.floor(Math.random() * activeSongs.length)],
      active.id,
      active.name,
      activeSongs,
      true,
    );
  };

  // ---------------------------------------------------------
  // Render
  // ---------------------------------------------------------
  return (
    <div
      ref={sheetRef}
      style={appBackgroundStyle}
      className="fixed inset-0 z-40 overflow-hidden rounded-t-[32px] text-white shadow-[0_-10px_30px_rgba(0,0,0,0.5)] will-change-transform"
    >
      {/* Dark glass layers (no live blur: much smoother while sliding) */}
      <div className="pointer-events-none absolute inset-0 bg-black/50" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/30 via-black/10 to-black/60" />
      <div className="pointer-events-none absolute inset-0 rounded-t-[32px] shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]" />

      <div className="relative z-10 mx-auto flex h-full w-full max-w-7xl flex-col px-4 pt-10 sm:px-6 lg:px-10">
        {/* ---------------- HEADER ---------------- */}
        <header className="flex items-center justify-between">
          <button
            onClick={active ? goBack : close}
            aria-label={active ? "Back to playlists" : "Close playlists"}
            className="flex h-10 w-10 items-center justify-start text-white/90 transition hover:text-white active:scale-95"
          >
            <Icon name={active ? "back" : "chevronDown"} size={26} />
          </button>

          <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-white/60">
            {active ? "Playlist" : "Your library"}
          </p>

          {/* Right side: three-dot menu (only inside a user playlist) */}
          <div className="relative flex h-10 min-w-10 items-center justify-end">
            {active && !active.special && !removeMode && (
              <>
                <button
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-label="Playlist options"
                  aria-expanded={menuOpen}
                  className="flex h-10 w-10 items-center justify-end text-white/90 transition hover:text-white active:scale-95"
                >
                  <Icon name="more" size={24} />
                </button>

                {menuOpen && (
                  <>
                    <button
                      aria-label="Close menu"
                      className="fixed inset-0 z-20 cursor-default"
                      onClick={() => setMenuOpen(false)}
                    />
                    <div className="absolute right-0 top-12 z-30 w-48 overflow-hidden rounded-2xl border border-white/20 bg-black/80 py-1 shadow-2xl">
                      {[
                        {
                          label: "Add songs",
                          icon: "addSong",
                          onClick: () => {
                            setMenuOpen(false);
                            setAddSel([]);
                            setAddOpen(true);
                          },
                        },
                        {
                          label: "Remove songs",
                          icon: "removeSong",
                          disabled: activeSongs.length === 0,
                          onClick: () => {
                            setMenuOpen(false);
                            setRemoveSel([]);
                            setRemoveMode(true);
                          },
                        },
                        {
                          label: "Edit name & image",
                          icon: "edit",
                          onClick: openEdit,
                        },
                        {
                          label: "Delete playlist",
                          icon: "trash",
                          danger: true,
                          onClick: deletePlaylist,
                        },
                      ].map((item) => (
                        <button
                          key={item.label}
                          onClick={item.onClick}
                          disabled={item.disabled}
                          className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-[13px] transition-colors hover:bg-white/15 disabled:opacity-40 disabled:hover:bg-transparent ${
                            item.danger ? "text-red-400" : "text-white/90"
                          }`}
                        >
                          <Icon name={item.icon} size={17} />
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}

            {active && !active.special && removeMode && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setRemoveMode(false);
                    setRemoveSel([]);
                  }}
                  className="h-10 rounded-full border border-white/20 bg-white/5 px-4 text-xs text-white/90 transition hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmRemove}
                  disabled={removeSel.length === 0}
                  className="flex h-10 items-center gap-1.5 rounded-full border border-red-400/60 bg-red-950/40 px-4 text-xs text-red-300 transition disabled:opacity-40"
                >
                  <Icon name="trash" size={15} />
                  Remove{removeSel.length ? ` (${removeSel.length})` : ""}
                </button>
              </div>
            )}
          </div>
        </header>

        {/* ---------------- BODY (scrolls) ---------------- */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-44 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {!active ? (
            // ============ GRID VIEW (3 per row) ============
            <>
              <div className="mt-6">
                <h1 className="text-4xl font-semibold tracking-tight drop-shadow-md sm:text-5xl">
                  Playlists
                </h1>
                <p className="mt-2 text-sm text-white/70">
                  {playlists.length}{" "}
                  {playlists.length === 1 ? "playlist" : "playlists"}
                </p>
              </div>

              <div className="mt-8 grid grid-cols-3 gap-3 sm:gap-5">
                {/* Liked Songs folder (always first) */}
                <button
                  onClick={() => openPlaylist(LIKED_ID)}
                  className="group text-left"
                >
                  <div className="aspect-square overflow-hidden rounded-2xl border border-white/10 shadow-lg transition duration-300 group-hover:scale-[1.03] group-active:scale-95">
                    <PlaylistCover playlist={likedFolder} iconSize={34} />
                  </div>
                  <p className="mt-2 truncate text-[13px] font-medium">
                    Liked Songs
                  </p>
                  <p className="truncate text-[11px] text-white/55">
                    {countLabel(likedSongs.length)}
                  </p>
                </button>

                {playlists.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => openPlaylist(p.id)}
                    className="group text-left"
                  >
                    <div className="aspect-square overflow-hidden rounded-2xl border border-white/10 shadow-lg transition duration-300 group-hover:scale-[1.03] group-active:scale-95">
                      <PlaylistCover playlist={p} iconSize={34} />
                    </div>
                    <p className="mt-2 truncate text-[13px] font-medium">
                      {p.name}
                    </p>
                    <p className="truncate text-[11px] text-white/55">
                      {countLabel(countFor(p))}
                    </p>
                  </button>
                ))}

                {/* New playlist */}
                <button onClick={openCreate} className="group text-left">
                  <div className="flex aspect-square items-center justify-center rounded-2xl border border-dashed border-white/30 bg-white/5 text-white/80 transition duration-300 group-hover:scale-[1.03] group-hover:bg-white/10 group-active:scale-95">
                    <Icon name="plus" size={34} />
                  </div>
                  <p className="mt-2 truncate text-[13px] font-medium">
                    New playlist
                  </p>
                  <p className="truncate text-[11px] text-white/55">
                    Create one
                  </p>
                </button>
              </div>
            </>
          ) : (
            // ============ DETAIL VIEW ============
            <>
              <div className="flex flex-col items-center pt-6 text-center">
                <button
                  onClick={openEdit}
                  disabled={active.special}
                  aria-label={
                    active.special ? undefined : "Change image and name"
                  }
                  className="relative h-44 w-44 overflow-hidden rounded-3xl border border-white/15 shadow-[0_20px_40px_rgba(0,0,0,0.45)] transition active:scale-[0.98] disabled:cursor-default sm:h-52 sm:w-52"
                >
                  <PlaylistCover playlist={active} iconSize={48} />
                  {!active.special && (
                    <span className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/55">
                      <Icon name="camera" size={17} />
                    </span>
                  )}
                </button>

                <h1 className="mt-5 max-w-full truncate text-3xl font-semibold tracking-tight drop-shadow-md">
                  {active.name}
                </h1>
                <p className="mt-1 text-sm text-white/60">
                  {countLabel(activeSongs.length)}
                </p>

                <div className="mt-5 flex w-full max-w-sm gap-2">
                  <button
                    onClick={playRandom}
                    disabled={!activeSongs.length}
                    className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/5 text-sm text-white shadow-lg transition hover:bg-white/10 disabled:opacity-40"
                  >
                    <Icon name="shuffle" size={16} />
                    Shuffle
                  </button>
                  <button
                    onClick={playFirst}
                    disabled={!activeSongs.length}
                    className="flex h-11 flex-[1.3] items-center justify-center gap-1.5 rounded-full bg-white text-sm font-medium text-black shadow-xl transition hover:bg-white/90 disabled:opacity-40"
                  >
                    <Icon name="play" size={16} />
                    Play
                  </button>
                </div>
              </div>

              <div className="mt-8">
                <p className="mb-3 text-[10px] uppercase tracking-[0.22em] text-white/50">
                  {active.special ? "Songs you liked" : "Tracks"}
                </p>

                {activeSongs.length > 0 ? (
                  <div className="space-y-2">
                    {activeSongs.slice(0, limit).map((song) => (
                      <SongRow
                        key={song.id}
                        song={song}
                        isCurrent={currentSong?.id === song.id}
                        isPlaying={isPlaying}
                        selecting={removeMode}
                        selected={removeSel.includes(song.id)}
                        onClick={() =>
                          removeMode
                            ? toggleIn(setRemoveSel, song.id)
                            : onToggleSong(
                                song,
                                active.id,
                                active.name,
                                activeSongs,
                              )
                        }
                        onDoubleClick={() =>
                          !removeMode &&
                          onOpenSong(song, active.id, active.name, activeSongs)
                        }
                        trailing={
                          active.special ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleLike(song.id);
                              }}
                              aria-label="Unlike song"
                              className="ml-2 shrink-0 p-1 text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.8)] transition active:scale-90"
                            >
                              <Icon
                                name="heart"
                                size={18}
                                className="fill-white"
                              />
                            </button>
                          ) : null
                        }
                      />
                    ))}
                    {limit < activeSongs.length && (
                      <div ref={sentinelRef} className="h-10" />
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-white/20 bg-black/20 px-6 py-10 text-center">
                    <p className="text-sm text-white/60">
                      {active.special
                        ? "Tap the heart on any song to add it here."
                        : "This playlist is empty."}
                    </p>
                    {!active.special && (
                      <button
                        onClick={() => {
                          setAddSel([]);
                          setAddOpen(true);
                        }}
                        className="flex h-10 items-center gap-1.5 rounded-full bg-white px-5 text-sm font-medium text-black shadow-xl transition hover:bg-white/90"
                      >
                        <Icon name="plus" size={16} />
                        Add songs
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ---------------- ADD SONGS MODAL ---------------- */}
      {addOpen && active && !active.special && (
        <div
          className="absolute inset-0 z-30 flex items-end justify-center bg-black/60 sm:items-center sm:px-6"
          onClick={() => setAddOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[80dvh] w-full max-w-lg flex-col rounded-t-3xl border border-white/15 bg-black/85 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between px-5 pb-3 pt-5">
              <div>
                <h3 className="text-base font-semibold">Add songs</h3>
                <p className="mt-0.5 text-xs text-white/55">to {active.name}</p>
              </div>
              <button
                onClick={() => setAddOpen(false)}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white/80 transition hover:bg-white/10"
              >
                <Icon name="close" size={16} />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {availableToAdd.length === 0 ? (
                <p className="py-10 text-center text-sm text-white/55">
                  Every song is already in this playlist.
                </p>
              ) : (
                availableToAdd.map((song) => (
                  <SongRow
                    key={song.id}
                    song={song}
                    selecting
                    selected={addSel.includes(song.id)}
                    onClick={() => toggleIn(setAddSel, song.id)}
                  />
                ))
              )}
            </div>

            <div className="border-t border-white/10 p-4">
              <button
                onClick={confirmAdd}
                disabled={addSel.length === 0}
                className="h-11 w-full rounded-full bg-white text-sm font-medium text-black shadow-xl transition hover:bg-white/90 disabled:opacity-40"
              >
                {addSel.length
                  ? `Add ${countLabel(addSel.length)}`
                  : "Select songs"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- CREATE / EDIT MODAL ---------------- */}
      {editor && (
        <div
          className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 px-6"
          onClick={() => setEditor(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-white/15 bg-black/80 p-6 shadow-2xl"
          >
            <h3 className="text-center text-sm font-semibold">
              {editor.mode === "create" ? "New playlist" : "Edit playlist"}
            </h3>

            <button
              onClick={() => fileRef.current?.click()}
              aria-label="Choose an image"
              className="relative mx-auto mt-5 block h-40 w-40 overflow-hidden rounded-2xl border border-white/15 shadow-lg transition active:scale-[0.98]"
            >
              {editor.cover ? (
                <img
                  src={editor.cover}
                  alt=""
                  draggable={false}
                  className="h-full w-full object-cover"
                />
              ) : (
                <GlassCover glow={glowFor(editor.id || "new")} iconSize={40} />
              )}
              <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/55">
                <Icon name="camera" size={16} />
              </span>
            </button>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={onPickImage}
            />

            {editor.cover && (
              <button
                onClick={() => setEditor((prev) => ({ ...prev, cover: null }))}
                className="mx-auto mt-2 block text-xs text-white/60 transition hover:text-white"
              >
                Remove image
              </button>
            )}

            <input
              value={editor.name}
              onChange={(e) =>
                setEditor((prev) => ({ ...prev, name: e.target.value }))
              }
              onKeyDown={(e) => e.key === "Enter" && saveEditor()}
              placeholder="Playlist name"
              maxLength={30}
              autoFocus
              className="mt-5 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white placeholder-white/40 outline-none transition focus:border-white/50"
            />

            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setEditor(null)}
                className="h-11 flex-1 rounded-full border border-white/20 bg-white/5 text-sm text-white/90 transition hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                onClick={saveEditor}
                className="h-11 flex-1 rounded-full bg-white text-sm font-medium text-black shadow-xl transition hover:bg-white/90"
              >
                {editor.mode === "create" ? "Create" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Playlist;