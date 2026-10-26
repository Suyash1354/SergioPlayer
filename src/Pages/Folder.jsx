import React, {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import SongArtwork from "../components/SongArtwork";
import { scanDeviceMusic } from "../services/musicLibrary";
import { useBackHandler } from "../services/backNavigation";
import { useProgressiveList } from "../services/useProgressiveList";

// ---------------------------------------------------------
// Constants + helpers
// ---------------------------------------------------------
const countLabel = (n) => `${n} ${n === 1 ? "song" : "songs"}`;

// Call / voice recordings are saved with names like "+2012345678-2024...". Keep them out of the song list.
const isRecording = (song) =>
  /^\+\d/.test(String(song.displayName || "").trim()) ||
  /^\+\d/.test(String(song.title || "").trim());

// "scroll" instead of "fixed": identical look here, but far cheaper while the sheet slides.
const appBackgroundStyle = {
  backgroundImage: "url('/Bg.webp')",
  backgroundSize: "cover",
  backgroundPosition: "center",
  backgroundAttachment: "scroll",
  backgroundColor: "#000",
};

// Only used by the manual "Rescan" button (Home already scans once on start-up).
const normalizeSong = (song) => {
  const totalSeconds = Math.floor(Number(song.durationMs || 0) / 1000);
  return {
    ...song,
    id: String(song.id),
    title: song.title || song.displayName || "Unknown title",
    artist: song.artist || "Unknown artist",
    album: song.album || "Unknown album",
    duration: `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`,
    cover: song.cover || "",
  };
};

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
    chevronRight: <path d="m9 6 6 6-6 6" />,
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
    folder: (
      <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H10l2 2h7.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5Z" />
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
const FolderTile = ({ size = "h-14 w-14", iconSize = 26, rounded = "rounded-2xl" }) => (
  <div
    className={`flex ${size} shrink-0 items-center justify-center ${rounded} bg-gradient-to-br from-amber-400 to-orange-600 text-white shadow-lg`}
  >
    <Icon name="folder" size={iconSize} />
  </div>
);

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
// Folder page
// ---------------------------------------------------------
const Folder = ({
  songs = [],
  currentSong = null,
  isPlaying = false,
  onClose = () => {},
  onPlaySong = () => {}, // always starts the song
  onToggleSong = () => {}, // play / pause toggle (row click)
  onOpenSong = () => {}, // open full player (double click)
  onRenameSong = () => {}, // (id, newTitle)
}) => {
  // Home already scanned the device, so we reuse its songs: opening this page is instant.
  const [rescanned, setRescanned] = useState(null);
  const deviceSongs = rescanned ?? songs;
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const [activeId, setActiveId] = useState(null); // null = folder list
  const [menuOpen, setMenuOpen] = useState(false);
  const [removeMode, setRemoveMode] = useState(false);
  const [removeSel, setRemoveSel] = useState([]);
  const [addOpen, setAddOpen] = useState(false);
  const [addSel, setAddSel] = useState([]);
  const [nameModal, setNameModal] = useState(null); // { kind, id, value }
  const [songMenu, setSongMenu] = useState(null); // song object

  const sheetRef = useRef(null);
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
      }
    );
    tweenRef.current = tween;
    return () => tween.kill();
  }, []);

  const close = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    tweenRef.current?.timeScale(1.1).reverse();
  };

  // Manual re-scan of the Android music library
  const rescan = () => {
    setScanning(true);
    setScanError("");
    scanDeviceMusic()
      .then((response) => {
        // Accept either the current array response or the older { songs } response.
        const rawSongs = Array.isArray(response)
          ? response
          : Array.isArray(response?.songs)
            ? response.songs
            : [];
        setRescanned(rawSongs.map(normalizeSong).filter((song) => !isRecording(song)));
      })
      .catch((error) =>
        setScanError(
          error?.message ||
            "Couldn't scan audio. Check the Android music permission and try again."
        )
      )
      .finally(() => setScanning(false));
  };

  // Android folders are derived from the actual paths returned by MediaStore.
  const folders = useMemo(() => {
    const grouped = new Map();

    deviceSongs.forEach((song) => {
      const path = song.folderPath || "Other";
      if (!grouped.has(path)) {
        grouped.set(path, {
          id: path,
          name: song.folderName || path.split("/").filter(Boolean).pop() || "Other",
          path,
          songIds: [],
        });
      }
      grouped.get(path).songIds.push(song.id);
    });

    return [...grouped.values()].sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [deviceSongs]);

  // ---- derived data ----
  const songById = useMemo(
    () => new Map(deviceSongs.map((song) => [song.id, song])),
    [deviceSongs]
  );
  const active = folders.find((folder) => folder.id === activeId) || null;
  const activeSongs = active
    ? active.songIds.map((id) => songById.get(id)).filter(Boolean)
    : [];
  const availableToAdd = [];
  const countFor = (folder) => folder.songIds.filter((id) => songById.has(id)).length;

  // Mount long song lists in chunks so opening a folder stays instant
  const { limit, sentinelRef } = useProgressiveList(
    activeSongs.length,
    activeId || "list"
  );

  // ---- navigation ----
  const resetModes = () => {
    setMenuOpen(false);
    setRemoveMode(false);
    setRemoveSel([]);
    setAddOpen(false);
    setAddSel([]);
    setSongMenu(null);
  };

  const openFolder = (id) => {
    resetModes();
    setActiveId(id);
  };

  const goBack = () => {
    resetModes();
    setActiveId(null);
  };

  // ---- name modal (create folder / rename folder / rename song) ----
  const openCreate = () =>
    setNameModal({ kind: "createFolder", id: null, value: "" });

  const openRenameFolder = () => {
    if (!active) return;
    setMenuOpen(false);
    setNameModal({ kind: "renameFolder", id: active.id, value: active.name });
  };

  const openRenameSong = (song) => {
    setSongMenu(null);
    setNameModal({ kind: "renameSong", id: song.id, value: song.title });
  };

  const saveName = () => {
    if (!nameModal) return;
    const value = nameModal.value.trim();

    if (nameModal.kind === "renameSong") {
      if (value) onRenameSong(nameModal.id, value);
      setNameModal(null);
      return;
    }

    const name = value || "New folder";

    if (nameModal.kind === "createFolder") {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setFolders((prev) => [...prev, { id, name, songIds: [] }]);
      setNameModal(null);
      // jump into the new folder and offer to add songs
      resetModes();
      setActiveId(id);
      setAddOpen(true);
    } else {
      setFolders((prev) =>
        prev.map((f) => (f.id === nameModal.id ? { ...f, name } : f))
      );
      setNameModal(null);
    }
  };

  const deleteFolder = () => {
    if (!active) return;
    setMenuOpen(false);
    if (!window.confirm(`Delete folder "${active.name}"? Your songs are not deleted.`))
      return;
    setFolders((prev) => prev.filter((f) => f.id !== active.id));
    goBack();
  };

  // ---- add / remove songs ----
  const toggleIn = (setter, id) =>
    setter((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );

  const confirmAdd = () => {
    if (!active) return;
    setFolders((prev) =>
      prev.map((f) =>
        f.id === active.id
          ? {
              ...f,
              songIds: [
                ...f.songIds,
                ...addSel.filter((id) => !f.songIds.includes(id)),
              ],
            }
          : f
      )
    );
    setAddOpen(false);
    setAddSel([]);
  };

  const removeFromFolder = (ids) => {
    if (!active) return;
    setFolders((prev) =>
      prev.map((f) =>
        f.id === active.id
          ? { ...f, songIds: f.songIds.filter((id) => !ids.includes(id)) }
          : f
      )
    );
  };

  const confirmRemove = () => {
    removeFromFolder(removeSel);
    setRemoveMode(false);
    setRemoveSel([]);
  };

  // Android Back: close the innermost thing first, then slide the sheet away.
  // (The folder modals/menus are switched off with `false &&` above, so they are not
  // part of the Back chain. Add them here again if you turn them back on.)
  useBackHandler(() => {
    if (active) { goBack(); return true; }
    close();
    return true;
  });

  // ---- playback shortcuts ----
  const playFirst = () => {
    if (activeSongs.length) onPlaySong(activeSongs[0]);
  };

  const playRandom = () => {
    if (!activeSongs.length) return;
    onPlaySong(activeSongs[Math.floor(Math.random() * activeSongs.length)]);
  };

  const modalTitle = {
    createFolder: "New folder",
    renameFolder: "Rename folder",
    renameSong: "Rename song",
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
            aria-label={active ? "Back to folders" : "Close folders"}
            className="flex h-10 w-10 items-center justify-start text-white/90 transition hover:text-white active:scale-95"
          >
            <Icon name={active ? "back" : "chevronDown"} size={26} />
          </button>

          <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-white/60">
            {active ? "Folder" : "Your library"}
          </p>

          {/* Right side: three-dot menu (inside a folder) */}
          <div className="relative flex h-10 min-w-10 items-center justify-end">
            {false && active && !removeMode && (
              <>
                <button
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-label="Folder options"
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
                    <div className="absolute right-0 top-12 z-30 w-52 overflow-hidden rounded-2xl border border-white/20 bg-black/80 py-1 shadow-2xl">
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
                          label: "Select & remove",
                          icon: "removeSong",
                          disabled: activeSongs.length === 0,
                          onClick: () => {
                            setMenuOpen(false);
                            setRemoveSel([]);
                            setRemoveMode(true);
                          },
                        },
                        { label: "Rename folder", icon: "edit", onClick: openRenameFolder },
                        {
                          label: "Delete folder",
                          icon: "trash",
                          danger: true,
                          onClick: deleteFolder,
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

            {false && active && removeMode && (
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
            // ============ FOLDER LIST ============
            <>
              <div className="mt-6 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="text-4xl font-semibold tracking-tight drop-shadow-md sm:text-5xl">
                    Folders
                  </h1>
                  <p className="mt-2 text-sm text-white/70">
                    {folders.length} {folders.length === 1 ? "folder" : "folders"}
                  </p>
                </div>

                <button
                  onClick={rescan}
                  disabled={scanning}
                  className="flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 text-xs text-white shadow-lg transition hover:bg-white/15 active:scale-95 disabled:opacity-50"
                >
                  <Icon name="music" size={16} />
                  {scanning ? "Scanning…" : "Rescan"}
                </button>
              </div>

              {folders.length > 0 ? (
                <div className="mt-8 space-y-2">
                  {folders.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => openFolder(f.id)}
                      className="group flex w-full items-center gap-4 rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-left transition hover:bg-white/10 active:scale-[0.99]"
                    >
                      <FolderTile />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium">{f.name}</p>
                        <p className="mt-0.5 truncate text-[12px] text-white/55">
                          {countLabel(countFor(f))}
                        </p>
                      </div>
                      <Icon
                        name="chevronRight"
                        size={20}
                        className="shrink-0 text-white/40 transition group-hover:text-white/80"
                      />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="mt-8 flex flex-col items-center gap-4 rounded-2xl border border-dashed border-white/20 bg-black/20 px-6 py-12 text-center">
                  <FolderTile size="h-16 w-16" iconSize={30} rounded="rounded-3xl" />
                  <p className="text-sm text-white/60">
                    {scanning
                      ? "Scanning your device for music folders…"
                      : scanError
                        ? scanError
                        : "No music folders with audio were found on this device."}
                  </p>
                  {scanError && (
                    <button
                      onClick={rescan}
                      className="rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black"
                    >
                      Try again
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            // ============ OPEN FOLDER ============
            <>
              <div className="flex flex-col items-center pt-6 text-center">
                <button
                  onClick={openRenameFolder}
                  aria-label="Rename folder"
                  className="relative transition active:scale-[0.98]"
                >
                  <FolderTile
                    size="h-36 w-36"
                    iconSize={64}
                    rounded="rounded-3xl"
                  />
                  <span className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/55">
                    <Icon name="edit" size={16} />
                  </span>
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
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-white/50">
                    Songs
                  </p>
                  {removeMode && (
                    <button
                      onClick={() =>
                        setRemoveSel(
                          removeSel.length === activeSongs.length
                            ? []
                            : activeSongs.map((s) => s.id)
                        )
                      }
                      className="text-xs text-white/80 transition hover:text-white"
                    >
                      {removeSel.length === activeSongs.length
                        ? "Deselect all"
                        : "Select all"}
                    </button>
                  )}
                </div>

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
                            : onToggleSong(song)
                        }
                        onDoubleClick={() => !removeMode && onOpenSong(song)}
                        trailing={
                          !removeMode ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSongMenu(song);
                              }}
                              aria-label={`Options for ${song.title}`}
                              className="ml-1 shrink-0 p-1 text-white/60 transition hover:text-white active:scale-90"
                            >
                              <Icon name="more" size={20} />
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
                    <p className="text-sm text-white/60">This folder is empty.</p>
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
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ---------------- ADD SONGS MODAL ---------------- */}
      {false && addOpen && active && (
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
                  Every song is already in this folder.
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
                {addSel.length ? `Add ${countLabel(addSel.length)}` : "Select songs"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- SONG OPTIONS ---------------- */}
      {false && songMenu && (
        <div
          className="absolute inset-0 z-30 flex items-end justify-center bg-black/60 sm:items-center sm:px-6"
          onClick={() => setSongMenu(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-t-3xl border border-white/15 bg-black/85 p-2 pb-4 shadow-2xl sm:rounded-3xl sm:pb-2"
          >
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/15">
                <SongArtwork
                  song={songMenu}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{songMenu.title}</p>
                <p className="truncate text-xs text-white/55">{songMenu.artist}</p>
              </div>
            </div>

            <div className="mx-2 border-t border-white/10" />

            <button
              onClick={() => openRenameSong(songMenu)}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm text-white/90 transition hover:bg-white/10"
            >
              <Icon name="edit" size={18} />
              Rename song
            </button>
            <button
              onClick={() => {
                removeFromFolder([songMenu.id]);
                setSongMenu(null);
              }}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm text-red-400 transition hover:bg-white/10"
            >
              <Icon name="trash" size={18} />
              Remove from folder
            </button>
          </div>
        </div>
      )}

      {/* ---------------- NAME MODAL (new folder / rename folder / rename song) ---------------- */}
      {false && nameModal && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 px-6"
          onClick={() => setNameModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-white/15 bg-black/80 p-6 shadow-2xl"
          >
            <h3 className="text-center text-sm font-semibold">
              {modalTitle[nameModal.kind]}
            </h3>

            {nameModal.kind !== "renameSong" && (
              <div className="mt-5 flex justify-center">
                <FolderTile size="h-20 w-20" iconSize={36} rounded="rounded-3xl" />
              </div>
            )}

            <input
              value={nameModal.value}
              onChange={(e) =>
                setNameModal((prev) => ({ ...prev, value: e.target.value }))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") saveName();
                if (e.key === "Escape") setNameModal(null);
              }}
              placeholder={
                nameModal.kind === "renameSong" ? "Song name" : "Folder name"
              }
              maxLength={nameModal.kind === "renameSong" ? 60 : 30}
              autoFocus
              className="mt-5 w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white placeholder-white/40 outline-none transition focus:border-white/50"
            />

            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setNameModal(null)}
                className="h-11 flex-1 rounded-full border border-white/20 bg-white/5 text-sm text-white/90 transition hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                onClick={saveName}
                disabled={nameModal.kind === "renameSong" && !nameModal.value.trim()}
                className="h-11 flex-1 rounded-full bg-white text-sm font-medium text-black shadow-xl transition hover:bg-white/90 disabled:opacity-40"
              >
                {nameModal.kind === "createFolder" ? "Create" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Folder;