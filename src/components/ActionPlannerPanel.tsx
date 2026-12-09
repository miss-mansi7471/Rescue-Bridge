import { useMemo } from 'react';
import {
  AlertOctagon,
  Clock,
  ExternalLink,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import {
  OFFICIAL_RESOURCES_DIRECTORY,
  splitRecommendedActions,
} from '../utils/incidentLogic';

interface ActionPlannerPanelProps {
  recommendedActions: string[];
  officialResources: string[];
}

export function ActionPlannerPanel({
  recommendedActions,
  officialResources,
}: ActionPlannerPanelProps) {
  const { immediate, followUp } = useMemo(
    () => splitRecommendedActions(recommendedActions),
    [recommendedActions]
  );

  return (
    <div className="space-y-4">
      {/* Safety Notice */}
      <div className="rounded-xl bg-[#131b3a] text-white px-4 py-3 flex items-start gap-3">
        <ShieldAlert className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs leading-relaxed">
          <strong className="font-semibold">Non-Dispatch Notice:</strong> RescueBridge does not
          contact emergency services. Dial <strong>911</strong> or local dispatch directly for
          life-safety threats.
        </p>
      </div>

      {/* Immediate vs Follow-Up Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-rose-800 flex items-center gap-1.5">
              <AlertOctagon className="w-3.5 h-3.5" aria-hidden="true" />
              Immediate Actions
            </h4>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              {immediate.length}
            </span>
          </div>

          {immediate.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">No immediate actions listed.</p>
          ) : (
            <div className="space-y-2">
              {immediate.map((action, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg bg-rose-50/70 border border-rose-200/80 flex items-start gap-2.5"
                >
                  <span className="w-5 h-5 rounded-md bg-rose-700 text-white text-[11px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-rose-800 block">
                      Immediate Priority
                    </span>
                    <p className="text-xs text-[#131b3a] leading-snug mt-0.5">{action}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-[#4c1d95] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              Follow-Up Actions
            </h4>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              {followUp.length}
            </span>
          </div>

          {followUp.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">No secondary follow-up items.</p>
          ) : (
            <div className="space-y-2">
              {followUp.map((action, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg bg-[#f7f5fc] border border-[#e3dbf5] flex items-start gap-2.5"
                >
                  <span className="w-5 h-5 rounded-md bg-[#6d28d9] text-white text-[11px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {immediate.length + idx + 1}
                  </span>
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-[#5b21b6] block">
                      Follow-Up Step
                    </span>
                    <p className="text-xs text-[#131b3a] leading-snug mt-0.5">{action}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Official Resources */}
      <div className="p-3.5 rounded-xl bg-[#f3effc] border border-[#ddd6fe] space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#131b3a]">
          <PhoneCall className="w-3.5 h-3.5 text-[#6d28d9]" aria-hidden="true" />
          Official Resources
        </div>
        {officialResources.length > 0 && (
          <ul className="space-y-1 text-xs text-[#131b3a] list-disc pl-4">
            {officialResources.map((res, idx) => (
              <li key={idx}>{res}</li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          {OFFICIAL_RESOURCES_DIRECTORY.slice(0, 3).map((item) => (
            <a
              key={item.id}
              href={item.url}
              target="_blank"
              rel="noreferrer"
              title={item.contact}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#ddd6fe] text-xs font-medium text-[#5b21b6] hover:bg-[#ede9fe] transition-colors"
            >
              {item.name}
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
