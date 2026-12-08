import { useMemo, useState } from 'react';
import { FileText, MapPinOff, Navigation } from 'lucide-react';
import type { IncidentPriority, IncidentRecord } from '../types/incident';
import { getMapVisibleIncidents, INCIDENT_PRIORITIES } from '../utils/incidentLogic';
import { IncidentMap } from './IncidentMap';
import { PriorityBadge, StatusIndicator } from './PriorityTag';

interface MapWorkspaceViewProps {
  incidents: IncidentRecord[];
  onInspectIncident: (incident: IncidentRecord) => void;
  onOpenReportGenerator: (incident: IncidentRecord) => void;
}

const LEGEND_ITEMS: Array<{ label: IncidentPriority; colorClass: string }> = [
  { label: 'Critical', colorClass: 'bg-rose-600' },
  { label: 'High', colorClass: 'bg-amber-600' },
  { label: 'Medium', colorClass: 'bg-[#6d28d9]' },
  { label: 'Low', colorClass: 'bg-teal-700' },
];

export function MapWorkspaceView({
  incidents,
  onInspectIncident,
  onOpenReportGenerator,
}: MapWorkspaceViewProps) {
  const [priorityFilter, setPriorityFilter] = useState<IncidentPriority | 'All'>('All');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'demo' | 'saved'>('all');

  const filteredIncidents = useMemo(
    () =>
      incidents.filter((inc) => {
        if (priorityFilter !== 'All' && inc.priority !== priorityFilter) return false;
        if (sourceFilter === 'demo' && !inc.isDemo) return false;
        if (sourceFilter === 'saved' && inc.isDemo) return false;
        return true;
      }),
    [incidents, priorityFilter, sourceFilter]
  );

  const mappedIncidents = useMemo(
    () => getMapVisibleIncidents(filteredIncidents),
    [filteredIncidents]
  );
  const unmappedIncidents = useMemo(
    () => filteredIncidents.filter((inc) => !mappedIncidents.some((m) => m.id === inc.id)),
    [filteredIncidents, mappedIncidents]
  );

  const [focusedId, setFocusedId] = useState<string | null>(mappedIncidents[0]?.id ?? null);

  const focusedIncident = useMemo(
    () => mappedIncidents.find((i) => i.id === focusedId) ?? mappedIncidents[0] ?? null,
    [mappedIncidents, focusedId]
  );

  return (
    <div className="space-y-4">
      {/* Header + Compact Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#131b3a]">Incident Map</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Supplied coordinates only · Demo locations labelled
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 bg-white border border-[#e8e2f8] rounded-xl p-2">
          {/* Legend */}
          <div className="hidden sm:flex items-center gap-3 px-2 text-[11px] text-slate-600 border-r border-[#efeafa] pr-3">
            {LEGEND_ITEMS.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-full ${item.colorClass}`} />
                {item.label}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-1 p-0.5 bg-[#f3effc] rounded-lg">
            {(['all', 'demo', 'saved'] as const).map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => setSourceFilter(src)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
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
            aria-label="Filter map by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as IncidentPriority | 'All')}
            className="rounded-lg border border-[#d6cceb] bg-white px-2.5 py-1 text-xs font-medium text-[#131b3a]"
          >
            <option value="All">All Priorities</option>
            {INCIDENT_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Large Map Canvas + Compact Side Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-9 bg-white border border-[#e8e2f8] rounded-xl p-4 space-y-4">
          <IncidentMap
            incidents={filteredIncidents}
            selectedIncidentId={focusedId}
            onSelectIncident={(inc) => setFocusedId(inc.id)}
            heightClass="h-[460px] lg:h-[560px]"
          />

          {focusedIncident && (
            <div className="p-3.5 rounded-xl bg-[#f7f5fc] border border-[#e8e2f8] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#5b21b6]">
                    {focusedIncident.id}
                    {focusedIncident.isDemo ? ' · DEMO' : ''}
                  </span>
                  <PriorityBadge priority={focusedIncident.priority} />
                  <StatusIndicator status={focusedIncident.status} />
                </div>
                <p className="text-sm font-bold text-[#131b3a] truncate">
                  {focusedIncident.title}
                </p>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  {focusedIncident.locationText} · {focusedIncident.latitude?.toFixed(4)},{' '}
                  {focusedIncident.longitude?.toFixed(4)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onInspectIncident(focusedIncident)}
                  className="px-3 py-1.5 rounded-lg border border-[#d6cceb] bg-white text-xs font-semibold text-[#131b3a] hover:bg-[#f3effc]"
                >
                  Details
                </button>
                <button
                  type="button"
                  onClick={() => onOpenReportGenerator(focusedIncident)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6d28d9] text-white text-xs font-semibold hover:bg-[#5b21b6]"
                >
                  <FileText className="w-3.5 h-3.5" />
                  PDF
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Compact Coordinate Rail */}
        <div className="xl:col-span-3 space-y-4">
          <div className="bg-white border border-[#e8e2f8] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Navigation className="w-4 h-4 text-[#6d28d9]" />
                <h2 className="text-xs font-bold text-[#131b3a]">Mapped Sites</h2>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {mappedIncidents.length}
              </span>
            </div>

            {mappedIncidents.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No mapped sites match filters.</p>
            ) : (
              <div className="divide-y divide-[#efeafa] max-h-72 overflow-y-auto">
                {mappedIncidents.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => setFocusedId(inc.id)}
                    className={`w-full text-left py-2.5 px-2 rounded-lg transition-colors space-y-1 ${
                      focusedId === inc.id ? 'bg-[#f3effc]' : 'hover:bg-[#f7f5fc]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#5b21b6]">
                        {inc.id} {inc.isDemo ? '· DEMO' : ''}
                      </span>
                      <PriorityBadge priority={inc.priority} />
                    </div>
                    <p className="text-xs font-semibold text-[#131b3a] line-clamp-1">
                      {inc.title}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#e8e2f8] rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <MapPinOff className="w-4 h-4 text-amber-700" />
                <h2 className="text-xs font-bold text-[#131b3a]">No Coordinates</h2>
              </div>
              <span className="text-xs font-mono text-amber-800 tabular-nums">
                {unmappedIncidents.length}
              </span>
            </div>
            {unmappedIncidents.length === 0 ? (
              <p className="text-xs text-slate-500">All matching incidents are mapped.</p>
            ) : (
              <div className="space-y-2">
                {unmappedIncidents.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => onInspectIncident(inc)}
                    className="w-full text-left p-2.5 rounded-lg bg-amber-50/80 border border-amber-200 hover:bg-amber-50 transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-amber-900">
                        {inc.id} {inc.isDemo ? '· DEMO' : ''}
                      </span>
                      <PriorityBadge priority={inc.priority} />
                    </div>
                    <p className="text-xs font-medium text-[#131b3a] line-clamp-1">{inc.title}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
