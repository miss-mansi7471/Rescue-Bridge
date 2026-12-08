import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  HelpCircle,
} from 'lucide-react';
import type { IncidentRecord } from '../types/incident';
import { formatCompactDate } from '../utils/incidentLogic';
import { downloadIncidentPdf } from '../utils/pdfReport';
import { PriorityBadge, StatusIndicator } from './PriorityTag';
import { ActionPlannerPanel } from './ActionPlannerPanel';

interface ReportGeneratorViewProps {
  incidents: IncidentRecord[];
  selectedIncidentId: string | null;
  onSelectIncidentId: (id: string) => void;
}

export function ReportGeneratorView({
  incidents,
  selectedIncidentId,
  onSelectIncidentId,
}: ReportGeneratorViewProps) {
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

  const selectedIncident = useMemo(
    () =>
      incidents.find((inc) => inc.id === selectedIncidentId) ??
      incidents[0] ??
      null,
    [incidents, selectedIncidentId]
  );

  const handleDownloadPdf = (inc: IncidentRecord) => {
    downloadIncidentPdf(inc);
    onSelectIncidentId(inc.id);
    setDownloadStatus(`Downloaded RescueBridge-Report-${inc.id}.pdf`);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#131b3a]">Reports</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Structured intelligence briefs &amp; PDF exports
          </p>
        </div>

        {selectedIncident && (
          <button
            type="button"
            onClick={() => handleDownloadPdf(selectedIncident)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6d28d9] text-white text-xs font-semibold hover:bg-[#5b21b6] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            Download PDF ({selectedIncident.id})
          </button>
        )}
      </div>

      {downloadStatus && (
        <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs font-medium text-teal-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {downloadStatus}
        </div>
      )}

      {!selectedIncident ? (
        <div className="bg-white border border-[#e8e2f8] rounded-xl p-12 text-center space-y-2">
          <FileText className="w-8 h-8 text-[#6d28d9] mx-auto" />
          <p className="text-sm font-semibold text-[#131b3a]">No reports available</p>
          <p className="text-xs text-slate-500">
            Submit an incident or enable demo data to generate reports.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Clean Report History Table */}
          <div className="bg-white border border-[#e8e2f8] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#efeafa] flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#131b3a]">Report History</h2>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {incidents.length} briefs
              </span>
            </div>
            {/* Mobile Report List */}
            <div className="md:hidden divide-y divide-[#efeafa] max-h-72 overflow-y-auto">
              {incidents.map((inc) => {
                const isSelected = selectedIncident.id === inc.id;
                return (
                  <div
                    key={inc.id}
                    className={`p-3.5 space-y-2 ${isSelected ? 'bg-[#f3effc]' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectIncidentId(inc.id);
                          setDownloadStatus(null);
                        }}
                        className="font-mono text-xs font-semibold text-[#5b21b6]"
                      >
                        {inc.id} {inc.isDemo ? '· DEMO' : ''}
                      </button>
                      <PriorityBadge priority={inc.priority} />
                    </div>
                    <p className="text-xs font-semibold text-[#131b3a] line-clamp-1">
                      {inc.title}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <StatusIndicator status={inc.status} />
                      <button
                        type="button"
                        onClick={() => handleDownloadPdf(inc)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#f3effc] text-[#5b21b6] text-[11px] font-semibold"
                      >
                        <Download className="w-3 h-3" />
                        PDF
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#fbfaff] border-b border-[#efeafa] text-[11px] font-semibold text-slate-500 z-10">
                  <tr>
                    <th className="py-2.5 px-4">ID</th>
                    <th className="py-2.5 px-4">Incident</th>
                    <th className="py-2.5 px-4 hidden lg:table-cell">Updated</th>
                    <th className="py-2.5 px-4">Priority</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Export</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#efeafa] text-xs">
                  {incidents.map((inc) => {
                    const isSelected = selectedIncident.id === inc.id;
                    return (
                      <tr
                        key={inc.id}
                        onClick={() => {
                          onSelectIncidentId(inc.id);
                          setDownloadStatus(null);
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#f3effc]' : 'hover:bg-[#f7f5fc]'
                        }`}
                      >
                        <td className="py-2.5 px-4 font-mono font-semibold text-[#5b21b6] whitespace-nowrap">
                          {inc.id}
                          {inc.isDemo && (
                            <span className="ml-1.5 text-[10px] font-sans text-slate-400">
                              DEMO
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-[#131b3a] max-w-[260px]">
                          <span className="line-clamp-1">{inc.title}</span>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 hidden lg:table-cell whitespace-nowrap tabular-nums">
                          {formatCompactDate(inc.updatedAt)}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <PriorityBadge priority={inc.priority} />
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <StatusIndicator status={inc.status} />
                        </td>
                        <td
                          className="py-2.5 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onSelectIncidentId(inc.id);
                                setDownloadStatus(null);
                              }}
                              title="Preview report"
                              aria-label={`Preview ${inc.id}`}
                              className="p-1.5 rounded-md text-slate-600 hover:text-[#6d28d9] hover:bg-white transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadPdf(inc)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#f3effc] hover:bg-[#ebe4fa] text-[#5b21b6] text-[11px] font-semibold transition-colors"
                            >
                              <Download className="w-3 h-3" />
                              PDF
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Clean Structured Report Preview Sheet */}
          <article
            className="bg-white border border-[#e8e2f8] rounded-xl overflow-hidden"
            aria-label="Report preview"
          >
            <div className="bg-[#131b3a] text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <span className="text-[11px] text-violet-200 font-mono">
                  {selectedIncident.id} {selectedIncident.isDemo ? '· DEMO RECORD' : ''}
                </span>
                <h2 className="text-base font-bold">{selectedIncident.title}</h2>
              </div>
              <span className="text-xs text-violet-200">
                {selectedIncident.category} · {selectedIncident.locationText}
              </span>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <PriorityBadge priority={selectedIncident.priority} />
                <StatusIndicator status={selectedIncident.status} />
                <span className="text-xs text-slate-500 font-mono">
                  {selectedIncident.hasCoordinates &&
                  selectedIncident.latitude !== undefined &&
                  selectedIncident.longitude !== undefined
                    ? `${selectedIncident.latitude.toFixed(4)}, ${selectedIncident.longitude.toFixed(4)}`
                    : 'No coordinates'}
                </span>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">{selectedIncident.summary}</p>

              <div className="p-3.5 rounded-lg bg-[#f7f5fc] border border-[#e8e2f8] text-xs text-slate-700">
                <strong className="text-[#131b3a] mr-1">Priority Rationale:</strong>
                {selectedIncident.priorityExplanation}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-3.5 rounded-xl border border-[#e8e2f8] space-y-1.5">
                  <h3 className="font-bold text-rose-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Hazards
                  </h3>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {selectedIncident.potentialHazards.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-xl border border-[#e8e2f8] space-y-1.5">
                  <h3 className="font-bold text-teal-800">Evidence</h3>
                  <ul className="list-disc pl-4 space-y-1 text-slate-700">
                    {selectedIncident.availableEvidence.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                  <h3 className="font-bold text-amber-900 flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5" />
                    Uncertainties
                  </h3>
                  <ul className="list-disc pl-4 space-y-1 text-amber-950">
                    {selectedIncident.uncertainties.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <ActionPlannerPanel
                recommendedActions={selectedIncident.recommendedActions}
                officialResources={selectedIncident.officialResources}
              />
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
