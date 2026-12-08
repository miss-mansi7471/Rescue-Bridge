import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  FileText,
  LayoutDashboard,
  ListFilter,
  LogIn,
  Map,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import {
  auth,
  createFirestoreIncident,
  deleteFirestoreIncident,
  loadOrCreateUserPreferences,
  saveUserPreferences,
  signInWithGooglePopup,
  signOutUser,
  subscribeUserIncidents,
  updateFirestoreIncident,
} from './lib/firebase';
import type {
  AppView,
  IncidentRecord,
  ServerConfigStatus,
  UserPreferences,
} from './types/incident';
import { DEMO_INCIDENTS } from './data/demoIncidents';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DashboardView } from './components/DashboardView';
import { SmartReportView } from './components/SmartReportView';
import { IncidentsView } from './components/IncidentsView';
import { MapWorkspaceView } from './components/MapWorkspaceView';
import { ReportGeneratorView } from './components/ReportGeneratorView';
import { SettingsView } from './components/SettingsView';

const LOCAL_SAVED_KEY = 'rescuebridge_saved_incidents_v1';
const LOCAL_DEMO_EDITS_KEY = 'rescuebridge_demo_edits_v1';
const LOCAL_PREFS_KEY = 'rescuebridge_prefs_v1';
const SIDEBAR_COLLAPSED_KEY = 'rescuebridge_sidebar_collapsed_v1';

