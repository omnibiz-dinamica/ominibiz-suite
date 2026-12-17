import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Shield, LogOut, Moon, Sun, Menu, X, ChevronDown, Repeat, LifeBuoy, UserCircle } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { NewTicketDialog } from "@/components/support/NewTicketDialog";
import { PendingDocumentsModal } from "@/components/perfil/PendingDocumentsModal";
import {
  DEFAULT_ENABLED_MODULES,
  isModuleEnabled,
  moduleForPath,
  normalizeModules,
  normalizeBusinessVertical,
} from "@/lib/locale";
import { resolveAvailableNavigation, type NavGroup } from "@/lib/navigation";
import { getAppVersion } from "@/lib/app-version";
import { appReleaseLabel, appVersionDetails } from "@/lib/app-release";
import { useT } from "@/i18n";
import { LanguageProfileSync, LanguageSwitcher } from "@/components/LanguageSwitcher";
import { latestChangeId } from "@/lib/change-log";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatWallDate, formatWallTime } from "@/lib/wall-clock";

function detectBrowser(): { name: string; version: string } {
  if (typeof navigator === "undefined") return { name: "ssr", version: "" };
  const ua = navigator.userAgent;
  // Order matters: Edge/Opera/Brave impersonate Chrome UA
  const tests: Array<[string, RegExp]> = [
    ["Edge", /Edg\/([\d.]+)/],
    ["Opera", /OPR\/([\d.]+)/],
    ["Firefox", /Firefox\/([\d.]+)/],
    ["Chrome", /Chrome\/([\d.]+)/],
    ["Safari", /Version\/([\d.]+).*Safari/],
  ];
  for (const [name, re] of tests) {
    const m = ua.match(re);
    if (m) return { name, version: m[1] };
  }
  return { name: "unknown", version: "" };
}

function DeploymentDiagnostics() {
  const showDiagnostics = import.meta.env.DEV || import.meta.env.VITE_SHOW_DIAGNOSTICS === "true";
  const version = getAppVersion();
  const host = typeof window !== "undefined" ? window.location.host : "ssr";
  const env =
    /(^|\.)id-preview--/.test(host) || /(^|\.)preview--/.test(host)
      ? "preview"
      : host.includes("localhost")
        ? "local"
        : "prod";
  const isStandalone =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(display-mode: standalone)").matches ||
      // @ts-expect-error iOS Safari
      window.navigator?.standalone === true);
  const swSupported = typeof navigator !== "undefined" && "serviceWorker" in navigator;
  const [swCount, setSwCount] = useState<number | null>(null);
  const { name: browser, version: browserVersion } = detectBrowser();

  useEffect(() => {
    if (!showDiagnostics || !swSupported) return;
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => setSwCount(regs.length))
      .catch(() => setSwCount(-1));
  }, [showDiagnostics, swSupported]);

  if (!showDiagnostics) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
      <span className="font-sans">OmniBiz · Diagnóstico</span>
      <span>
        {appReleaseLabel()} · build {version.buildId} · commit {version.shortCommitSha} · env {env} · host {host} · {browser}{" "}
        {browserVersion} · pwa {isStandalone ? "on" : "off"} · sw{" "}
        {swCount === null ? "?" : swCount === -1 ? "err" : swCount}
      </span>
    </div>
  );
}

