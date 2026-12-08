import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  FileAudio,
  HelpCircle,
  SearchCheck,
} from 'lucide-react';
import type { IncidentAnalysisResult } from '../types/incident';
import { PriorityBadge } from './PriorityTag';
import { ActionPlannerPanel } from './ActionPlannerPanel';

interface AiAnalysisResultViewProps {
  analysis: IncidentAnalysisResult;
}

export function AiAnalysisResultView({ analysis }: AiAnalysisResultViewProps) {
  return (
    <div className="space-y-5">
      {/* Header Summary Card */}
      <div className="bg-white border border-[#e3dbf5] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <span className="text-xs font-semibold text-[#6d28d9] block">
              {analysis.incidentType}
            </span>
            <h2 className="text-lg font-bold text-[#131b3a] leading-snug">{analysis.title}</h2>
          </div>
          <PriorityBadge priority={analysis.priority} />
        </div>

        <p className="text-sm text-slate-700 leading-relaxed">{analysis.summary}</p>

        <details className="group rounded-lg bg-[#f7f5fc] border border-[#e3dbf5] px-3.5 py-2.5">
          <summary className="flex items-center justify-between text-xs font-semibold text-[#131b3a] cursor-pointer list-none">
            <span>Priority Rationale ({analysis.priority})</span>
            <ChevronDown className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-180" />
          </summary>
          <p className="text-xs text-slate-700 leading-relaxed mt-2 pt-2 border-t border-[#e3dbf5]">
            {analysis.priorityExplanation}
          </p>
        </details>

        {analysis.audioTranscript && (
          <details className="group rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5">
            <summary className="flex items-center justify-between text-xs font-semibold text-[#131b3a] cursor-pointer list-none">
              <span className="inline-flex items-center gap-1.5">
                <FileAudio className="w-3.5 h-3.5 text-[#6d28d9]" />
                Audio Transcript
              </span>
              <ChevronDown className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-180" />
            </summary>
            <p className="text-xs text-slate-700 whitespace-pre-wrap mt-2 pt-2 border-t border-slate-200">
              {analysis.audioTranscript}
            </p>
          </details>
        )}
      </div>

      {/* Prominent Uncertainties Warning */}
      <div className="rounded-xl bg-amber-50/90 border border-amber-200 p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-amber-700 shrink-0" />
            Uncertain & Unverified Details
          </h3>
          <span className="text-[11px] font-medium text-amber-800">Not confirmed facts</span>
        </div>
        {analysis.uncertainties.length === 0 ? (
          <p className="text-xs text-amber-900">No explicit ambiguities flagged.</p>
        ) : (
          <ul className="space-y-1 text-xs text-amber-950 list-disc pl-4">
            {analysis.uncertainties.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        )}
      </div>

      {/* Separate Structured Cards: Hazards, Evidence, Missing Info */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#e3dbf5] rounded-xl p-4 space-y-2.5">
          <h3 className="text-xs font-bold text-rose-800 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
            Hazards
          </h3>
          {analysis.potentialHazards.length === 0 ? (
            <p className="text-xs text-slate-500">None reported.</p>
          ) : (
            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
              {analysis.potentialHazards.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-[#e3dbf5] rounded-xl p-4 space-y-2.5">
          <h3 className="text-xs font-bold text-teal-800 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
            Evidence
          </h3>
          {analysis.availableEvidence.length === 0 ? (
            <p className="text-xs text-slate-500">No direct evidence cited.</p>
          ) : (
            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
              {analysis.availableEvidence.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-[#e3dbf5] rounded-xl p-4 space-y-2.5">
          <h3 className="text-xs font-bold text-[#4c1d95] flex items-center gap-1.5">
            <SearchCheck className="w-4 h-4 text-[#6d28d9] shrink-0" />
            Missing Info
          </h3>
          {analysis.missingInformation.length === 0 ? (
            <p className="text-xs text-slate-500">No major data gaps.</p>
          ) : (
            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
              {analysis.missingInformation.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Action Planner */}
      <div className="bg-white border border-[#e3dbf5] rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold text-[#131b3a]">Action Plan</h3>
        <ActionPlannerPanel
          recommendedActions={analysis.recommendedActions}
          officialResources={analysis.officialResources}
        />
      </div>
    </div>
  );
}
