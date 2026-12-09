import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Edit3,
  Eye,
  FileText,
  HelpCircle,
  ImageOff,
  ListChecks,
  MapPin,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  IncidentCategory,
  IncidentPriority,
  IncidentRecord,
  IncidentStatus,
} from '../types/incident';
import {
  filterAndSortIncidents,
  formatCompactDate,
  INCIDENT_CATEGORIES,
  INCIDENT_PRIORITIES,
  INCIDENT_STATUSES,
  parseOptionalCoordinates,
} from '../utils/incidentLogic';
import { PriorityBadge, StatusIndicator } from './PriorityTag';
import { ActionPlannerPanel } from './ActionPlannerPanel';

interface IncidentsViewProps {
  incidents: IncidentRecord[];
  selectedIncidentId: string | null;
  autoOpenDrawer?: boolean;
  onSelectIncidentId: (id: string | null) => void;
  onUpdateIncident: (
    incidentId: string,
    updates: Partial<IncidentRecord>
  ) => Promise<void>;
  onDeleteIncident: (incidentId: string) => Promise<void>;
  onOpenReportGenerator: (incident: IncidentRecord) => void;
}

type DrawerTab = 'overview' | 'actions' | 'edit';

export function IncidentsView({
  incidents,
  selectedIncidentId,
  autoOpenDrawer = false,
  onSelectIncidentId,
  onUpdateIncident,
  onDeleteIncident,
  onOpenReportGenerator,
}: IncidentsViewProps) {
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<IncidentPriority | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<IncidentStatus | 'All'>('All');
  const [categoryFilter, setCategoryFilter] = useState<IncidentCategory | 'All'>('All');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'demo' | 'saved'>('all');

  const [drawerOpen, setDrawerOpen] = useState(autoOpenDrawer);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('overview');

  useEffect(() => {
    if (autoOpenDrawer) {
      setDrawerOpen(true);
      setDrawerTab('overview');
    }
  }, [autoOpenDrawer]);

  const filteredIncidents = useMemo(
    () =>
      filterAndSortIncidents(incidents, {
        search,
        priority: priorityFilter,
        status: statusFilter,
        category: categoryFilter,
        source: sourceFilter,
      }),
    [incidents, search, priorityFilter, statusFilter, categoryFilter, sourceFilter]
  );

  const selectedIncident = useMemo(
    () =>
      incidents.find((inc) => inc.id === selectedIncidentId) ??
      filteredIncidents[0] ??
      null,
    [incidents, selectedIncidentId, filteredIncidents]
  );

  // Edit state synchronized to selectedIncident
  const [editTitle, setEditTitle] = useState('');
  const [editStatus, setEditStatus] = useState<IncidentStatus>('Under Review');
  const [editPriority, setEditPriority] = useState<IncidentPriority>('Medium');
  const [editPriorityExp, setEditPriorityExp] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editLat, setEditLat] = useState('');
  const [editLng, setEditLng] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [editSavedNotice, setEditSavedNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [brokenImgIds, setBrokenImgIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!selectedIncident) return;
    setEditTitle(selectedIncident.title);
    setEditStatus(selectedIncident.status);
    setEditPriority(selectedIncident.priority);
    setEditPriorityExp(selectedIncident.priorityExplanation);
    setEditLocation(selectedIncident.locationText);
    setEditLat(
      selectedIncident.hasCoordinates && selectedIncident.latitude !== undefined
        ? String(selectedIncident.latitude)
        : ''
    );
    setEditLng(
      selectedIncident.hasCoordinates && selectedIncident.longitude !== undefined
        ? String(selectedIncident.longitude)
        : ''
    );
    setEditNotes(selectedIncident.coordinatorNotes);
    setEditError(null);
    setEditSavedNotice(null);
    setConfirmDeleteId(null);
  }, [selectedIncident?.id, selectedIncident?.updatedAt]);

  const openIncidentDrawer = (inc: IncidentRecord, tab: DrawerTab = 'overview') => {
    onSelectIncidentId(inc.id);
    setDrawerTab(tab);
    setDrawerOpen(true);
    setEditSavedNotice(null);
  };

  const handleSaveEdits = async () => {
    if (!selectedIncident) return;
    if (editTitle.trim().length < 3) {
      setEditError('Title must be at least 3 characters.');
      return;
    }
    if (editLocation.trim().length < 2) {
      setEditError('Location is required.');
      return;
    }

    const coordResult = parseOptionalCoordinates(editLat, editLng);
    if (coordResult.error) {
      setEditError(coordResult.error);
      return;
    }

    setEditError(null);
    setIsSavingEdit(true);
    try {
      await onUpdateIncident(selectedIncident.id, {
        title: editTitle.trim(),
        status: editStatus,
        priority: editPriority,
        priorityExplanation: editPriorityExp.trim() || selectedIncident.priorityExplanation,
        locationText: editLocation.trim(),
        hasCoordinates: coordResult.hasCoordinates,
        ...(coordResult.hasCoordinates
          ? { latitude: coordResult.latitude, longitude: coordResult.longitude }
          : {}),
        coordinatorNotes: editNotes.trim(),
      });
      setDrawerTab('overview');
      setEditSavedNotice('Record updated.');
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update record.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const hasActiveFilters =
    Boolean(search) ||
    priorityFilter !== 'All' ||
    statusFilter !== 'All' ||
    categoryFilter !== 'All' ||
    sourceFilter !== 'all';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#131b3a]">Incidents</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            <span className="font-mono font-semibold text-[#131b3a] tabular-nums">
              {filteredIncidents.length}
            </span>{' '}
            {filteredIncidents.length === 1 ? 'record' : 'records'} displayed
          </p>
        </div>
      </div>

      {/* Compact Filter Toolbar */}
      <div className="bg-white border border-[#e8e2f8] rounded-xl p-3.5 flex flex-col xl:flex-row xl:items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <label htmlFor="incident-search" className="sr-only">
            Search incidents
          </label>
          <input
            id="incident-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, title, location..."
            className="w-full rounded-lg border border-[#d6cceb] bg-white pl-9 pr-3 py-2 text-xs text-[#131b3a] focus:border-[#6d28d9] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#f3effc] rounded-lg">
            {(['all', 'demo', 'saved'] as const).map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => setSourceFilter(src)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  sourceFilter === src
                    ? 'bg-white text-[#131b3a] shadow-xs'
                    : 'text-slate-600 hover:text-[#131b3a]'
                }`}
              >
                {src === 'all' ? 'All' : src === 'demo' ? 'Demo' : 'Saved'}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as IncidentPriority | 'All')}
            className="rounded-lg border border-[#d6cceb] bg-white px-2.5 py-2 text-xs font-medium text-[#131b3a]"
          >
            <option value="All">Priority: All</option>
            {INCIDENT_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as IncidentStatus | 'All')}
            className="rounded-lg border border-[#d6cceb] bg-white px-2.5 py-2 text-xs font-medium text-[#131b3a]"
          >
            <option value="All">Status: All</option>
            {INCIDENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as IncidentCategory | 'All')}
            className="rounded-lg border border-[#d6cceb] bg-white px-2.5 py-2 text-xs font-medium text-[#131b3a]"
          >
            <option value="All">Category: All</option>
            {INCIDENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setPriorityFilter('All');
                setStatusFilter('All');
                setCategoryFilter('All');
                setSourceFilter('all');
              }}
              className="px-2.5 py-2 text-xs font-semibold text-[#6d28d9] hover:underline whitespace-nowrap"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Modern Searchable Incident Table / Mobile Cards */}
      <div className="bg-white border border-[#e8e2f8] rounded-xl overflow-hidden">
        {filteredIncidents.length === 0 ? (
          <div className="p-12 text-center space-y-2.5">
            <Search className="w-8 h-8 text-[#6d28d9]/60 mx-auto" />
            <p className="text-sm font-semibold text-[#131b3a]">No matching incidents</p>
            <p className="text-xs text-slate-500">Adjust search or filter criteria.</p>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-[#efeafa]">
              {filteredIncidents.map((inc) => (
                <div
                  key={inc.id}
                  className="p-4 space-y-2.5 hover:bg-[#f7f5fc] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#5b21b6]">
                      {inc.id}
                      {inc.isDemo ? ' · DEMO' : ''}
                    </span>
                    <PriorityBadge priority={inc.priority} />
                  </div>
                  <button
                    type="button"
                    onClick={() => openIncidentDrawer(inc, 'overview')}
                    className="text-left block w-full"
                  >
                    <span className="text-sm font-semibold text-[#131b3a] leading-snug block">
                      {inc.title}
                    </span>
                    <span className="text-xs text-slate-500 block mt-0.5 truncate">
                      {inc.category} · {inc.locationText}
                    </span>
                  </button>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <StatusIndicator status={inc.status} />
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openIncidentDrawer(inc, 'overview')}
                        aria-label={`View ${inc.id}`}
                        className="p-1.5 rounded-md text-slate-600 hover:text-[#6d28d9] hover:bg-[#f3effc]"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openIncidentDrawer(inc, 'edit')}
                        aria-label={`Edit ${inc.id}`}
                        className="p-1.5 rounded-md text-slate-600 hover:text-[#6d28d9] hover:bg-[#f3effc]"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenReportGenerator(inc)}
                        aria-label={`Open PDF report for ${inc.id}`}
                        className="p-1.5 rounded-md text-slate-600 hover:text-[#131b3a] hover:bg-slate-100"
                      >
                        <FileText className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#efeafa] bg-[#fbfaff] text-[11px] font-semibold text-slate-500">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Incident</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 hidden lg:table-cell">Date</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#efeafa] text-xs">
                  {filteredIncidents.map((inc) => {
                    const isActive = selectedIncident?.id === inc.id && drawerOpen;
                    return (
                      <tr
                        key={inc.id}
                        onClick={() => openIncidentDrawer(inc, 'overview')}
                        className={`cursor-pointer transition-colors ${
                          isActive ? 'bg-[#f3effc]/70' : 'hover:bg-[#f7f5fc]'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-mono font-semibold text-[#5b21b6] whitespace-nowrap">
                          {inc.id}
                          {inc.isDemo && (
                            <span className="ml-1.5 text-[10px] font-sans text-slate-400">
                              DEMO
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 min-w-[180px] max-w-[260px]">
                          <span className="font-semibold text-[#131b3a] line-clamp-1 block">
                            {inc.title}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                          {inc.category}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500 hidden lg:table-cell whitespace-nowrap tabular-nums">
                          {formatCompactDate(inc.updatedAt)}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 max-w-[200px]">
                          <span className="truncate block">{inc.locationText}</span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <PriorityBadge priority={inc.priority} />
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <StatusIndicator status={inc.status} />
                        </td>
                        <td
                          className="py-3.5 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openIncidentDrawer(inc, 'overview')}
                              title="View incident details"
                              aria-label={`View ${inc.id}`}
                              className="p-1.5 rounded-md text-slate-600 hover:text-[#6d28d9] hover:bg-[#f3effc] transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openIncidentDrawer(inc, 'edit')}
                              title="Edit incident"
                              aria-label={`Edit ${inc.id}`}
                              className="p-1.5 rounded-md text-slate-600 hover:text-[#6d28d9] hover:bg-[#f3effc] transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenReportGenerator(inc)}
                              title="Open PDF report"
                              aria-label={`Open PDF report for ${inc.id}`}
                              className="p-1.5 rounded-md text-slate-600 hover:text-[#131b3a] hover:bg-slate-100 transition-colors"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Incident Details Slide-Over Drawer */}
      {drawerOpen && selectedIncident && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Details for ${selectedIncident.id}`}
        >
          <div
            className="fixed inset-0 bg-[#131b3a]/35 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-[#e8e2f8] shadow-xl flex flex-col">
            {/* Drawer Header */}
            <div className="sticky top-0 z-10 bg-white border-b border-[#efeafa] px-6 py-4 flex items-start justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-[#5b21b6]">
                    {selectedIncident.id}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-slate-500">
                    {selectedIncident.isDemo ? 'Demo' : 'Saved'} · {selectedIncident.category}
                  </span>
                </div>
                <h2 className="text-base font-bold text-[#131b3a] leading-snug">
                  {selectedIncident.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close details drawer"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-[#f3effc] hover:text-[#131b3a]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Tab Bar + PDF Button */}
            <div className="px-6 py-2.5 border-b border-[#efeafa] bg-[#fbfaff] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 bg-[#f3effc] rounded-lg">
                <button
                  type="button"
                  onClick={() => setDrawerTab('overview')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    drawerTab === 'overview'
                      ? 'bg-white text-[#131b3a] shadow-xs'
                      : 'text-slate-600 hover:text-[#131b3a]'
                  }`}
                >
                  Overview
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('actions')}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    drawerTab === 'actions'
                      ? 'bg-white text-[#131b3a] shadow-xs'
                      : 'text-slate-600 hover:text-[#131b3a]'
                  }`}
                >
                  <ListChecks className="w-3.5 h-3.5" />
                  Action Plan
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('edit')}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    drawerTab === 'edit'
                      ? 'bg-white text-[#131b3a] shadow-xs'
                      : 'text-slate-600 hover:text-[#131b3a]'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>
              </div>

              <button
                type="button"
                onClick={() => onOpenReportGenerator(selectedIncident)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131b3a] text-white text-xs font-semibold hover:bg-slate-800"
              >
                <FileText className="w-3.5 h-3.5" />
                PDF Report
              </button>
            </div>

            {/* Drawer Content */}
            <div className="p-6 space-y-5 flex-1">
              {editSavedNotice && (
                <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs font-medium text-teal-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {editSavedNotice}
                </div>
              )}

              {drawerTab === 'overview' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <PriorityBadge priority={selectedIncident.priority} />
                    <StatusIndicator status={selectedIncident.status} />
                    <span className="text-xs text-slate-600 inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#6d28d9]" />
                      {selectedIncident.locationText}
                      {selectedIncident.hasCoordinates &&
                      selectedIncident.latitude !== undefined &&
                      selectedIncident.longitude !== undefined
                        ? ` (${selectedIncident.latitude.toFixed(4)}, ${selectedIncident.longitude.toFixed(4)})`
                        : ' · No coordinates'}
                    </span>
                  </div>

                  {selectedIncident.imageUrl && (
                    <div className="rounded-xl overflow-hidden border border-[#e8e2f8] bg-[#f7f5fc]">
                      {!brokenImgIds[selectedIncident.id] ? (
                        <img
                          src={selectedIncident.imageUrl}
                          alt={`Evidence for ${selectedIncident.title}`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImgIds((prev) => ({
                              ...prev,
                              [selectedIncident.id]: true,
                            }))
                          }
                          className="w-full h-48 object-cover"
                        />
                      ) : (
                        <div className="h-32 flex flex-col items-center justify-center text-slate-400 text-xs gap-1">
                          <ImageOff className="w-5 h-5" />
                          <span>Preview unavailable</span>
                        </div>
                      )}
                    </div>
                  )}

                  <p className="text-sm text-slate-700 leading-relaxed">
                    {selectedIncident.summary}
                  </p>

                  <details className="group rounded-lg bg-[#f7f5fc] border border-[#e8e2f8] px-3.5 py-2.5">
                    <summary className="flex items-center justify-between text-xs font-semibold text-[#131b3a] cursor-pointer list-none">
                      <span>Priority Rationale ({selectedIncident.priority})</span>
                      <ChevronDown className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-180" />
                    </summary>
                    <p className="text-xs text-slate-700 leading-relaxed mt-2 pt-2 border-t border-[#e8e2f8]">
                      {selectedIncident.priorityExplanation}
                    </p>
                  </details>

                  {/* Uncertainties */}
                  <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-3.5 space-y-1.5 text-xs">
                    <h3 className="font-bold text-amber-900 flex items-center gap-1.5">
                      <HelpCircle className="w-3.5 h-3.5" />
                      Uncertain / Unverified
                    </h3>
                    <ul className="list-disc pl-4 space-y-1 text-amber-950">
                      {selectedIncident.uncertainties.map((u, i) => (
                        <li key={i}>{u}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Hazards / Evidence / Missing */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-white border border-[#e8e2f8] space-y-1.5">
                      <h3 className="font-bold text-rose-800 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Hazards
                      </h3>
                      <ul className="list-disc pl-4 space-y-1 text-slate-700">
                        {selectedIncident.potentialHazards.map((h, i) => (
                          <li key={i}>{h}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-3.5 rounded-xl bg-white border border-[#e8e2f8] space-y-1.5">
                      <h3 className="font-bold text-teal-800">Evidence</h3>
                      <ul className="list-disc pl-4 space-y-1 text-slate-700">
                        {selectedIncident.availableEvidence.map((ev, i) => (
                          <li key={i}>{ev}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {selectedIncident.missingInformation.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-[#f7f5fc] border border-[#e8e2f8] text-xs space-y-1">
                      <h3 className="font-bold text-[#4c1d95]">Missing Info</h3>
                      <ul className="list-disc pl-4 space-y-1 text-slate-700">
                        {selectedIncident.missingInformation.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedIncident.coordinatorNotes && (
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                      <strong className="text-[#131b3a] block mb-0.5">Coordinator Notes</strong>
                      {selectedIncident.coordinatorNotes}
                    </div>
                  )}
                </div>
              )}

              {drawerTab === 'actions' && (
                <ActionPlannerPanel
                  recommendedActions={selectedIncident.recommendedActions}
                  officialResources={selectedIncident.officialResources}
                />
              )}

              {drawerTab === 'edit' && (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label htmlFor="edit-title" className="text-xs font-semibold text-[#131b3a]">
                      Headline
                    </label>
                    <input
                      id="edit-title"
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-lg border border-[#d6cceb] bg-white px-3 py-2 text-sm text-[#131b3a]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="edit-status" className="text-xs font-semibold text-[#131b3a]">
                        Status
                      </label>
                      <select
                        id="edit-status"
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as IncidentStatus)}
                        className="w-full rounded-lg border border-[#d6cceb] bg-white px-3 py-2 text-sm text-[#131b3a]"
                      >
                        {INCIDENT_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="edit-priority" className="text-xs font-semibold text-[#131b3a]">
                        Priority
                      </label>
                      <select
                        id="edit-priority"
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value as IncidentPriority)}
                        className="w-full rounded-lg border border-[#d6cceb] bg-white px-3 py-2 text-sm text-[#131b3a]"
                      >
                        {INCIDENT_PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="edit-priority-exp" className="text-xs font-semibold text-[#131b3a]">
                      Priority Rationale
                    </label>
                    <textarea
                      id="edit-priority-exp"
                      rows={2}
                      value={editPriorityExp}
                      onChange={(e) => setEditPriorityExp(e.target.value)}
                      className="w-full rounded-lg border border-[#d6cceb] bg-white px-3 py-2 text-xs text-[#131b3a]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="edit-location" className="text-xs font-semibold text-[#131b3a]">
                      Location
                    </label>
                    <input
                      id="edit-location"
                      type="text"
                      value={editLocation}
                      onChange={(e) => setEditLocation(e.target.value)}
                      className="w-full rounded-lg border border-[#d6cceb] bg-white px-3 py-2 text-sm text-[#131b3a]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="edit-lat" className="text-xs font-semibold text-[#131b3a]">
                        Latitude
                      </label>
                      <input
                        id="edit-lat"
                        type="text"
                        value={editLat}
                        onChange={(e) => setEditLat(e.target.value)}
                        placeholder="Optional"
                        className="w-full rounded-lg border border-[#d6cceb] bg-white px-3 py-2 text-xs font-mono text-[#131b3a]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="edit-lng" className="text-xs font-semibold text-[#131b3a]">
                        Longitude
                      </label>
                      <input
                        id="edit-lng"
                        type="text"
                        value={editLng}
                        onChange={(e) => setEditLng(e.target.value)}
                        placeholder="Optional"
                        className="w-full rounded-lg border border-[#d6cceb] bg-white px-3 py-2 text-xs font-mono text-[#131b3a]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="edit-notes" className="text-xs font-semibold text-[#131b3a]">
                      Coordinator Notes
                    </label>
                    <textarea
                      id="edit-notes"
                      rows={3}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      placeholder="Verification or handoff notes..."
                      className="w-full rounded-lg border border-[#d6cceb] bg-white px-3 py-2 text-xs text-[#131b3a]"
                    />
                  </div>

                  {editError && (
                    <p className="text-xs font-medium text-rose-700" role="alert">
                      {editError}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#efeafa]">
                    <button
                      type="button"
                      disabled={isSavingEdit || isDeleting}
                      onClick={handleSaveEdits}
                      className="px-4 py-2 rounded-lg bg-[#6d28d9] hover:bg-[#5b21b6] text-white text-xs font-semibold disabled:opacity-60 transition-colors"
                    >
                      {isSavingEdit ? 'Saving...' : 'Save Changes'}
                    </button>

                    {!selectedIncident.isDemo && (
                      <div className="flex items-center gap-2">
                        {confirmDeleteId === selectedIncident.id ? (
                          <>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={async () => {
                                setEditError(null);
                                setIsDeleting(true);
                                try {
                                  await onDeleteIncident(selectedIncident.id);
                                  setDrawerOpen(false);
                                } catch (err) {
                                  setEditError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Failed to delete record.'
                                  );
                                } finally {
                                  setIsDeleting(false);
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800 disabled:opacity-60"
                            >
                              {isDeleting ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-700 disabled:opacity-60"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(selectedIncident.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 hover:underline"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