const GROUPS_STORAGE_KEY = "omnibiz:sidebar:groups:v2";
const FORCE_MENU_CLOSED_KEY = "omnibiz:force-mobile-menu-closed";
const MOBILE_QUERY = "(max-width: 767px)";
export function AppLayout({ children }: { children?: ReactNode }) {
  const { user, isManager, isSuperAdmin, currentCompanyId, signOut, effectiveRole, switchCompany, initialized } =
    useAuth();
  const { theme, toggle } = useTheme();
  const { t, lang } = useT();
  const nav = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [breakpointReady, setBreakpointReady] = useState(false);
  const qc = useQueryClient();
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const visibleCommit = getAppVersion().buildId;
  // 11092026-005a — etiqueta funcional da última alteração (não substitui build/commit).
  const changeId = latestChangeId();

  const superAdminOperating = isSuperAdmin && !!currentCompanyId;

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const sync = () => {
      const nextIsMobile = mq.matches;
      setIsMobile(nextIsMobile);
      setBreakpointReady(true);
      if (nextIsMobile) setOpen(false);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [path, effectiveRole, currentCompanyId, user?.id]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const shouldForceClosed = window.sessionStorage.getItem(FORCE_MENU_CLOSED_KEY) === "1";
    if (!shouldForceClosed) return;
    window.sessionStorage.removeItem(FORCE_MENU_CLOSED_KEY);
    setOpen(false);
    document.body.style.overflow = "";
  }, []);

  useEffect(() => {
    if (!breakpointReady || !isMobile) {
      document.body.style.overflow = "";
      return;
    }
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [breakpointReady, isMobile, open]);

  const { data: activeCompany, isFetched: companyFetched } = useQuery({
    queryKey: ["active-company-name", currentCompanyId],
    enabled: !!currentCompanyId,
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase.from("companies" as any) as any)
        .select("id, name, enabled_modules, business_vertical")
        .eq("id", currentCompanyId!)
        .maybeSingle();
      return data as {
        id: string;
        name: string;
        enabled_modules?: string[] | null;
        business_vertical?: string | null;
      } | null;
    },
  });
  const businessVertical = useMemo(
    () => normalizeBusinessVertical(activeCompany?.business_vertical ?? null),
    [activeCompany],
  );
  const enabledModules = useMemo(
    () =>
      normalizeModules(
        (activeCompany as { enabled_modules?: string[] | null } | null)?.enabled_modules ?? DEFAULT_ENABLED_MODULES,
      ),
    [activeCompany],
  );

  const { data: hasVehicle = false } = useQuery({
    queryKey: ["my-vehicle-count", user?.id],
    enabled: !!user?.id && effectiveRole === "employee",
    queryFn: async () => {
      const { count } = await supabase
        .from("vehicle_assignments")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user!.id);
      return (count ?? 0) > 0;
    },
  });

  const { data: unreadNotifications = 0 } = useQuery({
    queryKey: ["notifications-unread-count", user?.id, currentCompanyId],
    enabled: !!user?.id,
    queryFn: async () => {
      const query = supabase
        .from("notifications" as never)
        .select("*", { count: "exact", head: true })
        .eq("user_id", user!.id);
      if (currentCompanyId) query.eq("company_id", currentCompanyId);
      const { count, error } = await query.is("read_at", null).not("state", "in", "(resolvida,arquivada)");
      if (error) throw error;
      if (!currentCompanyId || !isManager) return count ?? 0;
      const { count: vacationCount, error: vacationError } = await (supabase as any)
        .from("vacation_manager_queue")
        .select("*", { count: "exact", head: true })
        .eq("company_id", currentCompanyId)
        .eq("kind", "queue")
        .neq("state", "resolved");
      if (vacationError) throw vacationError;
      return (count ?? 0) + (vacationCount ?? 0);
    },
  });

  // Badge de app (PWA): reflete notificações não lidas no ícone instalado.
  useEffect(() => {
    const n = navigator as Navigator & {
      setAppBadge?: (n?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    try {
      if (unreadNotifications > 0) {
        void n.setAppBadge?.(unreadNotifications)?.catch(() => {});
      } else {
        void n.clearAppBadge?.()?.catch(() => {});
      }
    } catch {
      /* ignora ambientes sem suporte */
    }
  }, [unreadNotifications]);

  // Contexto necessário para resolver a navegação. Loading NUNCA é tratado
  // como "sem permissão" (ADR-030).
  const contextReady = initialized && !!effectiveRole && (!currentCompanyId || companyFetched);

  const { ready: navReady, groups } = useMemo(() => {
    const resolved = resolveAvailableNavigation({
      effectiveRole,
      isSuperAdmin,
      companyId: currentCompanyId,
      vertical: businessVertical,
      enabledModules,
      employeeHasVehicle: hasVehicle,
      contextReady,
    });
    return {
      ready: resolved.ready,
      groups: resolved.groups.map((group) => ({
        ...group,
        items: group.items.map((item) =>
          item.to === "/app/notificacoes" ? { ...item, badge: unreadNotifications } : item,
        ),
      })) as NavGroup[],
    };
  }, [
    effectiveRole,
    isSuperAdmin,
    currentCompanyId,
    businessVertical,
    enabledModules,
    hasVehicle,
    contextReady,
    unreadNotifications,
  ]);

  useEffect(() => {
    if (!contextReady) return;
    if (!currentCompanyId || path === "/app" || path.startsWith("/app/admin")) return;
    const module = moduleForPath(path);
    if (!module || isModuleEnabled(enabledModules, module)) return;
    toast.error("Módulo desativado para esta empresa.");
    nav({ to: "/app" });
  }, [contextReady, currentCompanyId, enabledModules, nav, path]);

  // Collapsible group state, persisted in localStorage.
  // Initialise empty to avoid SSR/client hydration mismatch, then hydrate from storage.
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const collapsedHydrated = useRef(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(GROUPS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, boolean>;
        // Só persistimos estado booleano válido; qualquer lixo é descartado.
        const clean: Record<string, boolean> = {};
        for (const [k, v] of Object.entries(parsed ?? {})) if (v === true) clean[k] = true;
        setCollapsed(clean);
      }
      window.localStorage.removeItem("omnibiz:sidebar:groups:v1");
    } catch {
      /* ignore */
    } finally {
      collapsedHydrated.current = true;
    }
  }, []);

  useEffect(() => {
    if (!collapsedHydrated.current) return;
    try {
      window.localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(collapsed));
    } catch {
      /* ignore quota errors */
    }
  }, [collapsed]);

  // Auto-expand the group that contains the active route.
  useEffect(() => {
    const activeGroup = groups.find((g) =>
      g.items.some((it) => path === it.to || (it.to !== "/app" && path.startsWith(it.to))),
    );
    if (activeGroup && collapsed[activeGroup.id]) {
      setCollapsed((prev) => ({ ...prev, [activeGroup.id]: false }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, groups.length]);

  // Scroll-shadow indicator on the rolling nav area.
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [showBottomShadow, setShowBottomShadow] = useState(false);
  const [showTopShadow, setShowTopShadow] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => {
      setShowTopShadow(el.scrollTop > 4);
      setShowBottomShadow(el.scrollTop + el.clientHeight < el.scrollHeight - 4);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [groups]);

  const roleBadge =
    effectiveRole === "super_admin"
      ? { label: "Super Admin", tone: "bg-destructive/15 text-destructive" }
      : effectiveRole === "manager"
        ? { label: "Gestor", tone: "bg-primary/15 text-primary-ink" }
        : effectiveRole === "employee"
          ? { label: "Funcionário", tone: "bg-success/15 text-success" }
          : null;

  return (
    <div className="flex min-h-screen overflow-x-hidden bg-background text-foreground">
      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex h-[100dvh] w-64 flex-col border-r border-sidebar-border bg-sidebar transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0",
          "max-w-[85vw] md:max-w-none",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* Fixed header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-sidebar-border px-5">
          <Link to="/app" className="flex items-center gap-2">
            <img src="/logo-mark.png" alt="Dinâmica Solução" className="h-8 w-auto" />
            <span className="font-display text-lg font-semibold tracking-tight">OmniBiz</span>
            {/* Versão visível a todos; build, data e commit nos detalhes (app-release.ts). */}
            <span
              className="mt-1 font-mono text-[10px] text-muted-foreground"
              title={appVersionDetails(getAppVersion())}
              data-testid="app-release"
            >
              {appReleaseLabel()}
            </span>
          </Link>
          <button className="md:hidden" onClick={() => setOpen(false)} aria-label={t("Fechar menu")}>
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Fixed profile / context */}
        {(roleBadge || superAdminOperating) && (
          <div className="shrink-0 space-y-2 border-b border-sidebar-border/60 px-3 py-3">
            {roleBadge && (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide",
                  roleBadge.tone,
                )}
              >
                <Shield className="h-3 w-3" /> {t(roleBadge.label)}
              </span>
            )}
            {superAdminOperating && activeCompany?.name && (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 px-2.5 py-1.5 text-[11px] font-medium text-destructive">
                <div className="text-[9px] uppercase tracking-wide opacity-80">Empresa ativa</div>
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate">{activeCompany.name}</span>
                  <span className="shrink-0 font-mono text-[9px] opacity-80">
                    commit {visibleCommit}
                    {changeId ? ` · ${changeId}` : ""}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Scrollable navigation */}
        <div className="relative min-h-0 flex-1">
          <div ref={scrollRef} className="h-full overflow-y-auto overscroll-contain px-2 py-3">
            <nav className="space-y-4">
              {!navReady && (
                <div className="space-y-2" aria-busy="true" aria-label="Carregando navegação">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="h-9 animate-pulse rounded-lg bg-sidebar-accent/60" />
                  ))}
                </div>
              )}
              {navReady &&
                groups.map((group) => {
                  const isCollapsed = collapsed[group.id] ?? false;
                  const groupHasActive = group.items.some(
                    (it) => path === it.to || (it.to !== "/app" && path.startsWith(it.to)),
                  );
                  return (
                    <div key={group.id}>
                      <button
                        type="button"
                        onClick={() => setCollapsed((prev) => ({ ...prev, [group.id]: !isCollapsed }))}
                        className={cn(
                          "group flex w-full items-center justify-between rounded px-2 py-1 text-[10px] font-semibold uppercase tracking-wider transition-colors",
                          groupHasActive
                            ? "text-sidebar-foreground"
                            : "text-muted-foreground hover:text-sidebar-foreground",
                        )}
                        aria-expanded={!isCollapsed}
                      >
                        <span>{t(group.label)}</span>
                        <ChevronDown
                          className={cn("h-3 w-3 transition-transform", isCollapsed ? "-rotate-90" : "rotate-0")}
                        />
                      </button>
                      {!isCollapsed && (
                        <ul className="mt-1 space-y-0.5">
                          {group.items.map((it) => {
                            const active = path === it.to || (it.to !== "/app" && path.startsWith(it.to));
                            const Icon = it.icon;
                            return (
                              <li key={it.to}>
                                <Link
                                  to={it.to}
                                  onClick={() => setOpen(false)}
                                  className={cn(
                                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                                    active
                                      ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                                      : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                                  )}
                                >
                                  <Icon className="h-4 w-4 shrink-0" />
                                  <span className="flex-1 truncate">{t(it.label)}</span>
                                  {it.soon && (
                                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">
                                      {t("em breve")}
                                    </span>
                                  )}
                                  {!it.soon && it.badge ? (
                                    <span className="min-w-5 rounded-full bg-destructive px-1.5 py-0.5 text-center text-[10px] font-semibold leading-none text-destructive-foreground">
                                      {it.badge > 99 ? "99+" : it.badge}
                                    </span>
                                  ) : null}
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                })}

              {navReady && isSuperAdmin && !currentCompanyId && (
                <div className="rounded-lg border border-sidebar-border bg-sidebar-accent/60 p-3 text-xs text-sidebar-foreground">
                  Abra <strong>Empresas</strong>, crie ou selecione uma para operar usuários, clientes e tarefas.
                </div>
              )}
            </nav>
          </div>

          {/* Scroll shadow indicators */}
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute inset-x-0 top-0 h-4 bg-gradient-to-b from-sidebar to-transparent transition-opacity",
              showTopShadow ? "opacity-100" : "opacity-0",
            )}
          />
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-sidebar to-transparent transition-opacity",
              showBottomShadow ? "opacity-100" : "opacity-0",
            )}
          />
        </div>

        {/* Fixed footer — sempre visível, respeitando a safe area do browser mobile */}
        <div
          className="shrink-0 space-y-1 border-t border-sidebar-border bg-sidebar p-3"
          style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
        >
          <div className="mb-1 px-2 text-xs text-muted-foreground truncate">{user?.email}</div>
          <Button variant="ghost" size="sm" className="w-full justify-start md:hidden" asChild>
            <Link to="/app/perfil" onClick={() => setOpen(false)}>
              <UserCircle className="mr-2 h-4 w-4" /> Perfil
            </Link>
          </Button>
          {superAdminOperating && (
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-start border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={async () => {
                await switchCompany(null);
                qc.invalidateQueries();
                toast.success(t("Saiu do modo operacional"));
                nav({ to: "/app/admin" });
              }}
            >
              <Repeat className="mr-2 h-4 w-4" /> {t("Trocar empresa")}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start"
            onClick={async () => {
              await signOut();
              nav({ to: "/login" });
            }}
          >
            <LogOut className="mr-2 h-4 w-4" /> {t("Sair")}
          </Button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {open && isMobile && (
        <button
          type="button"
          aria-label={t("Fechar menu")}
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Main */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col md:pl-0">
        <header className="sticky top-0 z-20 flex min-w-0 h-16 items-center gap-2 border-b border-border bg-background/80 px-3 backdrop-blur sm:gap-3 sm:px-4 md:px-8">
          <button
            className="md:hidden"
            onClick={() => setOpen(true)}
            aria-label={t("Abrir menu")}
            disabled={!breakpointReady}
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            {superAdminOperating && (
              <div className="flex min-w-0 flex-wrap items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-2 py-1.5 text-[11px] font-medium text-destructive sm:gap-2 sm:px-3 sm:text-xs">
                <Shield className="h-3.5 w-3.5" />
                <span className="min-w-0 flex-1 truncate">
                  {t("MODO SUPER ADMIN — Empresa ativa:")} <strong>{activeCompany?.name ?? "..."}</strong>
                  <span className="ml-1.5 font-mono text-[10px] opacity-80">commit {visibleCommit}</span>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-auto h-7 shrink-0 border-destructive/40 px-2 text-[10px] sm:text-[11px]"
                  onClick={async () => {
                    await switchCompany(null);
                    qc.invalidateQueries();
                    toast.success(t("Saiu do modo operacional"));
                    nav({ to: "/app/admin" });
                  }}
                >
                  {t("Sair da empresa")}
                </Button>
              </div>
            )}
          </div>
          <LanguageSwitcher />
          <Button variant="ghost" size="icon" onClick={toggle} aria-label={t("Alternar tema")}>
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          {effectiveRole !== "employee" && effectiveRole !== null && (
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={() => setReportDialogOpen(true)}
              disabled={!currentCompanyId}
              title={
                !currentCompanyId ? t("Selecione uma empresa antes de reportar") : t("Reportar problema nesta tela")
              }
            >
              <LifeBuoy className="mr-1.5 h-4 w-4" /> {t("Reportar problema")}
            </Button>
          )}
        </header>
        <main className="min-w-0 flex-1 px-3 py-6 sm:px-4 md:px-8 md:py-10">
          {/* 22/11/2026: ao mudar de língua, a página é redesenhada (textos com tr()). */}
          <div key={lang} className="contents">
            {children ?? <Outlet />}
          </div>
        </main>
        {(import.meta.env.DEV || import.meta.env.VITE_SHOW_DIAGNOSTICS === "true") && (
          <footer className="border-t border-border bg-muted/30 px-4 py-2 text-[10px] text-muted-foreground md:px-8">
            <DeploymentDiagnostics />
          </footer>
        )}
      </div>

      {user?.id && !isManager && isModuleEnabled(enabledModules, "extra_work") && (
        <ExtraWorkInviteModal userId={user.id} />
      )}

      {/* Documentos que o gestor marcou para o funcionário ler ou assinar. */}
      {user?.id && currentCompanyId && <PendingDocumentsModal userId={user.id} companyId={currentCompanyId} />}
      <LanguageProfileSync />

      <NewTicketDialog
        open={reportDialogOpen}
        onOpenChange={setReportDialogOpen}
        defaultType="erro"
        defaultTitle=""
        defaultModule={typeof window !== "undefined" ? window.location.pathname.replace(/^\/app\/?/, "") : ""}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Trabalho Extra (módulo extra_work): modal do convite em tempo real  */
/* ------------------------------------------------------------------ */

type ExtraInviteRow = {
  id: string;
  status: string;
  extra_works: {
    id: string;
    title: string;
    description: string | null;
    slots: number;
    status: string;
    extra_work_days: { starts_at: string; ends_at: string }[] | null;
  } | null;
};

const EXTRA_DISMISSED_KEY = "extra-work-dismissed-invites";

function ExtraWorkInviteModal({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const [dismissed, setDismissed] = useState<string[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(EXTRA_DISMISSED_KEY) ?? "[]") as string[];
    } catch {
      return [];
    }
  });
  const [busy, setBusy] = useState(false);

  const { data: invites } = useQuery({
    queryKey: ["extra-work-my-invites", userId],
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("extra_work_invites")
        .select(
          "id, status, invited_at, responded_at, extra_works(id, title, description, slots, status, extra_work_days(starts_at, ends_at))",
        )
        .eq("user_id", userId)
        .order("invited_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as ExtraInviteRow[];
    },
  });

  // Convite novo (ou vagas preenchidas/cancelado) chega como notificação: atualiza na hora.
  useEffect(() => {
    const channel = supabase
      .channel("extra-work-invites:" + userId)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: "user_id=eq." + userId },
        (payload: { new?: { event?: string } }) => {
          if (String(payload.new?.event ?? "").startsWith("extra_work")) {
            qc.invalidateQueries({ queryKey: ["extra-work-my-invites"] });
          }
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, qc]);

  const current = (invites ?? []).find(
    (i) => i.status === "enviado" && i.extra_works?.status === "aberto" && !dismissed.includes(i.id),
  );

  const dismiss = (id: string) => {
    const next = [...dismissed, id];
    setDismissed(next);
    try {
      sessionStorage.setItem(EXTRA_DISMISSED_KEY, JSON.stringify(next));
    } catch {
      /* armazenamento indisponível: fecha só nesta sessão */
    }
  };

  const respond = async (accept: boolean) => {
    if (!current) return;
    setBusy(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any).rpc("extra_work_respond", { _invite_id: current.id, _accept: accept });
      if (error) throw error;
      toast.success(accept ? "Aceite! As tarefas foram criadas em Minhas Tarefas." : "Convite recusado.");
      qc.invalidateQueries({ queryKey: ["tasks"] });
    } catch (e) {
      toast.error(String((e as { message?: string })?.message ?? e).replace(/^MODULE_NOT_ENABLED:\s*/, ""));
    } finally {
      qc.invalidateQueries({ queryKey: ["extra-work-my-invites"] });
      setBusy(false);
    }
  };

  if (!current || !current.extra_works) return null;
  const w = current.extra_works;
  const days = [...(w.extra_work_days ?? [])].sort((a, b) => a.starts_at.localeCompare(b.starts_at));

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o && !busy) dismiss(current.id);
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Trabalho extra disponível</DialogTitle>
          <DialogDescription>
            {w.slots === 1 ? "1 vaga" : w.slots + " vagas"} · os primeiros a aceitar ficam com as vagas.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 text-sm">
          <div className="font-medium">{w.title}</div>
          <ul className="space-y-0.5 text-muted-foreground">
            {days.map((d) => (
              <li key={d.starts_at}>
                {formatWallDate(d.starts_at)} · {formatWallTime(d.starts_at)}–{formatWallTime(d.ends_at)}
              </li>
            ))}
          </ul>
          {w.description && <div>{w.description}</div>}
          {days.length > 1 && <div className="text-xs text-muted-foreground">Ao aceitar, fica com todos os dias.</div>}
        </div>
        <DialogFooter className="flex-wrap gap-2 sm:gap-2">
          <Button variant="ghost" disabled={busy} onClick={() => dismiss(current.id)}>
            Depois
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => respond(false)}>
            Recusar
          </Button>
          <Button disabled={busy} onClick={() => respond(true)}>
            {busy ? "A enviar..." : "Aceitar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
