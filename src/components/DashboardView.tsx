import { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  AlertOctagon,
  ArrowRight,
  Clock,
  Layers,
  MapPin,
  PlusCircle,
  ShieldCheck,
} from 'lucide-react';
import type { AppView, IncidentPriority, IncidentRecord } from '../types/incident';
import {
  buildIncidentTrendSeries,
  computeDashboardMetrics,
  formatCompactDate,
} from '../utils/incidentLogic';
import { PriorityBadge, StatusIndicator } from './PriorityTag';
import { IncidentMap } from './IncidentMap';
import { IncidentTrendChart } from './IncidentTrendChart';

interface DashboardViewProps {
  incidents: IncidentRecord[];
  onNavigate: (view: AppView) => void;
  onSelectIncident: (incident: IncidentRecord) => void;
}

const PRIORITY_BAR_COLORS: Record<IncidentPriority, string> = {
  Critical: '#dc2626',
  High: '#d97706',
  Medium: '#6d28d9',
  Low: '#0f766e',
};

export function DashboardView({
  incidents,
  onNavigate,
  onSelectIncident,
}: DashboardViewProps) {
  const metrics = useMemo(() => computeDashboardMetrics(incidents), [incidents]);
  const trendData = useMemo(() => buildIncidentTrendSeries(incidents, 6), [incidents]);

  const recentIncidents = useMemo(
    () =>
      [...incidents]
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 5),
    [incidents]
  );

  const kpiCards = [
    {
      label: 'Total Incidents',
      value: metrics.total,
      hint: `${metrics.savedCount} saved · ${metrics.demoCount} demo`,
      icon: Layers,
      iconStyle: 'text-[#6d28d9] bg-[#f3effc]',
    },
    {
      label: 'Critical',
      value: metrics.criticalCount,
      hint: `${metrics.criticalAndHigh} critical & high`,
      icon: AlertOctagon,
      iconStyle: 'text-rose-700 bg-rose-50',
    },
    {
      label: 'Under Review',
      value: metrics.underReview,
      hint: `${metrics.actionPlanned + metrics.monitoring} active follow-up`,
      icon: Clock,
      iconStyle: 'text-amber-700 bg-amber-50',
    },
    {
      label: 'Resolved',
      value: metrics.resolved,
      hint: `${metrics.withCoordinates} mapped sites`,
      icon: ShieldCheck,
      iconStyle: 'text-teal-700 bg-teal-50',
    },
  ];

  const priorityRows: Array<{ level: IncidentPriority; count: number }> = [
    { level: 'Critical', count: metrics.criticalCount },
    { level: 'High', count: metrics.highCount },
    { level: 'Medium', count: metrics.mediumCount },
    { level: 'Low', count: metrics.lowCount },
  ];
  const maxPriority = Math.max(1, ...priorityRows.map((r) => r.count));

  return (
    <div className="space-y-6">
      {/* Compact Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#131b3a]">Dashboard</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            From Chaos to Action · Emergency Triage Overview
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('incidents')}
            className="px-3.5 py-2 rounded-lg border border-[#e3dbf5] bg-white text-xs font-semibold text-[#131b3a] hover:bg-[#f7f5fc] transition-colors whitespace-nowrap"
          >
            All Incidents
          </button>
          <button
            type="button"
            onClick={() => onNavigate('report')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#6d28d9] text-white text-xs font-semibold hover:bg-[#5b21b6] transition-colors whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5 shrink-0" />
            New Report
          </button>
        </div>
      </div>

      {/* 4 Compact Stat Cards */}
      <section aria-label="Incident KPI summary" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: idx * 0.03 }}
              className="bg-white border border-[#e8e2f8] rounded-xl p-5 flex items-start justify-between gap-3 hover:border-[#d6cceb] transition-colors"
            >
              <div className="min-w-0">
                <span className="text-xs font-medium text-slate-500 block">{card.label}</span>
                <span
                  className="text-3xl font-bold text-[#131b3a] mt-1.5 block tabular-nums"
                  data-testid={`kpi-${card.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                >
                  {card.value}
                </span>
                <span className="text-[11px] text-slate-500 mt-1.5 block truncate">{card.hint}</span>
              </div>
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${card.iconStyle}`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
              </div>
            </motion.div>
          );
        })}
      </section>

      {/* Trend Chart + Severity & Category Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#e8e2f8] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#131b3a]">Incident Trend</h2>
              <span className="text-xs text-slate-500">Volume vs. critical/high events</span>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#6d28d9] inline-block" />
                Total
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-rose-600 inline-block" />
                High / Crit
              </span>
            </div>
          </div>

          <IncidentTrendChart data={trendData} />
        </div>

        <div className="lg:col-span-5 bg-white border border-[#e8e2f8] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#131b3a]">Priority Breakdown</h2>
            <button
              type="button"
              onClick={() => onNavigate('incidents')}
              className="text-xs font-semibold text-[#6d28d9] hover:text-[#5b21b6] inline-flex items-center gap-1"
            >
              Filter
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {priorityRows.map((row) => {
              const pct = Math.round((row.count / maxPriority) * 100);
              return (
                <div key={row.level} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <PriorityBadge priority={row.level} />
                    <span className="font-mono font-semibold text-[#131b3a] tabular-nums">
                      {row.count}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#f3effc] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${row.count === 0 ? 0 : Math.max(pct, 6)}%`,
                        backgroundColor: PRIORITY_BAR_COLORS[row.level],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {metrics.categoryBreakdown.length > 0 && (
            <div className="pt-3 border-t border-[#efeafa] flex flex-wrap gap-2 text-xs text-slate-600">
              {metrics.categoryBreakdown.slice(0, 4).map((c) => (
                <span key={c.category} className="px-2.5 py-1 rounded-md bg-[#f7f5fc] font-medium">
                  {c.category}{' '}
                  <strong className="font-mono text-[#131b3a] tabular-nums">{c.count}</strong>
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Bottom Grid: Recent Incidents Table + Compact Timeline & Map Preview */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Recent Incidents Table */}
        <div className="xl:col-span-7 bg-white border border-[#e8e2f8] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#efeafa] flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-[#131b3a]">Recent Incidents</h2>
            <button
              type="button"
              onClick={() => onNavigate('incidents')}
              className="text-xs font-semibold text-[#6d28d9] hover:text-[#5b21b6] inline-flex items-center gap-1 whitespace-nowrap"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentIncidents.length === 0 ? (
            <div className="p-10 text-center space-y-2.5">
              <p className="text-sm font-semibold text-[#131b3a]">No incidents yet</p>
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="px-3.5 py-2 rounded-lg bg-[#6d28d9] text-white text-xs font-semibold hover:bg-[#5b21b6]"
              >
                Create Smart Report
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Compact List */}
              <div className="md:hidden divide-y divide-[#efeafa]">
                {recentIncidents.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => onSelectIncident(inc)}
                    className="w-full text-left p-4 hover:bg-[#f7f5fc] transition-colors space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#5b21b6]">
                        {inc.id}
                        {inc.isDemo ? ' · DEMO' : ''}
                      </span>
                      <PriorityBadge priority={inc.priority} />
                    </div>
                    <p className="text-xs font-semibold text-[#131b3a] line-clamp-2">{inc.title}</p>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 truncate">{inc.locationText}</span>
                      <StatusIndicator status={inc.status} />
                    </div>
                  </button>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#efeafa] text-[11px] font-semibold text-slate-500 bg-[#fbfaff]">
                      <th className="py-2.5 px-3.5">ID</th>
                      <th className="py-2.5 px-3.5">Incident</th>
                      <th className="py-2.5 px-3.5">Priority</th>
                      <th className="py-2.5 px-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#efeafa] text-xs">
                    {recentIncidents.map((inc) => (
                      <tr
                        key={inc.id}
                        onClick={() => onSelectIncident(inc)}
                        className="hover:bg-[#f7f5fc] cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-3.5 font-mono font-semibold text-[#5b21b6] whitespace-nowrap">
                          {inc.id}
                          {inc.isDemo && (
                            <span className="ml-1 text-[10px] text-slate-400 font-sans font-medium">
                              DEMO
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3.5 max-w-[210px]">
                          <div className="font-semibold text-[#131b3a] truncate">{inc.title}</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {inc.locationText}
                          </div>
                        </td>
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <PriorityBadge priority={inc.priority} />
                        </td>
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <StatusIndicator status={inc.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Right Stack: Map Preview + Compact Timeline */}
        <div className="xl:col-span-5 flex flex-col gap-5">
          <div className="bg-white border border-[#e8e2f8] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#6d28d9]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[#131b3a]">Map Preview</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="text-xs font-semibold text-[#6d28d9] hover:text-[#5b21b6] inline-flex items-center gap-1 whitespace-nowrap"
              >
                Full map
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <IncidentMap
              incidents={incidents}
              onSelectIncident={onSelectIncident}
              heightClass="h-48"
            />
          </div>

          <div className="bg-white border border-[#e8e2f8] rounded-xl p-4 space-y-3 flex-1">
            <h2 className="text-sm font-bold text-[#131b3a]">Activity Timeline</h2>
            {recentIncidents.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No recent activity.</p>
            ) : (
              <ul className="space-y-2.5">
                {recentIncidents.slice(0, 3).map((inc) => (
                  <li key={inc.id} className="flex items-start justify-between gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => onSelectIncident(inc)}
                      className="text-left min-w-0 hover:text-[#6d28d9] transition-colors"
                    >
                      <span className="font-semibold text-[#131b3a] line-clamp-1">
                        {inc.title}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {inc.status} · {inc.category}
                      </span>
                    </button>
                    <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
                      {formatCompactDate(inc.updatedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
