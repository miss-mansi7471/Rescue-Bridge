import {
  AlertOctagon,
  AlertTriangle,
  Building2,
  Car,
  CheckCircle2,
  Clock,
  CloudLightning,
  Eye,
  Flame,
  HeartPulse,
  HelpCircle,
  Info,
  ListChecks,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import type {
  IncidentCategory,
  IncidentPriority,
  IncidentStatus,
} from '../types/incident';

export function PriorityBadge({ priority }: { priority: IncidentPriority }) {
  const styles: Record<
    IncidentPriority,
    { bg: string; text: string; border: string; icon: typeof AlertOctagon }
  > = {
    Critical: {
      bg: 'bg-rose-50',
      text: 'text-rose-700',
      border: 'border-rose-200/80',
      icon: AlertOctagon,
    },
    High: {
      bg: 'bg-amber-50',
      text: 'text-amber-700',
      border: 'border-amber-200/80',
      icon: AlertTriangle,
    },
    Medium: {
      bg: 'bg-[#f3effc]',
      text: 'text-[#5b21b6]',
      border: 'border-[#ddd6fe]',
      icon: Info,
    },
    Low: {
      bg: 'bg-teal-50',
      text: 'text-teal-700',
      border: 'border-teal-200/80',
      icon: CheckCircle2,
    },
  };

  const cfg = styles[priority];
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 ${cfg.bg} ${cfg.text} ${cfg.border}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {priority}
    </span>
  );
}

export function StatusIndicator({ status }: { status: IncidentStatus }) {
  const map: Record<
    IncidentStatus,
    { bg: string; text: string; border: string; icon: typeof Clock }
  > = {
    'Under Review': {
      bg: 'bg-violet-50',
      text: 'text-violet-700',
      border: 'border-violet-200/80',
      icon: Clock,
    },
    'Action Planned': {
      bg: 'bg-indigo-50',
      text: 'text-indigo-700',
      border: 'border-indigo-200/80',
      icon: ListChecks,
    },
    Monitoring: {
      bg: 'bg-amber-50',
      text: 'text-amber-700',
      border: 'border-amber-200/80',
      icon: Eye,
    },
    Resolved: {
      bg: 'bg-emerald-50',
      text: 'text-emerald-700',
      border: 'border-emerald-200/80',
      icon: ShieldCheck,
    },
  };
  const cfg = map[status];
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${cfg.bg} ${cfg.text} ${cfg.border}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {status}
    </span>
  );
}

export function CategoryIcon({
  category,
  className = 'w-4 h-4',
}: {
  category: IncidentCategory;
  className?: string;
}) {
  const map: Record<IncidentCategory, typeof Building2> = {
    'Natural Disaster': CloudLightning,
    Infrastructure: Building2,
    'Fire & Hazmat': Flame,
    Medical: HeartPulse,
    'Utility Outage': Zap,
    'Traffic & Transit': Car,
    'Security & Public Safety': ShieldAlert,
    Other: HelpCircle,
  };
  const Icon = map[category] ?? HelpCircle;
  return <Icon className={className} aria-hidden="true" />;
}
