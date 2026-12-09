import { useEffect, useState } from 'react';
import { type User } from 'firebase/auth';
import {
  CheckCircle2,
  Database,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  Server,
  ShieldAlert,
  Sliders,
  UserCircle2,
} from 'lucide-react';
import type { ServerConfigStatus, UserPreferences } from '../types/incident';

interface SettingsViewProps {
  serverStatus: ServerConfigStatus | null;
  statusLoading: boolean;
  onRefreshStatus: () => void;
  user: User | null;
  authLoading?: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  preferences: UserPreferences;
  onUpdatePreferences: (next: UserPreferences) => Promise<void>;
  onResetDemoWorkspace: () => void;
}

export function SettingsView({
  serverStatus,
  statusLoading,
  onRefreshStatus,
  user,
  authLoading = false,
  onSignIn,
  onSignOut,
  preferences,
  onUpdatePreferences,
  onResetDemoWorkspace,
}: SettingsViewProps) {
  const [displayName, setDisplayName] = useState(preferences.displayName);
  const [defaultRegion, setDefaultRegion] = useState(preferences.defaultRegion);
  const [showDemoData, setShowDemoData] = useState(preferences.showDemoData);
  const [highlightUncertainties, setHighlightUncertainties] = useState(
    preferences.highlightUncertainties
  );
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setAuthError(null);
    }
  }, [user]);

  useEffect(() => {
    setDisplayName(preferences.displayName);
    setDefaultRegion(preferences.defaultRegion);
    setShowDemoData(preferences.showDemoData);
    setHighlightUncertainties(preferences.highlightUncertainties);
  }, [
    preferences.displayName,
    preferences.defaultRegion,
    preferences.showDemoData,
    preferences.highlightUncertainties,
  ]);

  const handleSavePrefs = async () => {
    setSaveFeedback(null);
    setSaveError(null);
    setIsSaving(true);
    try {
      await onUpdatePreferences({
        displayName: displayName.trim() || 'Coordinator',
        defaultRegion: defaultRegion.trim() || 'United States',
        showDemoData,
        highlightUncertainties,
      });
      setSaveFeedback('Preferences saved.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save preferences.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    try {
      await onSignIn();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  };

  const handleGoogleLogout = async () => {
    setAuthError(null);
    try {
      await onSignOut();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-Out failed.');
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#131b3a]">Settings</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Integrations, account, and workspace preferences
        </p>
      </div>

      {/* Top Grid: Firebase + Gemini Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Firebase Connection */}
        <section className="bg-white border border-[#e8e2f8] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#6d28d9]" />
              <h2 className="text-sm font-bold text-[#131b3a]">Firebase Sync</h2>
            </div>
            {user ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#f3effc] border border-[#ddd6fe] text-xs font-semibold text-[#5b21b6]">
                Local Mode
              </span>
            )}
          </div>

          <div className="p-3.5 rounded-lg bg-[#f7f5fc] border border-[#e8e2f8] text-xs space-y-1">
            <div className="font-semibold text-[#131b3a]">
              {user ? user.displayName || 'Authenticated Coordinator' : 'Browser Storage Active'}
            </div>
            <div className="text-slate-500">
              {user ? user.email : 'Sign in with Google for Firestore cloud persistence'}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d6cceb] bg-white text-xs font-semibold text-[#131b3a] hover:bg-[#f7f5fc] disabled:opacity-60"
              >
                {authLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogOut className="w-3.5 h-3.5" />
                )}
                {authLoading ? 'Signing out...' : 'Sign Out'}
              </button>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleLogin}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#6d28d9] text-white text-xs font-semibold hover:bg-[#5b21b6] disabled:opacity-60 transition-colors"
              >
                {authLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogIn className="w-3.5 h-3.5" />
                )}
                {authLoading ? 'Signing in...' : 'Sign in with Google'}
              </button>
            )}
          </div>

          {authError && (
            <p className="text-xs font-medium text-rose-700" role="alert">
              {authError}
            </p>
          )}
        </section>

        {/* Gemini API Configuration Status (Read-only, zero exposed keys) */}
        <section className="bg-white border border-[#e8e2f8] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-[#6d28d9]" />
              <h2 className="text-sm font-bold text-[#131b3a]">Gemini API</h2>
            </div>

            {serverStatus?.geminiConfigured ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Configured
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                <ShieldAlert className="w-3.5 h-3.5" />
                Not Configured
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-lg bg-[#f7f5fc] border border-[#e8e2f8]">
              <span className="text-[11px] text-slate-500 block">Analysis Model</span>
              <span className="font-mono font-semibold text-[#131b3a] block mt-0.5 truncate">
                {serverStatus?.analysisModel ?? 'gemini-4-hydrogen'}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-[#f7f5fc] border border-[#e8e2f8]">
              <span className="text-[11px] text-slate-500 block">Audio Model</span>
              <span className="font-mono font-semibold text-[#131b3a] block mt-0.5 truncate">
                {serverStatus?.transcriptionModel ?? 'gemini-3.5-transcribe'}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Server-side proxy active</span>
            <button
              type="button"
              onClick={onRefreshStatus}
              disabled={statusLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d6cceb] text-xs font-semibold text-[#131b3a] hover:bg-[#f7f5fc]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${statusLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Grid: Account & Preferences */}
      <section className="bg-white border border-[#e8e2f8] rounded-xl p-5 space-y-5">
        <div className="flex items-center justify-between border-b border-[#efeafa] pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#6d28d9]" />
            <h2 className="text-sm font-bold text-[#131b3a]">Account &amp; Preferences</h2>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <UserCircle2 className="w-4 h-4 text-[#6d28d9]" />
            <span>{preferences.displayName}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="pref-name" className="text-xs font-semibold text-[#131b3a]">
              Display Name
            </label>
            <input
              id="pref-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-[#d6cceb] bg-white px-3 py-2 text-sm text-[#131b3a]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="pref-region" className="text-xs font-semibold text-[#131b3a]">
              Default Region
            </label>
            <input
              id="pref-region"
              type="text"
              value={defaultRegion}
              onChange={(e) => setDefaultRegion(e.target.value)}
              className="w-full rounded-lg border border-[#d6cceb] bg-white px-3 py-2 text-sm text-[#131b3a]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <label className="flex items-center gap-2.5 p-3 rounded-lg bg-[#f7f5fc] border border-[#e8e2f8] text-xs font-medium text-[#131b3a] cursor-pointer">
            <input
              type="checkbox"
              checked={showDemoData}
              onChange={(e) => setShowDemoData(e.target.checked)}
              className="rounded border-[#c4b5fd] text-[#6d28d9] focus:ring-[#6d28d9]"
            />
            <span>Include labelled Demo incidents</span>
          </label>

          <label className="flex items-center gap-2.5 p-3 rounded-lg bg-[#f7f5fc] border border-[#e8e2f8] text-xs font-medium text-[#131b3a] cursor-pointer">
            <input
              type="checkbox"
              checked={highlightUncertainties}
              onChange={(e) => setHighlightUncertainties(e.target.checked)}
              className="rounded border-[#c4b5fd] text-[#6d28d9] focus:ring-[#6d28d9]"
            />
            <span>Highlight unverified details</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#efeafa]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSavePrefs}
              disabled={isSaving}
              className="px-4 py-2 rounded-lg bg-[#6d28d9] text-white text-xs font-semibold hover:bg-[#5b21b6] disabled:opacity-60 transition-colors"
            >
              {isSaving ? 'Saving...' : 'Save Preferences'}
            </button>
            {saveFeedback && (
              <span className="text-xs font-medium text-teal-700">{saveFeedback}</span>
            )}
            {saveError && (
              <span className="text-xs font-medium text-rose-700" role="alert">
                {saveError}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              onResetDemoWorkspace();
              setSaveFeedback('Demo edits reset.');
            }}
            className="text-xs font-semibold text-slate-500 hover:text-[#131b3a] underline"
          >
            Reset Demo Edits
          </button>
        </div>
      </section>
    </div>
  );
}
