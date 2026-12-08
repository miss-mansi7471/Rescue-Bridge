export type IncidentCategory =
  | 'Natural Disaster'
  | 'Infrastructure'
  | 'Fire & Hazmat'
  | 'Medical'
  | 'Utility Outage'
  | 'Traffic & Transit'
  | 'Security & Public Safety'
  | 'Other';

export type IncidentPriority = 'Critical' | 'High' | 'Medium' | 'Low';

export type IncidentStatus = 'Under Review' | 'Action Planned' | 'Monitoring' | 'Resolved';

export interface IncidentAnalysisResult {
  title: string;
  incidentType: string;
  summary: string;
  priority: IncidentPriority;
  priorityExplanation: string;
  potentialHazards: string[];
  availableEvidence: string[];
  missingInformation: string[];
  uncertainties: string[];
  recommendedActions: string[];
  officialResources: string[];
  audioTranscript?: string;
}

export interface IncidentRecord {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: IncidentCategory;
  priority: IncidentPriority;
  priorityExplanation: string;
  status: IncidentStatus;
  locationText: string;
  hasCoordinates: boolean;
  latitude?: number;
  longitude?: number;
  incidentType: string;
  summary: string;
  potentialHazards: string[];
  availableEvidence: string[];
  missingInformation: string[];
  uncertainties: string[];
  recommendedActions: string[];
  officialResources: string[];
  coordinatorNotes: string;
  audioTranscript?: string;
  imageUrl?: string;
  hasImageAttachment: boolean;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  displayName: string;
  defaultRegion: string;
  showDemoData: boolean;
  highlightUncertainties: boolean;
}

export interface ServerConfigStatus {
  status: string;
  geminiConfigured: boolean;
  analysisModel: string;
  transcriptionModel: string;
  runtimeEnv: string;
}

export type AppView =
  | 'dashboard'
  | 'report'
  | 'incidents'
  | 'map'
  | 'reports-pdf'
  | 'settings';
