import EditMenu from "./components/EditMenu";
import ShaderBackground from "./components/ShaderBackground";
import { parseBackgroundCss } from "./backgrounds";
import { panelSync } from "./panelSync";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Edit3,
  Grip,
  Layers3,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Monitor,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
  Trash2,
  X,
  AlertCircle,
  Undo2,
  Redo2,
  LockKeyhole,
  LockKeyholeOpen,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronsLeft,
  SquareDashed,
  SquareSlash,
  Pin,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { listen } from "@tauri-apps/api/event";
import { api, desktop, type AppWindow } from "./api";
import { useApplications } from "./applications";
import { OPEN_SETTINGS, type SettingsSection } from "./settingsEvents";
import PermissionPrompt from "./components/PermissionPrompt";
import { APP_VERSION, APP_VERSION_LABEL } from "./version";
import {
  id,
  addWidget,
  initialConfig,
  migrateConfig,
  newProfile,
  type Config,
  type DeckButton,
  type Page,
  type GridRect,
} from "./model";
import { Icon, icons, iconLabels } from "./components/Icon";
import Dialog from "./components/Dialog";
import ButtonEditor from "./components/ButtonEditor";
import Settings from "./components/Settings";
import QuickGuide from "./components/QuickGuide";
import FitLayoutDialog from "./components/FitLayoutDialog";
import { WidgetPicker, widgetCatalog } from "./components/Widgets";
import { ClosePrompt, SystemActions } from "./components/SystemActions";
import GameModeButton from "./components/GameModeButton";
import { useDevices } from "./devices";
import TitleBar, { WindowDragRegion } from "./components/TitleBar";
import UpdateNotice from "./components/UpdateNotice";
import Select from "./components/Select";
import DeckCanvas from "./components/DeckCanvas";
import {
  resolveLayout,
  free,
  layoutColumns,
  resizeShortcut,
  gridRowsChoices,
  formatCells,
  type Layout,
} from "./layout";
import {
  beginEdit,
  edit,
  undo,
  redo,
  mergeEdit,
  same,
  toggleLock,
  type EditSession,
} from "./editing";
import { appearanceStyle, AppearanceContext } from "./appearance";
import CopyItemDialog from "./components/CopyItemDialog";
import { duplicateProfile, moveProfile } from "./profiles";
import {
  cancelWidgetPlacements,
  pendingWidgetPlacements,
} from "./widgetPlacement";

type Modal =
  | { type: "button"; button?: DeckButton; slot?: GridRect }
  | { type: "settings"; section?: SettingsSection }
  | { type: "widgets" }
  | { type: "fit" }
  | { type: "copy"; itemId: string }
  | { type: "copyButtons"; ids: string[] }
  | {
      type: "name";
      entity: "profile" | "page";
      rename?: boolean;
      duplicate?: boolean;
    }
  | {
      type: "delete";
      entity: "button" | "profile" | "page";
      button?: DeckButton;
    }
  | null;