const DEFAULT_PREFS: UserPreferences = {
  displayName: 'Operations Coordinator',
  defaultRegion: 'San Francisco Bay Area (Demo)',
  showDemoData: true,
  highlightUncertainties: true,
};

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'report', label: 'Report Incident', icon: PlusCircle },
  { id: 'incidents', label: 'Incidents', icon: ListFilter },
  { id: 'map', label: 'Incident Map', icon: Map },
  { id: 'reports-pdf', label: 'Reports', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'RB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function RescueBridgeWorkspace() {
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() =>
    loadJsonStorage<boolean>(SIDEBAR_COLLAPSED_KEY, false)
  );

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [cloudIncidents, setCloudIncidents] = useState<IncidentRecord[]>([]);
  const [localSavedIncidents, setLocalSavedIncidents] = useState<IncidentRecord[]>(() =>
    loadJsonStorage<IncidentRecord[]>(LOCAL_SAVED_KEY, [])
  );
  const [demoEdits, setDemoEdits] = useState<Record<string, Partial<IncidentRecord>>>(() =>
    loadJsonStorage<Record<string, Partial<IncidentRecord>>>(LOCAL_DEMO_EDITS_KEY, {})
  );
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    loadJsonStorage<UserPreferences>(LOCAL_PREFS_KEY, DEFAULT_PREFS)
  );

  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>('DEMO-101');
  const [autoOpenDrawer, setAutoOpenDrawer] = useState(false);
  const [serverStatus, setServerStatus] = useState<ServerConfigStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, JSON.stringify(sidebarCollapsed));
    } catch {
      // Ignore storage errors
    }
  }, [sidebarCollapsed]);

  const fetchServerStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await fetch('/api/config/status');
      if (res.ok) {
        const data = (await res.json()) as ServerConfigStatus;
        setServerStatus(data);
      }
    } catch {
      // Ignore offline transient error
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchServerStatus();
  }, [fetchServerStatus]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      setCloudIncidents([]);
      return;
    }

    let cancelled = false;
    loadOrCreateUserPreferences(user, DEFAULT_PREFS)
      .then((loadedPrefs) => {
        if (!cancelled) setPreferences(loadedPrefs);
      })
      .catch((err) => {
        if (!cancelled) {
          setSyncError(err instanceof Error ? err.message : 'Failed to load user preferences.');
        }
      });

    const unsub = subscribeUserIncidents(
      user.uid,
      (records) => {
        setCloudIncidents(records);
        setSyncError(null);
      },
      (err) => {
        setSyncError(err.message);
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, user]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_SAVED_KEY, JSON.stringify(localSavedIncidents));
    } catch {
      // Ignore storage quota issues
    }
  }, [localSavedIncidents]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_DEMO_EDITS_KEY, JSON.stringify(demoEdits));
    } catch {
      // Ignore
    }
  }, [demoEdits]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore
    }
  }, [preferences]);

  const effectiveDemoIncidents = useMemo(
    () =>
      DEMO_INCIDENTS.map((demo) => ({
        ...demo,
        ...(demoEdits[demo.id] ?? {}),
      })),
    [demoEdits]
  );

  const allIncidents = useMemo(() => {
    const userRecords = user ? cloudIncidents : localSavedIncidents;
    const base = preferences.showDemoData
      ? [...userRecords, ...effectiveDemoIncidents]
      : userRecords;
    return base;
  }, [user, cloudIncidents, localSavedIncidents, preferences.showDemoData, effectiveDemoIncidents]);

  const handleSaveNewIncident = async (record: IncidentRecord) => {
    if (user) {
      await createFirestoreIncident(record, user.uid);
    } else {
      setLocalSavedIncidents((prev) => [record, ...prev]);
    }
    setSelectedIncidentId(record.id);
  };

  const handleUpdateIncident = async (
    incidentId: string,
    updates: Partial<IncidentRecord>
  ) => {
    const target = allIncidents.find((i) => i.id === incidentId);
    if (!target) return;

    if (target.isDemo) {
      setDemoEdits((prev) => ({
        ...prev,
        [incidentId]: {
          ...(prev[incidentId] ?? {}),
          ...updates,
          updatedAt: new Date().toISOString(),
        },
      }));
      return;
    }

    if (user) {
      await updateFirestoreIncident(incidentId, updates);
    } else {
      setLocalSavedIncidents((prev) =>
        prev.map((item) =>
          item.id === incidentId
            ? { ...item, ...updates, updatedAt: new Date().toISOString() }
            : item
        )
      );
    }
  };

  const handleDeleteIncident = async (incidentId: string) => {
    const target = allIncidents.find((i) => i.id === incidentId);
    if (!target || target.isDemo) return;

    if (user) {
      await deleteFirestoreIncident(incidentId);
    } else {
      setLocalSavedIncidents((prev) => prev.filter((item) => item.id !== incidentId));
    }
    setSelectedIncidentId(DEMO_INCIDENTS[0]?.id ?? null);
  };

  const handleUpdatePreferences = async (next: UserPreferences) => {
    setPreferences(next);
    if (user) {
      await saveUserPreferences(user.uid, next);
    }
  };

  const handleResetDemoWorkspace = () => {
    setDemoEdits({});
    localStorage.removeItem(LOCAL_DEMO_EDITS_KEY);
  };

  const navigateTo = (view: AppView, openDrawer = false) => {
    setAutoOpenDrawer(openDrawer);
    setActiveView(view);
    setMobileNavOpen(false);
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeView)?.label ?? 'Dashboard';
  const profileDisplayName = user?.displayName || preferences.displayName || 'Coordinator';
  const profileInitials = getInitials(profileDisplayName);

  return (
    <div className="min-h-screen bg-[#f7f5fc] text-[#131b3a] flex flex-col lg:flex-row">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#e8e2f8] transition-[width] duration-200 z-30 ${
          sidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-60'
        }`}
      >
        <div
          className={`h-14 border-b border-[#efeafa] flex items-center shrink-0 ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            title="RescueBridge — From Chaos to Action"
            className="flex items-center gap-2.5 min-w-0 text-left focus-visible:outline-2 focus-visible:outline-[#6d28d9] rounded-lg"
          >
            <div className="w-8 h-8 rounded-lg bg-[#6d28d9] flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 text-white" aria-hidden="true" />
            </div>
            {!sidebarCollapsed && (
              <span className="font-display font-bold text-base tracking-tight text-[#131b3a] whitespace-nowrap truncate">
                RescueBridge
              </span>
            )}
          </button>

          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-md text-slate-400 hover:text-[#131b3a] hover:bg-[#f3effc] transition-colors"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 px-2.5 py-3 space-y-1" aria-label="Primary workspace navigation">
          {sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="w-full flex items-center justify-center p-2.5 mb-2 rounded-lg text-slate-500 hover:text-[#131b3a] hover:bg-[#f3effc] transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                title={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center rounded-lg text-sm transition-colors whitespace-nowrap ${
                  sidebarCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5'
                } ${
                  isActive
                    ? 'bg-[#f3effc] text-[#5b21b6] font-semibold'
                    : 'text-slate-600 font-medium hover:bg-[#f7f5fc] hover:text-[#131b3a]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#6d28d9]' : 'text-slate-500'}`}
                  aria-hidden="true"
                />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Compact Profile Footer */}
        <div className="p-3 border-t border-[#efeafa] space-y-2">
          {sidebarCollapsed ? (
            <button
              type="button"
              onClick={() => navigateTo('settings')}
              title={`${profileDisplayName} · ${user ? 'Cloud Sync' : 'Local Mode'}`}
              aria-label="Account and workspace settings"
              className="w-full flex items-center justify-center p-1 rounded-lg hover:bg-[#f3effc] transition-colors"
            >
              <div className="w-9 h-9 rounded-lg bg-[#131b3a] text-white text-xs font-bold flex items-center justify-center">
                {profileInitials}
              </div>
            </button>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => navigateTo('settings')}
                className="w-full flex items-center gap-2.5 p-2 rounded-lg hover:bg-[#f7f5fc] transition-colors text-left"
              >
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={profileDisplayName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-lg object-cover shrink-0 border border-[#e3dbf5]"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-[#131b3a] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {profileInitials}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#131b3a] truncate">
                    {profileDisplayName}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {user ? 'Firestore Sync' : 'Local Workspace'}
                  </div>
                </div>
              </button>

              {!user && (
                <button
                  type="button"
                  onClick={() => signInWithGooglePopup().catch(() => {})}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f3effc] hover:bg-[#ebe4fa] text-xs font-semibold text-[#5b21b6] transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  Sign In
                </button>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#131b3a]/40 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white text-[#131b3a] flex flex-col z-10 border-r border-[#e8e2f8]">
            <div className="px-4 h-14 border-b border-[#efeafa] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#6d28d9] flex items-center justify-center">
                  <Shield className="w-4 h-4 text-white" aria-hidden="true" />
                </div>
                <span className="font-display font-bold text-base">RescueBridge</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-slate-500 hover:bg-[#f3effc]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-3 space-y-1" aria-label="Mobile navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                      isActive
                        ? 'bg-[#f3effc] text-[#5b21b6] font-semibold'
                        : 'text-slate-600 font-medium hover:bg-[#f7f5fc]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#6d28d9]' : 'text-slate-500'}`}
                    />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#efeafa] flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#131b3a] text-white text-xs font-bold flex items-center justify-center shrink-0">
                {profileInitials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold truncate">{profileDisplayName}</div>
                <div className="text-[11px] text-slate-500">
                  {user ? 'Firestore Sync' : 'Local Workspace'}
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ${
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-60'
        }`}
      >
        {/* Clean Top Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-[#e8e2f8] px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#131b3a] hover:bg-[#f3effc]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-semibold text-[#131b3a] whitespace-nowrap truncate">
              <span className="hidden sm:inline text-slate-500 font-medium">
                RescueBridge <span className="mx-1.5 text-slate-300">/</span>
              </span>
              <span className="text-[#131b3a]">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
              {user ? 'Cloud Sync' : 'Local Demo'}
            </span>
            <button
              type="button"
              onClick={() => navigateTo('report')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#6d28d9] text-white text-xs font-semibold hover:bg-[#5b21b6] transition-colors whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Report</span>
              <span className="hidden sm:inline">Report Incident</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1400px] w-full mx-auto space-y-5">
          {syncError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800"
            >
              Sync notice: {syncError}
            </div>
          )}

          {activeView === 'dashboard' && (
            <DashboardView
              incidents={allIncidents}
              onNavigate={navigateTo}
              onSelectIncident={(inc) => {
                setSelectedIncidentId(inc.id);
                navigateTo('incidents', true);
              }}
            />
          )}

          {activeView === 'report' && (
            <SmartReportView
              ownerId={user?.uid ?? 'local-workspace'}
              geminiConfigured={serverStatus?.geminiConfigured ?? null}
              onSaveIncident={handleSaveNewIncident}
              onOpenReportGenerator={(inc) => {
                setSelectedIncidentId(inc.id);
                navigateTo('reports-pdf');
              }}
            />
          )}

          {activeView === 'incidents' && (
            <IncidentsView
              incidents={allIncidents}
              selectedIncidentId={selectedIncidentId}
              autoOpenDrawer={autoOpenDrawer}
              onSelectIncidentId={setSelectedIncidentId}
              onUpdateIncident={handleUpdateIncident}
              onDeleteIncident={handleDeleteIncident}
              onOpenReportGenerator={(inc) => {
                setSelectedIncidentId(inc.id);
                navigateTo('reports-pdf');
              }}
            />
          )}

          {activeView === 'map' && (
            <MapWorkspaceView
              incidents={allIncidents}
              onInspectIncident={(inc) => {
                setSelectedIncidentId(inc.id);
                navigateTo('incidents', true);
              }}
              onOpenReportGenerator={(inc) => {
                setSelectedIncidentId(inc.id);
                navigateTo('reports-pdf');
              }}
            />
          )}

          {activeView === 'reports-pdf' && (
            <ReportGeneratorView
              incidents={allIncidents}
              selectedIncidentId={selectedIncidentId}
              onSelectIncidentId={setSelectedIncidentId}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              serverStatus={serverStatus}
              statusLoading={statusLoading}
              onRefreshStatus={fetchServerStatus}
              user={user}
              onSignIn={async () => {
                await signInWithGooglePopup();
              }}
              onSignOut={signOutUser}
              preferences={preferences}
              onUpdatePreferences={handleUpdatePreferences}
              onResetDemoWorkspace={handleResetDemoWorkspace}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RescueBridgeWorkspace />
    </ErrorBoundary>
  );
}