type Menu = {
  x: number;
  y: number;
  button?: DeckButton;
  scope?: "profile" | "page";
} | null;
export default function App() {
  const [previewAppearance, setPreviewAppearance] = useState<
    Config["appearance"] | null
  >(null);
  const [savedConfig, setConfig] = useState<Config | null>(null);
  const [session, setSession] = useState<EditSession | null>(null);
  const [visibleColumns, setVisibleColumns] = useState<Record<string, number>>(
    {},
  );
  const [visibleRows, setVisibleRows] = useState<Record<string, number>>({});
  const sessionRef = useRef<EditSession | null>(null);
  const config = session?.draft || savedConfig;
  const editMode = !!session;
  const dirty = !!session && !same(session.base, session.draft);
  const [selectedButtons, setSelectedButtons] = useState<string[]>([]);
  function updateSession(next: EditSession | null) {
    if (!next || !sessionRef.current) setSelectedButtons([]);
    sessionRef.current = next;
    setSession(next);
  }
  const [fatal, setFatal] = useState("");
  const [dataDir, setDataDir] = useState("");
  const [modal, setModal] = useState<Modal>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const guideConsidered = useRef(false);
  const [closing, setClosing] = useState(false);
  const [placementWarning, setPlacementWarning] = useState(false);
  const [menu, setMenu] = useState<Menu>(null);
  const [name, setName] = useState("");
  const [profileIcon, setProfileIcon] = useState("layers");
  const [query, setQuery] = useState("");
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [executing, setExecuting] = useState<string | null>(null);
  const executionLock = useRef(false);
  const [windowChoice, setWindowChoice] = useState<{
    button: DeckButton;
    windows: AppWindow[];
  } | null>(null);
  const [boardRevision, setBoardRevision] = useState(0);
  const [layoutUndo, setLayoutUndo] = useState<
    Record<string, { before: Layout; after: Layout }[]>
  >({});
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(
    null,
  );
  const [monitorLabel, setMonitorLabel] = useState("Monitor principal");
  const [monitorOptions, setMonitorOptions] = useState<
    import("./model").Monitor[]
  >([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsing, setCollapsing] = useState(false);
  const rail = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const collapsed = !!config?.sidebarCollapsed;
  async function sidebarMode(value: boolean) {
    if (!savedConfig || busyRef.current || editMode) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const next = { ...savedConfig, sidebarCollapsed: value };
      await api.save(next);
      setConfig(next);
      setSidebarOpen(false);
    } catch (e) {
      notify(String(e), true);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!sidebarOpen) return;
    sidebar.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const key = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !document.querySelector('dialog[open], [role="menu"]')
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setSidebarOpen(false);
        rail.current?.focus();
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [sidebarOpen]);
  async function collapseDeck() {
    if (collapsing) return;
    setCollapsing(true);
    try {
      await api.collapseDeck();
    } catch (e) {
      notify(String(e), true);
    } finally {
      setCollapsing(false);
    }
  }

  const search = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const notify = (text: string, error = false) =>
    setNotice({ text: text.replace(/^Error: /, ""), error });
  const syncNotice = useRef("");
  const syncInFlight = useRef(false);
  useEffect(() => {
    if (!desktop || !savedConfig || editMode || modal || guideOpen || closing)
      return;
    let stopped = false;
    const tick = async () => {
      const blocked = () =>
        stopped ||
        busyRef.current ||
        sessionRef.current ||
        document.querySelector('dialog[open], [role="menu"]') ||
        Array.from(
          document.querySelectorAll<HTMLInputElement>(".task-form input"),
        ).some((input) => !!input.value.trim());
      if (syncInFlight.current || blocked()) return;
      syncInFlight.current = true;
      let applying = false;
      try {
        // Checking the folder must not dim/disable every control. Only an
        // actual synchronization transaction takes the existing edit lock.
        let result = await panelSync.run({
          action: "status",
          expected: savedConfig,
        });
        // The user may have started editing while the folder was being read.
        if (blocked()) return;
        if (result.pending) {
          applying = true;
          busyRef.current = true;
          setBusy(true);
          result = await panelSync.run({
            action: "tick",
            expected: savedConfig,
          });
        }
        if (result.config) {
          setConfig(result.config);
          setBoardRevision((n) => n + 1);
          setLayoutUndo({});
        }
        const text = result.status.conflicts.length
          ? "Há um conflito de sincronização. Abra Configurações → Backup e dados → Sincronização para escolher o painel."
          : "";
        if (text && text !== syncNotice.current) notify(text, true);
        syncNotice.current = text;
      } catch (e) {
        if (stopped && !applying) return;
        const text = String(e);
        if (text !== syncNotice.current) notify(`Sincronização: ${text}`, true);
        syncNotice.current = text;
      } finally {
        syncInFlight.current = false;
        if (applying) {
          busyRef.current = false;
          setBusy(false);
        }
      }
    };
    const timer = setInterval(() => void tick(), 5000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [savedConfig, editMode, modal, guideOpen, closing]);
  const profile = config?.profiles.find((p) => p.id === config.activeProfileId);
  const page = profile?.pages.find((p) => p.id === profile.activePageId);
  const selected = page?.buttons.filter(b => selectedButtons.includes(b.id)).map(b => b.id) ?? [];
  const pendingPlacements = session
    ? pendingWidgetPlacements(
        session.base,
        session.draft,
        visibleColumns,
        visibleRows,
      )
    : [];
  const pendingWidgetCount = pendingPlacements.reduce(
    (n, p) => n + p.widgetIds.length,
    0,
  );
  const deviceState = useDevices(page?.widgets || []);
  const applicationStates = useApplications(page);
  const previousFit = page && layoutUndo[page.id]?.at(-1);
  const canUndoFit = !!(
    !editMode &&
    page &&
    previousFit &&
    JSON.stringify(resolveLayout(page)) === JSON.stringify(previousFit.after)
  );
  useEffect(() => {
    void api.editing(editMode).catch((e) => notify(String(e), true));
  }, [editMode]);
  useEffect(() => {
    if (!desktop) return;
    let previous: boolean | undefined;
    const sync = () => {
      const blocked =
        !config ||
        busy ||
        editMode ||
        !!document.querySelector(
          'dialog[open], [data-update-blocked="true"]',
        ) ||
        Array.from(
          document.querySelectorAll<HTMLInputElement>(".task-form input"),
        ).some((input) => !!input.value.trim());
      if (blocked !== previous) {
        previous = blocked;
        void api.updateGuard(blocked).catch(() => {
          previous = undefined;
        });
      }
    };
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open", "data-update-blocked"],
    });
    document.addEventListener("input", sync);
    sync();
    return () => {
      observer.disconnect();
      document.removeEventListener("input", sync);
    };
  }, [config, busy, editMode]);
  useEffect(() => {
    if (!desktop) return;
    let alive = true;
    let unlisten: (() => void) | undefined;
    void listen("close-requested", () => setClosing(true)).then((fn) => {
      if (alive) unlisten = fn;
      else fn();
    });
    return () => {
      alive = false;
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .load()
      .then(async (loaded) => {
        const c = migrateConfig(loaded.config ?? initialConfig());
        if (!loaded.config) await api.save(c);
        if (!cancelled) {
          setConfig(c);
          setDataDir(loaded.dataDir);
          if (loaded.warning) notify(loaded.warning, true);
        }
      })
      .catch((e) => {
        if (!cancelled) setFatal(String(e));
      });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!notice || notice.error) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!config || guideConsidered.current || modal || busy || editMode) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const preference = await api.guideState();
        if (!alive) return;
        if (preference.hideOnStartup) {
          guideConsidered.current = true;
          return;
        }
        // Observe visibility only. Never show/unminimize the native window.
        const visible = await api.panelVisible();
        if (!alive) return;
        if (visible && !document.querySelector("dialog[open]")) {
          guideConsidered.current = true;
          setGuideOpen(true);
          return;
        }
        timer = setTimeout(check, 750);
      } catch (e) {
        if (alive) {
          guideConsidered.current = true;
          notify(`Guia rápido: ${String(e)}`, true);
        }
      }
    }
    void check();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [!!config, modal, busy, editMode]);
  useLayoutEffect(() => {
    const element = menuRef.current;
    if (!menu || !element) return;
    const place = () => {
      const { width, height } = element.getBoundingClientRect();
      const margin = 12;
      element.style.left = `${Math.max(margin, Math.min(menu.x, window.innerWidth - width - margin))}px`;
      element.style.top = `${Math.max(margin, Math.min(menu.y, window.innerHeight - height - margin))}px`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(element);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [menu]);
  useEffect(() => {
    if (menu) {
      menuRef.current?.querySelector("button")?.focus();
      const click = (e: PointerEvent) => {
        if (!menuRef.current?.contains(e.target as Node)) setMenu(null);
      };
      window.addEventListener("pointerdown", click);
      return () => window.removeEventListener("pointerdown", click);
    }
  }, [menu]);
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let alive = true;
    const refresh = async () => {
      try {
        const monitors = await api.monitors();
        if (!alive) return;
        setMonitorOptions(monitors);
        const m =
          monitors.find((m) => m.id === config?.monitor) ||
          monitors.find((m) => m.primary);
        setMonitorLabel(
          m
            ? `${m.name} · ${m.width} × ${m.height}`
            : desktop
              ? "Monitor principal"
              : "Prévia no navegador",
        );
      } catch (e) {
        if (alive) notify(String(e), true);
      }
    };
    void refresh();
    if (desktop)
      void listen("monitors-changed", () => {
        void refresh();
        notify("Monitores atualizados. O painel foi reposicionado.");
      }).then((fn) => {
        if (alive) unlisten = fn;
        else fn();
      });
    return () => {
      alive = false;
      unlisten?.();
    };
  }, [config?.monitor]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (modal || windowChoice || document.querySelector("dialog[open]"))
        return;
      const typing =
        e.target instanceof Element &&
        !!e.target.closest("input,textarea,select,[contenteditable=true]");
      if (
        sessionRef.current &&
        !typing &&
        (e.ctrlKey || e.metaKey) &&
        ["z", "y"].includes(e.key.toLowerCase())
      ) {
        e.preventDefault();
        if (!busyRef.current)
          updateSession(
            e.key.toLowerCase() === "y" || e.shiftKey
              ? redo(sessionRef.current)
              : undo(sessionRef.current),
          );
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !modal) {
        e.preventDefault();
        setSearchExpanded(true);
        search.current?.focus();
      }
      if (e.key === "Escape") {
        if (modal || document.querySelector(".edit-menu-popup:popover-open")) return;
        if (menu) {
          setMenu(null);
          returnFocus.current?.focus();
        } else if (query || searchExpanded) {
          setQuery("");
          setSearchExpanded(false);
          search.current?.blur();
        } else if (config?.fullscreen) {
          e.preventDefault();
          void fullscreen(false);
        } else if (editMode) {
          e.preventDefault();
          if (pendingPlacements.length) setPlacementWarning(true);
          else
            notify(
              "Use Concluir para salvar ou Cancelar edição para descartar o rascunho.",
            );
        }
      }
      if (e.key === "F11" && !modal) {
        e.preventDefault();
        void fullscreen(!config?.fullscreen);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  // Widgets ask for a Settings section without threading callbacks through the canvas.
  useEffect(() => {
    const open = (e: Event) => {
      const section = (e as CustomEvent<SettingsSection>).detail;
      if (section === "privacy" || section === "updates")
        openModal({ type: "settings", section });
    };
    window.addEventListener(OPEN_SETTINGS, open);
    return () => window.removeEventListener(OPEN_SETTINGS, open);
  }, []);
  async function commit(
    next: Config,
    message?: string,
    display = false,
    persist = false,
    repairShortcut = false,
  ): Promise<boolean> {
    if (busyRef.current) return false;
    next = {
      ...next,
      profiles: next.profiles.map((p) => ({
        ...p,
        pages: p.pages.map((pg) => ({
          ...pg,
          layout: resolveLayout(
            pg,
            next.sidebarCollapsed
              ? Math.max(30, layoutColumns(pg.layout))
              : undefined,
          ),
          locked: (pg.locked || []).filter((key) =>
            [...pg.buttons, ...pg.widgets].some((item) => item.id === key),
          ),
        })),
      })),
    };
    if (sessionRef.current && !persist) {
      updateSession(edit(sessionRef.current, next));
      if (message) notify("Rascunho atualizado · Concluir para salvar");
      return true;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      if (display) await api.display(next.monitor, next.fullscreen);
      await api.save(next, repairShortcut);
      setConfig(next);
      if (message) notify(message);
      return true;
    } catch (e) {
      if (display && config) {
        try {
          await api.display(config.monitor, config.fullscreen);
        } catch {
          /* Original persistence/display error remains actionable. */
        }
      }
      notify(String(e), true);
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  async function conclude(): Promise<boolean> {
    const current = sessionRef.current;
    if (!current || busyRef.current) return false;
    if (
      pendingWidgetPlacements(
        current.base,
        current.draft,
        visibleColumns,
        visibleRows,
      ).length
    ) {
      setClosing(false);
      setPlacementWarning(true);
      return false;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      const latest = (await api.load()).config;
      if (!latest)
        throw Error(
          "A configuração salva não está disponível. Seu rascunho foi mantido.",
        );
      const merged = mergeEdit(current, migrateConfig(latest));
      busyRef.current = false;
      if (await commit(merged, "Edição concluída", false, true)) {
        updateSession(null);
        setLayoutUndo({});
        return true;
      }
    } catch (error) {
      notify(String(error), true);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
    return false;
  }
  async function cancelEdit() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const latest = (await api.load()).config;
      if (latest) setConfig(migrateConfig(latest));
      updateSession(null);
      setPlacementWarning(false);
      setLayoutUndo({});
      setNotice(null);
      setBoardRevision((n) => n + 1);
    } catch (error) {
      notify(String(error), true);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  function pageConfig(change: (page: Page) => Page): Config {
    return {
      ...config!,
      profiles: config!.profiles.map((p) =>
        p.id === profile!.id
          ? {
              ...p,
              pages: p.pages.map((pg) =>
                pg.id === page!.id ? change(pg) : pg,
              ),
            }
          : p,
      ),
    };
  }
  async function fullscreen(value: boolean) {
    if (editMode) {
      notify("Conclua ou cancele a edição antes de alterar a tela.");
      return;
    }
    if (config && desktop)
      await commit({ ...config, fullscreen: value }, undefined, true);
  }
  function openModal(next: Modal) {
    returnFocus.current = document.activeElement as HTMLElement;
    setMenu(null);
    setNotice(null);
    setModal(next);
  }
  function closeModal() {
    setModal(null);
    requestAnimationFrame(
      () => returnFocus.current?.isConnected && returnFocus.current.focus(),
    );
  }
  function openName(entity: "profile" | "page", rename = false) {
    setName(rename ? (entity === "profile" ? profile!.name : page!.name) : "");
    setProfileIcon(entity === "profile" && rename ? profile!.icon : "layers");
    openModal({ type: "name", entity, rename });
  }
  async function execute(button: DeckButton, windowToken?: string) {
    if (executionLock.current || busy) return;
    if (editMode) {
      openModal({ type: "button", button });
      return;
    }
    executionLock.current = true;
    setExecuting(button.id);
    try {
      const result = await api.execute(button.id, windowToken);
      if (result.windows.length)
        setWindowChoice({ button, windows: result.windows });
      else {
        setWindowChoice(null);
        notify(result.message);
      }
    } catch (e) {
      notify(String(e), true);
    } finally {
      setExecuting(null);
      executionLock.current = false;
    }
  }
  async function closeApplication(button: DeckButton) {
    setMenu(null);
    if (executionLock.current || busy) return;
    executionLock.current = true;
    setExecuting(button.id);
    try {
      notify((await api.closeApplication(button.id)).message);
    } catch (e) {
      notify(String(e), true);
    } finally {
      setExecuting(null);
      executionLock.current = false;
    }
  }
  function context(
    e: React.MouseEvent,
    button?: DeckButton,
    scope?: "profile" | "page",
  ) {
    e.preventDefault();
    e.stopPropagation();
    returnFocus.current = e.currentTarget as HTMLElement;
    setMenu({
      x: e.clientX,
      y: e.clientY,
      button,
      scope,
    });
  }
  async function deleteEntity() {
    if (!config || !profile || !page || modal?.type !== "delete") return;
    let next = config;
    if (modal.entity === "button")
      next = pageConfig((p) => ({
        ...p,
        buttons: p.buttons.filter((b) => b.id !== modal.button?.id),
      }));
    if (modal.entity === "page") {
      const pages = profile.pages.filter((p) => p.id !== page.id);
      if (!pages.length) return;
      next = {
        ...config,
        profiles: config.profiles.map((p) =>
          p.id === profile.id ? { ...p, pages, activePageId: pages[0].id } : p,
        ),
      };
    }
    if (modal.entity === "profile") {
      const profiles = config.profiles.filter((p) => p.id !== profile.id);
      if (!profiles.length) return;
      next = { ...config, profiles, activeProfileId: profiles[0].id };
    }
    if (await commit(next, "Excluído")) closeModal();
  }
  if (fatal)
    return (
      <main className="startup">
        <AlertCircle size={36} />
        <h1>Não foi possível carregar seus dados</h1>
        <p>{fatal}</p>
        <p>Os arquivos existentes foram preservados.</p>
        <button className="primary" onClick={() => location.reload()}>
          Tentar novamente
        </button>
      </main>
    );
  if (!config || !profile || !page)
    return (
      <main className="startup">
        <Layers3 size={36} />
        <p>Preparando seu espaço…</p>
      </main>
    );
  const menuButton = menu?.button;
  const appearance =
    previewAppearance || profile.appearance || config.appearance;
  const customBackground = parseBackgroundCss(appearance.backgroundCss);
  const backgroundModel = customBackground.active
    ? "custom"
    : appearance.backgroundStyle || "classic";
  return (
    <AppearanceContext.Provider value={appearance}>
      <div
        data-motion={config.lifecycle.motion?.level || "subtle"}
        data-shader={
          !!appearance.shader &&
          !appearance.backgroundImage &&
          !customBackground.active
        }
        data-theme={appearance.theme || "liquid"}
        data-background={backgroundModel}
        className={`desktop-root ${desktop && !config.fullscreen ? "with-titlebar" : ""}`}
        style={
          {
            ...appearanceStyle(appearance),
            "--motion-duration": `${16000 / (config.lifecycle.motion?.speed || 100)}ms`,
          } as React.CSSProperties
        }
      >
        <div
          className={`app-shell canvas-layout ${editMode ? "editing-session" : ""} ${collapsed ? "sidebar-collapsed" : ""}`}
        >
          <div
            className="ambient-art background-art"
            data-art={backgroundModel}
            style={customBackground.style}
            aria-hidden="true"
          />
          {appearance.shader &&
            !appearance.backgroundImage &&
            !customBackground.active && (
              <ShaderBackground
                appearance={appearance}
                settings={appearance.shader}
              />
            )}
          <div className="ambient-wallpaper" aria-hidden="true" />
          <svg
            className="ambient-ribbons"
            viewBox="0 0 600 1000"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="ribbon-light" x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="var(--ambient)" stopOpacity=".9" />
                <stop offset=".48" stopColor="#96dcff" stopOpacity=".36" />
                <stop offset="1" stopColor="var(--ambient)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M-80 340 C90 570 180 420 640 880 L640 1000 C220 560 70 740 -80 540Z"
              fill="url(#ribbon-light)"
            />
            <path
              d="M-60 420 C160 640 180 420 640 880"
              fill="none"
              stroke="#9bd7ff"
              strokeOpacity=".35"
            />
            <path
              d="M-70 680 C150 380 310 820 660 850 L660 1050 C320 1060 200 600 -70 850Z"
              fill="url(#ribbon-light)"
              opacity=".45"
            />
            <path
              d="M-70 680 C150 380 310 820 660 850"
              fill="none"
              stroke="var(--ambient)"
              strokeOpacity=".9"
            />
          </svg>
          {collapsed && (
            <nav
              className="sidebar-rail"
              aria-label="Acesso rápido aos perfis"
              inert={sidebarOpen}
              aria-hidden={sidebarOpen || undefined}
            >
              <button
                ref={rail}
                aria-label="Abrir painel lateral"
                title="Abrir painel lateral"
                aria-expanded={sidebarOpen}
                aria-controls="deck-sidebar"
                onClick={() => setSidebarOpen(!sidebarOpen)}
              >
                <PanelLeftOpen size={20} />
              </button>
              <div className="rail-profiles">
                {config.profiles.map((p) => (
                  <button
                    key={p.id}
                    aria-label={p.name}
                    title={p.name}
                    aria-current={p.id === profile.id ? "page" : undefined}
                    disabled={busy || editMode}
                    onClick={() => {
                      setSidebarOpen(false);
                      setQuery("");
                      void commit({ ...config, activeProfileId: p.id });
                    }}
                  >
                    <Icon name={p.icon} />
                  </button>
                ))}
              </div>
              <button
                className="rail-settings"
                aria-label="Configurações"
                title="Configurações"
                disabled={busy || editMode}
                onClick={() => {
                  setSidebarOpen(false);
                  openModal({ type: "settings" });
                }}
              >
                <Settings2 size={20} />
              </button>
            </nav>
          )}
          {collapsed && sidebarOpen && (
            <button
              className="sidebar-dismiss"
              aria-label="Recolher painel lateral"
              onClick={() => {
                setSidebarOpen(false);
                rail.current?.focus();
              }}
            />
          )}
          <aside
            ref={sidebar}
            id="deck-sidebar"
            className={`sidebar ${collapsed && sidebarOpen ? "sidebar-overlay" : ""}`}
            hidden={collapsed && !sidebarOpen}
          >
            <div className="sidebar-controls">
              {collapsed && (
                <button
                  className="icon-button"
                  aria-label="Fixar painel lateral"
                  title="Fixar painel lateral"
                  disabled={busy || editMode}
                  onClick={() => {
                    setSidebarOpen(false);
                    void sidebarMode(false);
                  }}
                >
                  <Pin size={18} />
                </button>
              )}
              <button
                className="icon-button"
                aria-label="Recolher painel lateral"
                title="Recolher painel lateral"
                disabled={busy || (!collapsed && editMode)}
                onClick={() => {
                  setSidebarOpen(false);
                  if (!collapsed) void sidebarMode(true);
                  else rail.current?.focus();
                }}
              >
                <PanelLeftClose size={20} />
              </button>
            </div>
            <div className="brand">
              <span className="brand-mark">
                <Layers3 size={27} />
              </span>
              <div>
                Deck Studio<small>Seu espaço de comandos</small>
              </div>
            </div>
            <div className="sidebar-heading">
              <span>Seus perfis</span>
              <button
                className="icon-button"
                aria-label="Adicionar perfil"
                disabled={editMode || busy}
                onClick={() => openName("profile")}
              >
                <Plus size={18} />
              </button>
            </div>
            <nav aria-label="Perfis">
              {config.profiles.map((p) => (
                <div
                  className={`profile-row ${p.id === profile.id ? "selected" : ""}`}
                  key={p.id}
                >
                  <button
                    className={`profile-button ${p.id === profile.id ? "active" : ""}`}
                    aria-current={p.id === profile.id ? "page" : undefined}
                    disabled={busy || editMode}
                    onClick={() => {
                      setQuery("");
                      void commit({ ...config, activeProfileId: p.id });
                    }}
                  >
                    <Icon name={p.icon} />
                    <span>{p.name}</span>
                    <small>
                      {p.pages.reduce((n, p) => n + p.buttons.length, 0)}
                    </small>
                  </button>
                  {p.id === profile.id && (
                    <button
                      className="icon-button profile-options"
                      aria-label="Opções do perfil"
                      title={`Opções de ${p.name}`}
                      onClick={(e) => context(e, undefined, "profile")}
                    >
                      <MoreHorizontal size={20} />
                    </button>
                  )}
                </div>
              ))}
            </nav>
            <div className="sidebar-bottom">
              <div className="local-status">
                <span />
                Tudo no seu computador<small>Seu espaço. Do seu jeito.</small>
              </div>
              <button
                className="profile-button"
                aria-label="Configurações"
                onClick={() => openModal({ type: "settings" })}
                disabled={editMode || busy}
              >
                <Settings2 size={20} />
                <span>Configurações</span>
              </button>
              <div className="signature">
                By Fagner Lemes{" "}
                <span title={APP_VERSION}>{APP_VERSION_LABEL}</span>
              </div>
            </div>
          </aside>
          <div className="workspace" inert={collapsed && sidebarOpen}>
            <header className="topbar">
              <WindowDragRegion fullscreen={config.fullscreen} />
              <div
                className="page-tabs"
                inert={editMode}
                role="tablist"
                aria-label="Páginas"
              >
                {profile.pages.map((p) => (
                  <button
                    role="tab"
                    aria-selected={p.id === page.id}
                    key={p.id}
                    disabled={busy || editMode}
                    className={p.id === page.id ? "selected" : ""}
                    onClick={() => {
                      setQuery("");
                      void commit({
                        ...config,
                        profiles: config.profiles.map((pr) =>
                          pr.id === profile.id
                            ? { ...pr, activePageId: p.id }
                            : pr,
                        ),
                      });
                    }}
                  >
                    {p.name}
                  </button>
                ))}
                <button
                  className="icon-button"
                  aria-label="Adicionar página"
                  disabled={editMode || busy}
                  onClick={() => openName("page")}
                >
                  <Plus size={16} />
                </button>
              </div>
              <div className="header-tools-slot">
                <div className="normal-panel-tools" inert={editMode}>
                  <div
                    className={`panel-search ${searchExpanded ? "expanded" : ""}`}
                    onBlur={(e) => {
                      if (
                        !e.currentTarget.contains(
                          e.relatedTarget as Node | null,
                        )
                      ) {
                        setSearchExpanded(false);
                        setQuery("");
                      }
                    }}
                  >
                    <label className="search">
                      <Search size={19} />
                      <input
                        ref={search}
                        aria-label="Buscar botões"
                        placeholder={"Buscar no painel…"}
                        value={query}
                        onFocus={() => setSearchExpanded(true)}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                      {query ? (
                        <button
                          className="icon-button"
                          aria-label="Limpar busca"
                          onClick={() => setQuery("")}
                        >
                          <X size={15} />
                        </button>
                      ) : (
                        <kbd>Ctrl K</kbd>
                      )}
                    </label>
                    {searchExpanded &&
                      query &&
                      !page.buttons.some((b) =>
                        b.name.toLowerCase().includes(query.toLowerCase()),
                      ) && (
                        <div className="search-results" role="status">
                          Nenhum resultado encontrado
                        </div>
                      )}
                  </div>
                  <details
                    className="panel-tools"
                    onBlur={(e) => {
                      if (
                        !e.currentTarget.contains(
                          e.relatedTarget as Node | null,
                        )
                      )
                        e.currentTarget.open = false;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.currentTarget.open = false;
                        e.currentTarget.querySelector("summary")?.focus();
                        e.stopPropagation();
                      }
                    }}
                  >
                    <summary>Organizar Painel</summary>
                    <div
                      className="panel-tools-popover"
                      onClick={(e) => {
                        if ((e.target as Element).closest("button"))
                          e.currentTarget
                            .closest("details")
                            ?.removeAttribute("open");
                      }}
                    >
                      <div className="heading-actions">
                        <button
                          className={`secondary ${editMode ? "editing" : ""}`}
                          aria-pressed={editMode}
                          aria-label={editMode ? "Concluir" : "Organizar"}
                          disabled={busy}
                          onClick={() =>
                            editMode
                              ? void conclude()
                              : (setQuery(""), updateSession(beginEdit(config)))
                          }
                        >
                          {editMode ? <Check size={17} /> : <Grip size={17} />}
                          <span>{editMode ? "Concluir" : "Organizar"}</span>
                        </button>
                        <button
                          className="secondary widget-add-button"
                          aria-label="Adicionar widget"
                          title="Adicionar widget"
                          disabled={busy || page.widgets.length >= 24}
                          onClick={() => openModal({ type: "widgets" })}
                        >
                          <Plus size={17} />
                          <span>Widget</span>
                        </button>
                        <button
                          className="primary shortcut-add-button"
                          disabled={busy || page.buttons.length >= 120}
                          aria-label="Adicionar botão"
                          title={
                            page.buttons.length >= 120
                              ? "Limite de 120 botões nesta página."
                              : "Adicionar botão"
                          }
                          onClick={() => openModal({ type: "button" })}
                        >
                          <Plus size={18} />
                          <span>Botão</span>
                        </button>
                      </div>
                    </div>
                  </details>
                </div>
              </div>
              <div className="topbar-actions" inert={editMode}>
                <GameModeButton />
                <UpdateNotice
                  disabled={busy}
                  open={() =>
                    openModal({ type: "settings", section: "updates" })
                  }
                />
                <button
                  className="icon-button collapse-deck"
                  aria-label="Recolher Deck para a lingueta"
                  title="Recolher Deck para a lingueta lateral"
                  disabled={!desktop || busy || collapsing}
                  onClick={() => void collapseDeck()}
                >
                  <ChevronsLeft size={22} />
                </button>
                <SystemActions state={deviceState} />
                <div className="monitor-picker">
                  <Select
                    className="monitor-status"
                    aria-label="Monitor de abertura do Deck"
                    title={
                      editMode
                        ? "Conclua ou cancele a organização antes de trocar de monitor"
                        : "Escolher onde o Deck deve abrir"
                    }
                    disabled={!desktop || busy || editMode}
                    value={config.monitor || ""}
                    minMenuWidth={300}
                    triggerContent={
                      <>
                        <Monitor size={16} />
                        {monitorLabel.split(" · ")[0]}
                      </>
                    }
                    onChange={(e) => {
                      const monitor = e.target.value || null;
                      if (monitor !== config.monitor && !sessionRef.current)
                        void commit(
                          { ...config, monitor },
                          "Monitor de abertura salvo",
                          true,
                        );
                    }}
                  >
                    <option value="">Monitor principal (automático)</option>
                    {monitorOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} · {m.width} × {m.height}
                        {m.primary ? " · Principal" : ""}
                      </option>
                    ))}
                    {config.monitor &&
                      !monitorOptions.some((m) => m.id === config.monitor) && (
                        <option value={config.monitor} disabled>
                          Monitor salvo · desconectado
                        </option>
                      )}
                  </Select>
                </div>
                <button
                  className="icon-button"
                  disabled={!desktop || busy}
                  title="Tela cheia · F11"
                  aria-label={
                    config.fullscreen ? "Sair da tela cheia" : "Tela cheia"
                  }
                  onClick={() => void fullscreen(!config.fullscreen)}
                >
                  {config.fullscreen ? (
                    <Minimize2 size={20} />
                  ) : (
                    <Maximize2 size={20} />
                  )}
                </button>
                <button
                  className="icon-button"
                  aria-label="Opções da página"
                  onClick={(e) => context(e, undefined, "page")}
                >
                  <MoreHorizontal size={20} />
                </button>
                <TitleBar fullscreen={config.fullscreen} />
              </div>
              {editMode && (
                <div
                  className="editing-toolbar"
                  aria-label="Organização do painel"
                >
                  <span className="editing-page" title={page.name}>
                    {page.name}
                  </span>
                  <div className="editing-commands">
                    <div className="editing-history">
                      {" "}
                      {session && (
                        <>
                          <button
                            className="secondary edit-history"
                            aria-label="Desfazer edição"
                            title="Desfazer (Ctrl+Z)"
                            disabled={busy || !session.past.length}
                            onClick={() => updateSession(undo(session))}
                          >
                            <Undo2 size={18} />
                          </button>
                          <button
                            className="secondary edit-history"
                            aria-label="Refazer edição"
                            title="Refazer (Ctrl+Shift+Z)"
                            disabled={busy || !session.future.length}
                            onClick={() => updateSession(redo(session))}
                          >
                            <Redo2 size={18} />
                          </button>
                        </>
                      )}
                    </div>
                    <EditMenu label="Adicionar" icon={<Plus size={17} />}>
                      <button
                        disabled={busy || page.widgets.length >= 24}
                        onClick={() => openModal({ type: "widgets" })}
                      >
                        <LayoutGrid size={17} />
                        Widget
                      </button>
                      <button
                        disabled={busy || page.buttons.length >= 120}
                        onClick={() => openModal({ type: "button" })}
                      >
                        <Plus size={17} />
                        Botão
                      </button>
                    </EditMenu>
                    <EditMenu label="Ações" icon={<MoreHorizontal size={17} />}>
                      <button
                        disabled={
                          busy || selected.length === page.buttons.length
                        }
                        onClick={() =>
                          setSelectedButtons(page.buttons.map((b) => b.id))
                        }
                      >
                        <SquareDashed size={17} />
                        Selecionar todos
                      </button>
                      <button
                        disabled={busy || !selected.length}
                        onClick={() => setSelectedButtons([])}
                      >
                        <SquareSlash size={17} />
                        Limpar seleção
                      </button>
                      <button
                        disabled={busy || !selected.length}
                        onClick={() =>
                          openModal({ type: "copyButtons", ids: selected })
                        }
                      >
                        <Copy size={17} />
                        {selected.length
                          ? `Copiar ${selected.length} ${selected.length === 1 ? "atalho" : "atalhos"} para…`
                          : "Copiar para…"}
                      </button>
                      <hr />
                      {canUndoFit && (
                        <button
                          className="secondary undo-layout"
                          disabled={busy}
                          title="Restaurar posições e tamanhos anteriores"
                          aria-label="Desfazer ajuste"
                          onClick={async () => {
                            if (!previousFit) return;
                            if (
                              await commit(
                                pageConfig((p) => ({
                                  ...p,
                                  layout: previousFit.before,
                                })),
                                "Distribuição anterior restaurada",
                              )
                            ) {
                              setLayoutUndo((h) => ({
                                ...h,
                                [page.id]: h[page.id].slice(0, -1),
                              }));
                            }
                          }}
                        >
                          <Undo2 size={17} />
                          <span>Desfazer ajuste</span>
                        </button>
                      )}
                      <button
                        className="secondary"
                        aria-label="Ajustar espaços"
                        title="Encaixar os quadros e aproveitar a área livre"
                        disabled={busy}
                        onClick={() => openModal({ type: "fit" })}
                      >
                        <LayoutGrid size={17} />
                        <span>Ajustar espaços</span>
                      </button>
                    </EditMenu>
                  </div>
                  <div className="edit-session-actions">
                    <button
                      className="secondary"
                      disabled={busy}
                      aria-label="Cancelar edição"
                      title="Cancelar edição"
                      onClick={() => void cancelEdit()}
                    >
                      <X size={17} /> <span>Cancelar edição</span>
                    </button>
                    <button
                      className="primary"
                      disabled={busy}
                      aria-label="Concluir"
                      title="Concluir"
                      onClick={() => void conclude()}
                    >
                      <Check size={17} />
                      <span>Concluir</span>
                    </button>
                  </div>

                  <TitleBar fullscreen={config.fullscreen} />
                </div>
              )}
            </header>
            {!desktop && (
              <div className="preview-banner">
                Prévia da interface · A execução de ações e os monitores
                funcionam no aplicativo Windows.
              </div>
            )}
            <main className="dashboard">
              <h1 className="sr-only">{profile.name}</h1>
              <DeckCanvas
                notify={notify}
                selectedButtons={selected}
                toggleSelected={(id) =>
                  setSelectedButtons((current) =>
                    current.includes(id)
                      ? current.filter((key) => key !== id)
                      : [...current, id],
                  )
                }
                expandedArea={collapsed}
                key={`${page.id}-${boardRevision}`}
                page={page}
                editing={editMode}
                organize={() => {
                  setQuery("");
                  updateSession(beginEdit(config));
                }}
                placementPage={
                  session?.base.profiles
                    .flatMap((p) => p.pages)
                    .find((p) => p.id === page.id) || page
                }
                reportRows={(rows) =>
                  setVisibleRows((old) =>
                    old[page.id] === rows ? old : { ...old, [page.id]: rows },
                  )
                }
                reportColumns={(columns) =>
                  setVisibleColumns((old) =>
                    old[page.id] === columns
                      ? old
                      : { ...old, [page.id]: columns },
                  )
                }
                busy={busy}
                query={query}
                state={deviceState}
                applicationStates={applicationStates}
                save={(next) => commit(pageConfig(() => next))}
                execute={(b) => void execute(b)}
                editButton={(b) => openModal({ type: "button", button: b })}
                addButton={(slot) => openModal({ type: "button", slot })}
                context={context}
                copyItem={(itemId) => openModal({ type: "copy", itemId })}
              />
            </main>
            <footer className="statusbar">
              <span>
                <span className={`status-dot ${busy ? "saving" : ""}`} />
                {busy
                  ? "Salvando…"
                  : editMode
                    ? dirty
                      ? "Rascunho não salvo · Concluir para aplicar"
                      : "Modo de edição · Nenhuma alteração"
                    : "Alterações salvas neste computador"}
              </span>
              <span>
                {page.buttons.length}{" "}
                {page.buttons.length === 1 ? "botão" : "botões"}
                <span className="footer-tip">
                  {" "}
                  · Botão direito para mais opções
                </span>
              </span>
            </footer>
          </div>
          {menu && (
            <div
              ref={menuRef}
              className="context-menu"
              role="menu"
              style={{ left: menu.x, top: menu.y }}
              onKeyDown={(e) => {
                if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
                  e.preventDefault();
                  const els = Array.from(
                    menuRef.current!.querySelectorAll<HTMLButtonElement>(
                      "button:not(:disabled)",
                    ),
                  );
                  const i = els.indexOf(
                    document.activeElement as HTMLButtonElement,
                  );
                  els[
                    e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? els.length - 1
                        : (i + (e.key === "ArrowDown" ? 1 : -1) + els.length) %
                          els.length
                  ]?.focus();
                }
                if (e.key === "Tab") setMenu(null);
              }}
            >
              {menuButton ? (
                <>
                  <button
                    role="menuitem"
                    onClick={() =>
                      openModal({ type: "button", button: menuButton })
                    }
                  >
                    <Edit3 size={16} />
                    Editar botão
                  </button>
                  {(menuButton.kind === "application" ||
                    menuButton.kind === "folder") &&
                    (() => {
                      const state = applicationStates[menuButton.id];
                      const open =
                        !!state &&
                        ["running", "active", "minimized"].includes(
                          state.state,
                        );
                      const folder = menuButton.kind === "folder";
                      const reason = !state
                        ? "Estado do aplicativo ainda não identificado"
                        : state.state === "background"
                          ? "Está só na bandeja: feche pelo ícone dele na bandeja do Windows"
                          : state.state === "ambiguous"
                            ? "Vincule a janela nas opções do botão antes de fechar"
                            : open
                              ? "Fecha como o X da janela; o aplicativo pode pedir para salvar"
                              : "Nada aberto para fechar";
                      return (
                        <button
                          role="menuitem"
                          disabled={busy || !open}
                          title={reason}
                          onClick={() => void closeApplication(menuButton)}
                        >
                          <X size={16} />
                          {folder ? "Fechar pasta" : "Fechar aplicativo"}
                          {open && state.count > 1
                            ? ` (${state.count} janelas)`
                            : ""}
                        </button>
                      );
                    })()}
                  <button
                    role="menuitem"
                    disabled={busy || page.locked?.includes(menuButton.id)}
                    onClick={() => {
                      const layout = resolveLayout(page),
                        from = layout[menuButton.id],
                        w = from.w === 1.5 ? 3 : 1.5;
                      const next = resizeShortcut(
                        layout,
                        menuButton.id,
                        { ...from, w, h: w },
                        Math.max(
                          page.gridRows ?? 13,
                          ...Object.values(layout).map((r) => r.y + r.h),
                        ),
                        page.locked,
                      );
                      setMenu(null);
                      if (next)
                        void commit(
                          pageConfig((p) => ({ ...p, layout: next })),
                          "Tamanho atualizado",
                        );
                      else
                        notify(
                          "Não há espaço para o tamanho normal aqui. Mova o atalho para uma área livre.",
                          true,
                        );
                    }}
                  >
                    <Maximize2 size={16} />
                    {resolveLayout(page)[menuButton.id]?.w === 1.5
                      ? "Tamanho normal"
                      : "Tamanho compacto"}
                  </button>
                  <button
                    role="menuitem"
                    disabled={busy || page.buttons.length >= 120}
                    onClick={() => {
                      setMenu(null);
                      void commit(
                        pageConfig((p) => ({
                          ...p,
                          buttons: [
                            ...p.buttons,
                            {
                              ...menuButton,
                              id: id(),
                              name: `${menuButton.name.slice(0, 51)} (cópia)`,
                            },
                          ],
                        })),
                        "Botão duplicado",
                      );
                    }}
                  >
                    <Copy size={16} />
                    Duplicar
                  </button>
                  <button
                    role="menuitem"
                    className="danger-text"
                    onClick={() =>
                      openModal({
                        type: "delete",
                        entity: "button",
                        button: menuButton,
                      })
                    }
                  >
                    <Trash2 size={16} />
                    Excluir botão
                  </button>
                  <button
                    role="menuitem"
                    onClick={() => {
                      setMenu(null);
                      void commit(
                        pageConfig((p) => toggleLock(p, menuButton.id)),
                        "Bloqueio atualizado",
                      );
                    }}
                  >
                    {page.locked?.includes(menuButton.id) ? (
                      <LockKeyholeOpen size={16} />
                    ) : (
                      <LockKeyhole size={16} />
                    )}
                    {page.locked?.includes(menuButton.id)
                      ? "Desbloquear posição e tamanho"
                      : "Bloquear posição e tamanho"}
                  </button>
                  <button
                    role="menuitem"
                    onClick={() =>
                      openModal({ type: "copy", itemId: menuButton.id })
                    }
                  >
                    <Copy size={16} />
                    Copiar para outra página
                  </button>
                </>
              ) : menu.scope ? (
                <>
                  {menu.scope === "page" &&
                    (() => {
                      const used = Math.max(
                        0,
                        ...Object.values(resolveLayout(page)).map(
                          (r) => r.y + r.h,
                        ),
                      );
                      return gridRowsChoices(page.gridRows, used).map(
                        (choice) => (
                          <button
                            key={choice.rows}
                            role="menuitem"
                            aria-current={choice.selected || undefined}
                            disabled={
                              busy || choice.selected || !choice.available
                            }
                            title={
                              choice.available
                                ? undefined
                                : `Os itens ocupam ${formatCells(used)} linhas. Reduza-os em Organizar ou Ajustar espaços para usar ${choice.rows} linhas.`
                            }
                            onClick={() => {
                              setMenu(null);
                              void commit(
                                pageConfig((p) => ({
                                  ...p,
                                  gridRows: choice.rows,
                                })),
                                `Área definida em ${choice.rows} linhas. A escala continua proporcional; se a largura limitar o painel, os itens mantêm o tamanho.`,
                              );
                            }}
                          >
                            {choice.selected ? (
                              <Check size={16} />
                            ) : (
                              <Maximize2 size={16} />
                            )}
                            {`Área de ${choice.rows} linhas`}
                            {choice.rows === 13 && " (padrão)"}
                            {choice.selected && " · atual"}
                          </button>
                        ),
                      );
                    })()}
                  {menu.scope === "profile" &&
                    ([-1, 1] as const).map((direction) => (
                      <button
                        key={direction}
                        role="menuitem"
                        disabled={
                          editMode ||
                          busy ||
                          config.profiles.findIndex(
                            (p) => p.id === profile.id,
                          ) +
                            direction <
                            0 ||
                          config.profiles.findIndex(
                            (p) => p.id === profile.id,
                          ) +
                            direction >=
                            config.profiles.length
                        }
                        onClick={() => {
                          setMenu(null);
                          void commit(
                            moveProfile(config, profile.id, direction),
                            "Ordem dos perfis salva",
                          );
                        }}
                      >
                        {direction === -1 ? (
                          <ArrowUp size={16} />
                        ) : (
                          <ArrowDown size={16} />
                        )}
                        {direction === -1
                          ? "Mover para cima"
                          : "Mover para baixo"}
                      </button>
                    ))}
                  {menu.scope === "profile" && (
                    <button
                      role="menuitem"
                      disabled={
                        editMode || busy || config.profiles.length >= 30
                      }
                      onClick={() => {
                        setName(`${profile.name.slice(0, 52)} (cópia)`);
                        setProfileIcon(profile.icon);
                        openModal({
                          type: "name",
                          entity: "profile",
                          duplicate: true,
                        });
                      }}
                    >
                      <Copy size={16} /> Duplicar perfil
                    </button>
                  )}
                  <button
                    role="menuitem"
                    disabled={editMode}
                    onClick={() => openName(menu.scope!, true)}
                  >
                    <Edit3 size={16} />
                    {menu.scope === "profile"
                      ? "Editar perfil"
                      : "Renomear página"}
                  </button>
                  <button
                    role="menuitem"
                    className="danger-text"
                    disabled={
                      editMode ||
                      (menu.scope === "profile"
                        ? config.profiles.length <= 1
                        : profile.pages.length <= 1)
                    }
                    onClick={() =>
                      openModal({ type: "delete", entity: menu.scope! })
                    }
                  >
                    <Trash2 size={16} />
                    Excluir {menu.scope === "profile" ? "perfil" : "página"}
                  </button>
                </>
              ) : (
                <>
                  <button
                    role="menuitem"
                    disabled={busy || page.buttons.length >= 120}
                    onClick={() => openModal({ type: "button" })}
                  >
                    <Plus size={16} />
                    Adicionar botão
                  </button>
                  <button
                    role="menuitem"
                    disabled={busy || page.widgets.length >= 24}
                    onClick={() => openModal({ type: "widgets" })}
                  >
                    <Plus size={16} />
                    Adicionar widget
                  </button>
                </>
              )}
            </div>
          )}
          {windowChoice && (
            <Dialog
              title={`Janelas de ${windowChoice.button.name}`}
              close={() => setWindowChoice(null)}
            >
              <p className="field-hint">
                Escolha a janela que deseja trazer à frente.
              </p>
              <div className="application-window-list">
                {windowChoice.windows.map((w) => (
                  <button
                    className="secondary"
                    disabled={!!executing}
                    key={w.token}
                    onClick={() => void execute(windowChoice.button, w.token)}
                  >
                    <strong>{w.title}</strong>
                    <small>
                      {w.minimized ? "Minimizada" : "Aberta"}
                      {w.appId ? ` · ${w.appId}` : ""}
                    </small>
                  </button>
                ))}
              </div>
            </Dialog>
          )}
          {(modal?.type === "copy" || modal?.type === "copyButtons") && (
            <CopyItemDialog
              config={config}
              page={page}
              itemId={modal.type === "copy" ? modal.itemId : undefined}
              buttonIds={modal.type === "copyButtons" ? modal.ids : undefined}
              onCopied={(ids) =>
                setSelectedButtons((current) =>
                  current.filter((id) => !ids.includes(id)),
                )
              }
              busy={busy}
              close={closeModal}
              save={(next) =>
                commit(
                  next,
                  modal.type === "copyButtons"
                    ? "Cópia adicionada ao rascunho"
                    : "Elemento copiado",
                )
              }
            />
          )}
          {modal?.type === "button" && (
            <ButtonEditor
              initial={modal.button}
              busy={busy}
              saveError={notice?.error ? notice.text : undefined}
              close={closeModal}
              save={(button) =>
                commit(
                  pageConfig((p) => ({
                    ...p,
                    buttons: modal.button
                      ? p.buttons.map((b) => (b.id === button.id ? button : b))
                      : [...p.buttons, button],
                    layout:
                      !modal.button &&
                      modal.slot &&
                      free(resolveLayout(p), modal.slot)
                        ? { ...resolveLayout(p), [button.id]: modal.slot }
                        : p.layout,
                  })),
                  "Botão salvo",
                )
              }
            />
          )}
          {modal?.type === "fit" && (
            <FitLayoutDialog
              page={page}
              availableColumns={visibleColumns[page.id]}
              busy={busy}
              editing={editMode}
              close={closeModal}
              save={async (next) => {
                const before = resolveLayout(page),
                  after = resolveLayout(next);
                if (JSON.stringify(before) === JSON.stringify(after)) {
                  notify("O painel já está nessa distribuição");
                  return true;
                }
                const saved = await commit(
                  pageConfig(() => next),
                  "Espaços ajustados · Você pode desfazer no topo do painel",
                );
                if (saved && !editMode) {
                  setLayoutUndo((h) => ({
                    ...h,
                    [page.id]: [
                      ...(canUndoFit ? h[page.id] : []),
                      { before, after },
                    ].slice(-10),
                  }));
                }
                return saved;
              }}
            />
          )}
          {modal?.type === "widgets" && (
            <WidgetPicker
              existingKinds={page.widgets.map((w) => w.kind)}
              busy={busy}
              error={notice?.error ? notice.text : undefined}
              close={closeModal}
              add={async (widget) => {
                try {
                  const next = pageConfig((p) => addWidget(p, widget));
                  const pending = pendingWidgetPlacements(
                    sessionRef.current?.base || config,
                    next,
                    visibleColumns,
                    visibleRows,
                  );
                  if (pending.length && !sessionRef.current) {
                    setQuery("");
                    updateSession(beginEdit(config));
                  }
                  const added = await commit(next, "Widget adicionado");
                  if (added && pending.length)
                    notify(
                      "Encaixe o novo widget na área do painel antes de concluir.",
                    );
                  return added;
                } catch (error) {
                  notify(String(error), true);
                  return false;
                }
              }}
            />
          )}
          {placementWarning && session && pendingPlacements.length > 0 && (
            <Dialog
              title="Encaixe o widget antes de concluir"
              close={() => setPlacementWarning(false)}
            >
              <p>
                A área extra abaixo do painel é temporária. Mova ou redimensione
                os quadros para encaixar o novo widget na área original antes de
                salvar.
              </p>
              <ul>
                {pendingPlacements.flatMap((pending) => {
                  const target = config.profiles
                    .flatMap((p) => p.pages)
                    .find((p) => p.id === pending.pageId)!;
                  return pending.widgetIds.map((id) => {
                    const widget = target.widgets.find((w) => w.id === id)!;
                    return (
                      <li key={id}>
                        {widgetCatalog[widget.kind].name} · {pending.pageName}
                      </li>
                    );
                  });
                })}
              </ul>
              <p className="field-hint">
                Cancelar a inclusão remove apenas os widgets listados. As outras
                alterações continuam no rascunho.
              </p>
              <footer className="dialog-footer">
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={async () => {
                    const current = sessionRef.current;
                    if (!current) return;
                    const pending = pendingWidgetPlacements(
                      current.base,
                      current.draft,
                      visibleColumns,
                      visibleRows,
                    );
                    if (
                      await commit(
                        cancelWidgetPlacements(current.draft, pending),
                      )
                    ) {
                      setPlacementWarning(false);
                      notify(
                        "Inclusão cancelada. Suas outras alterações foram mantidas no rascunho.",
                      );
                    }
                  }}
                >
                  {pendingWidgetCount === 1
                    ? "Cancelar inclusão"
                    : "Cancelar inclusões"}
                </button>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => {
                    const current = sessionRef.current,
                      target = pendingPlacements[0];
                    if (current && target && page.id !== target.pageId) {
                      updateSession(
                        edit(current, {
                          ...current.draft,
                          activeProfileId: target.profileId,
                          profiles: current.draft.profiles.map((p) =>
                            p.id === target.profileId
                              ? { ...p, activePageId: target.pageId }
                              : p,
                          ),
                        }),
                      );
                    }
                    setPlacementWarning(false);
                  }}
                >
                  Continuar organizando
                </button>
              </footer>
            </Dialog>
          )}
          {closing && editMode && (
            <Dialog title="Edição em andamento" close={() => setClosing(false)}>
              <p>
                Conclua a edição para salvar o rascunho ou descarte as mudanças
                antes de fechar.
              </p>
              <footer className="dialog-footer">
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => setClosing(false)}
                >
                  Continuar editando
                </button>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => void cancelEdit()}
                >
                  Descartar e continuar
                </button>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => void conclude()}
                >
                  Salvar e continuar
                </button>
              </footer>
            </Dialog>
          )}
          <PermissionPrompt />
          {closing && !editMode && (
            <ClosePrompt
              config={config}
              save={(next) => commit(next)}
              busy={busy}
              error={notice?.error ? notice.text : undefined}
              close={() => setClosing(false)}
            />
          )}
          {modal?.type === "settings" && (
            <Settings
              initialSection={modal.section}
              openGuide={() => {
                guideConsidered.current = true;
                setGuideOpen(true);
              }}
              preview={setPreviewAppearance}
              restored={(next) => {
                setConfig(next);
                setBoardRevision((value) => value + 1);
                updateSession(null);
                setQuery("");
              }}
              config={{
                ...config,
                appearance: profile.appearance || config.appearance,
              }}
              dataDir={dataDir}
              busy={busy}
              saveError={notice?.error ? notice.text : undefined}
              close={closeModal}
              save={(next) =>
                commit(
                  {
                    ...next,
                    appearance: config.appearance,
                    profiles: next.profiles.map((p) =>
                      p.id === profile.id
                        ? { ...p, appearance: next.appearance }
                        : p,
                    ),
                  },
                  "Configurações salvas",
                  next.monitor !== config.monitor ||
                    next.fullscreen !== config.fullscreen,
                  false,
                  true,
                )
              }
            />
          )}
          {guideOpen && (
            <QuickGuide
              shortcut={config.dockShortcut ?? "Ctrl+Alt+D"}
              close={() => setGuideOpen(false)}
            />
          )}
          {modal?.type === "name" && (
            <Dialog
              title={`${modal.duplicate ? "Duplicar" : modal.rename ? (modal.entity === "profile" ? "Editar" : "Renomear") : "Criar"} ${modal.entity === "profile" ? "perfil" : "página"}`}
              close={() => !busy && closeModal()}
            >
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!name.trim()) return;
                  let next = config;
                  if (modal.entity === "profile") {
                    if (modal.rename)
                      next = {
                        ...config,
                        profiles: config.profiles.map((p) =>
                          p.id === profile.id
                            ? { ...p, name: name.trim(), icon: profileIcon }
                            : p,
                        ),
                      };
                    else {
                      const p = modal.duplicate
                        ? {
                            ...duplicateProfile(config, profile, name),
                            icon: profileIcon,
                          }
                        : newProfile(name, profileIcon);
                      next = {
                        ...config,
                        profiles: [...config.profiles, p],
                        activeProfileId: p.id,
                      };
                    }
                  } else {
                    const pageId = id();
                    next = {
                      ...config,
                      profiles: config.profiles.map((p) =>
                        p.id === profile.id
                          ? {
                              ...p,
                              activePageId: modal.rename
                                ? p.activePageId
                                : pageId,
                              pages: modal.rename
                                ? p.pages.map((pg) =>
                                    pg.id === page.id
                                      ? { ...pg, name: name.trim() }
                                      : pg,
                                  )
                                : [
                                    ...p.pages,
                                    {
                                      id: pageId,
                                      name: name.trim(),
                                      buttons: [],
                                      widgets: [],
                                    },
                                  ],
                            }
                          : p,
                      ),
                    };
                  }
                  if (await commit(next, "Salvo")) {
                    setQuery("");
                    closeModal();
                  }
                }}
              >
                <label>
                  Nome
                  <input
                    autoFocus
                    required
                    maxLength={60}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={
                      modal.entity === "profile"
                        ? "Ex.: Edição de vídeo"
                        : "Ex.: Projetos"
                    }
                  />
                </label>
                {modal.entity === "profile" && (
                  <fieldset className="profile-icon-picker">
                    <legend>Ícone do perfil</legend>
                    <div className="icon-choices">
                      {Object.keys(icons).map((key) => (
                        <button
                          key={key}
                          type="button"
                          title={iconLabels[key]}
                          aria-label={`Ícone ${iconLabels[key]}`}
                          aria-pressed={profileIcon === key}
                          className={profileIcon === key ? "chosen" : ""}
                          disabled={busy}
                          onClick={() => setProfileIcon(key)}
                        >
                          <Icon name={key} />
                        </button>
                      ))}
                    </div>
                    <p className="field-hint">
                      {iconLabels[profileIcon] || "Ícone atual"}
                    </p>
                  </fieldset>
                )}
                {notice?.error && (
                  <p role="alert" className="form-error">
                    {notice.text}
                  </p>
                )}
                <footer className="dialog-footer">
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={closeModal}
                  >
                    Cancelar
                  </button>
                  <button className="primary" disabled={busy || !name.trim()}>
                    Salvar
                  </button>
                </footer>
              </form>
            </Dialog>
          )}
          {modal?.type === "delete" && (
            <Dialog
              title={`Excluir ${modal.entity === "button" ? "botão" : modal.entity === "profile" ? "perfil" : "página"}?`}
              close={() => !busy && closeModal()}
            >
              <p className="delete-description">
                {modal.entity === "button"
                  ? `O botão “${modal.button?.name}” será removido do painel. O arquivo ou aplicativo original será mantido.`
                  : `“${modal.entity === "profile" ? profile.name : page.name}” e todos os seus botões serão removidos do Deck Studio.`}
              </p>
              {notice?.error && (
                <p role="alert" className="form-error">
                  {notice.text}
                </p>
              )}
              <footer className="dialog-footer">
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={closeModal}
                >
                  Cancelar
                </button>
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => void deleteEntity()}
                >
                  Excluir
                </button>
              </footer>
            </Dialog>
          )}
          {notice && (
            <div
              className={`toast ${notice.error ? "error" : ""}`}
              role={notice.error ? "alert" : "status"}
            >
              {notice.error ? <AlertCircle size={19} /> : <Check size={19} />}
              <span>{notice.text}</span>
              <button
                className="icon-button"
                aria-label="Fechar aviso"
                onClick={() => setNotice(null)}
              >
                <X size={17} />
              </button>
            </div>
          )}
        </div>
      </div>
    </AppearanceContext.Provider>
  );
}
