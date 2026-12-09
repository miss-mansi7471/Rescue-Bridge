import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  FileAudio,
  FileCheck2,
  FileText,
  ImagePlus,
  Loader2,
  MapPin,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type {
  IncidentAnalysisResult,
  IncidentCategory,
  IncidentRecord,
} from '../types/incident';
import {
  buildIncidentRecordFromAnalysis,
  INCIDENT_CATEGORIES,
  normalizeIncidentAnalysisResult,
  parseOptionalCoordinates,
  validateReportInput,
} from '../utils/incidentLogic';
import { SAMPLE_REPORT_PRESETS } from '../data/demoIncidents';
import { CategoryIcon } from './PriorityTag';
import { AiAnalysisResultView } from './AiAnalysisResultView';

interface SmartReportViewProps {
  ownerId: string;
  geminiConfigured: boolean | null;
  onSaveIncident: (incident: IncidentRecord) => Promise<void>;
  onOpenReportGenerator: (incident: IncidentRecord) => void;
}

interface MediaFileState {
  name: string;
  mimeType: string;
  base64Data: string;
  previewUrl: string;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

const STEPS = [
  { id: 1, label: 'Incident Details' },
  { id: 2, label: 'Location & Media' },
  { id: 3, label: 'Analyze' },
] as const;

export function SmartReportView({
  ownerId,
  geminiConfigured,
  onSaveIncident,
  onOpenReportGenerator,
}: SmartReportViewProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [description, setDescription] = useState('');
  const [locationText, setLocationText] = useState('');
  const [latitudeText, setLatitudeText] = useState('');
  const [longitudeText, setLongitudeText] = useState('');
  const [category, setCategory] = useState<IncidentCategory>('Infrastructure');
  const [imageFile, setImageFile] = useState<MediaFileState | null>(null);
  const [audioFile, setAudioFile] = useState<MediaFileState | null>(null);

  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [analysisResult, setAnalysisResult] = useState<IncidentAnalysisResult | null>(null);
  const [savedRecord, setSavedRecord] = useState<IncidentRecord | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const ephemeralUrlsRef = useRef<Set<string>>(new Set());

  const revokeUrlIfEphemeral = (url: string | undefined) => {
    if (url && ephemeralUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url);
      ephemeralUrlsRef.current.delete(url);
    }
  };

  useEffect(() => {
    return () => {
      for (const url of ephemeralUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
      ephemeralUrlsRef.current.clear();
    };
  }, []);

  const handleApplyPreset = (presetId: string) => {
    const preset = SAMPLE_REPORT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setDescription(preset.description);
    setLocationText(preset.locationText);
    setLatitudeText(preset.latitudeText);
    setLongitudeText(preset.longitudeText);
    setCategory(preset.category);
    setValidationErrors({});
    setServerError(null);
    setAnalysisResult(null);
    setSavedRecord(null);
    setSaveMessage(null);
  };

  const handleResetForm = () => {
    revokeUrlIfEphemeral(imageFile?.previewUrl);
    revokeUrlIfEphemeral(audioFile?.previewUrl);
    setStep(1);
    setDescription('');
    setLocationText('');
    setLatitudeText('');
    setLongitudeText('');
    setCategory('Infrastructure');
    setImageFile(null);
    setAudioFile(null);
    setValidationErrors({});
    setServerError(null);
    setAnalysisResult(null);
    setSavedRecord(null);
    setSaveMessage(null);
  };

  const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 7 * 1024 * 1024) {
      setValidationErrors((prev) => ({
        ...prev,
        image: 'Image exceeds 7 MB limit.',
      }));
      return;
    }
    try {
      const base64Data = await readFileAsBase64(file);
      const previewUrl = URL.createObjectURL(file);
      revokeUrlIfEphemeral(imageFile?.previewUrl);
      ephemeralUrlsRef.current.add(previewUrl);
      setImageFile({
        name: file.name,
        mimeType: file.type || 'image/jpeg',
        base64Data,
        previewUrl,
      });
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next.image;
        delete next.description;
        return next;
      });
    } catch {
      setValidationErrors((prev) => ({
        ...prev,
        image: 'Could not read image.',
      }));
    }
  };

  const handleAudioChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setValidationErrors((prev) => ({
        ...prev,
        audio: 'Audio exceeds 8 MB limit.',
      }));
      return;
    }
    try {
      const base64Data = await readFileAsBase64(file);
      const previewUrl = URL.createObjectURL(file);
      revokeUrlIfEphemeral(audioFile?.previewUrl);
      ephemeralUrlsRef.current.add(previewUrl);
      setAudioFile({
        name: file.name,
        mimeType: file.type || 'audio/mpeg',
        base64Data,
        previewUrl,
      });
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next.audio;
        delete next.description;
        return next;
      });
    } catch {
      setValidationErrors((prev) => ({
        ...prev,
        audio: 'Could not read audio.',
      }));
    }
  };

  const runAnalysis = async () => {
    setServerError(null);
    setSaveMessage(null);
    setSavedRecord(null);

    const validation = validateReportInput({
      description,
      locationText,
      category,
      latitudeText,
      longitudeText,
      hasImage: Boolean(imageFile),
      hasAudio: Boolean(audioFile),
    });

    if (!validation.valid) {
      setValidationErrors(validation.errors);
      if (validation.errors.description || validation.errors.category) {
        setStep(1);
      } else if (validation.errors.locationText || validation.errors.coordinates) {
        setStep(2);
      }
      return;
    }

    setValidationErrors({});
    setIsAnalyzing(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 50_000);

    try {
      const coords = parseOptionalCoordinates(latitudeText, longitudeText);
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          description: description.trim(),
          locationText: locationText.trim(),
          category,
          latitude: coords.hasCoordinates ? coords.latitude : null,
          longitude: coords.hasCoordinates ? coords.longitude : null,
          image: imageFile
            ? { mimeType: imageFile.mimeType, data: imageFile.base64Data }
            : null,
          audio: audioFile
            ? { mimeType: audioFile.mimeType, data: audioFile.base64Data }
            : null,
        }),
      });

      const rawBody = await response.text();
      let payload: { analysis?: unknown; error?: string } = {};
      let jsonParseFailed = false;
      try {
        payload = rawBody ? (JSON.parse(rawBody) as typeof payload) : {};
      } catch {
        jsonParseFailed = true;
        payload = {};
      }

      if (!response.ok) {
        setServerError(
          payload.error ||
            (jsonParseFailed
              ? `Server error (${response.status}): non-JSON response received.`
              : `Request failed (${response.status}). Please retry.`)
        );
        setAnalysisResult(null);
        return;
      }

      if (jsonParseFailed || !rawBody.trim()) {
        setServerError(
          'Analysis endpoint returned an unexpected non-JSON response. Please check server status and retry.'
        );
        setAnalysisResult(null);
        return;
      }

      const normalized = normalizeIncidentAnalysisResult(payload.analysis, {
        category,
        locationText: locationText.trim(),
      });

      if (!normalized) {
        setServerError(
          payload.error ||
            'Gemini response did not include usable incident fields. Please add more detail or retry.'
        );
        setAnalysisResult(null);
        return;
      }

      setAnalysisResult(normalized);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setServerError('Analysis timed out waiting for the server. Please retry.');
      } else {
        setServerError(
          err instanceof Error ? err.message : 'Unable to reach analysis service.'
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsAnalyzing(false);
    }
  };

  const handleAnalyzeSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runAnalysis();
  };

  const handleSaveToWorkspace = async () => {
    if (!analysisResult) return;
    setIsSaving(true);
    setServerError(null);
    setSaveMessage(null);

    try {
      const record = buildIncidentRecordFromAnalysis({
        analysis: analysisResult,
        description,
        category,
        locationText,
        latitudeText,
        longitudeText,
        hasImageAttachment: Boolean(imageFile),
        imageUrl: imageFile?.previewUrl,
        ownerId,
      });

      await onSaveIncident(record);
      // Keep locally saved photo preview URL live while the workspace stays open
      if (imageFile?.previewUrl) {
        ephemeralUrlsRef.current.delete(imageFile.previewUrl);
      }
      setSavedRecord(record);
      setSaveMessage(`Saved as ${record.id}`);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Failed to save incident.');
    } finally {
      setIsSaving(false);
    }
  };

  const errorCount = Object.keys(validationErrors).length;

  return (
    <div className="space-y-6">
      {/* Header + Quick Presets */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#131b3a]">Report Incident</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Step-by-step multimodal intake &amp; Gemini triage
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {geminiConfigured === false && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              API key missing
            </span>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            {SAMPLE_REPORT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset.id)}
                className="px-2.5 py-1.5 rounded-lg bg-[#f3effc] hover:bg-[#ebe4fa] text-[#5b21b6] text-xs font-medium transition-colors whitespace-nowrap"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Stepper Indicator */}
      <nav aria-label="Reporting steps" className="bg-white border border-[#e8e2f8] rounded-xl p-3">
        <ol className="grid grid-cols-3 gap-2">
          {STEPS.map((item) => {
            const active = step === item.id;
            const completed = step > item.id || Boolean(analysisResult);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setStep(item.id)}
                  className={`w-full flex items-center justify-center sm:justify-start gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#f3effc] text-[#5b21b6]'
                      : completed
                      ? 'text-[#131b3a] hover:bg-[#f7f5fc]'
                      : 'text-slate-500 hover:bg-[#f7f5fc]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[11px] font-mono flex items-center justify-center shrink-0 tabular-nums ${
                      active
                        ? 'bg-[#6d28d9] text-white'
                        : completed
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {completed && !active ? <Check className="w-3 h-3" /> : item.id}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Step-Based Form */}
        <form
          onSubmit={handleAnalyzeSubmit}
          noValidate
          className="xl:col-span-6 bg-white border border-[#e8e2f8] rounded-xl p-6 space-y-5"
        >
          {errorCount > 0 && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Please resolve highlighted fields before analyzing.</span>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              {/* Visual Category Selector */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-[#131b3a] block">Category</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="radiogroup" aria-label="Incident category">
                  {INCIDENT_CATEGORIES.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setCategory(cat)}
                        className={`p-2.5 rounded-lg border text-left transition-colors flex flex-col gap-1.5 ${
                          active
                            ? 'bg-[#f3effc] border-[#6d28d9] text-[#5b21b6]'
                            : 'bg-white border-[#e8e2f8] text-slate-700 hover:bg-[#f7f5fc]'
                        }`}
                      >
                        <CategoryIcon
                          category={cat}
                          className={`w-4 h-4 shrink-0 ${active ? 'text-[#6d28d9]' : 'text-slate-400'}`}
                        />
                        <span className="text-[11px] font-semibold leading-snug">
                          {cat}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {validationErrors.category && (
                  <p className="text-xs font-medium text-rose-700">{validationErrors.category}</p>
                )}
              </div>

              {/* Description Field */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="report-description" className="text-xs font-bold text-[#131b3a]">
                    Incident Description
                  </label>
                  <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                    {description.length}/5000
                  </span>
                </div>
                <textarea
                  id="report-description"
                  rows={6}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe hazards, injuries, smells, damage, or unverified witness notes..."
                  className="w-full rounded-xl border border-[#d6cceb] bg-white px-4 py-3 text-sm text-[#131b3a] placeholder:text-slate-400 focus:border-[#6d28d9] focus:outline-none focus:ring-2 focus:ring-[#6d28d9]/15"
                />
                {validationErrors.description && (
                  <p className="text-xs font-medium text-rose-700 flex items-center gap-1.5" role="alert">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {validationErrors.description}
                  </p>
                )}
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#131b3a] text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
                >
                  Next: Location &amp; Media
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              {/* Compact Location Input */}
              <div className="space-y-1.5">
                <label htmlFor="report-location" className="text-xs font-bold text-[#131b3a] block">
                  Location
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#6d28d9] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="report-location"
                    type="text"
                    value={locationText}
                    onChange={(e) => setLocationText(e.target.value)}
                    placeholder="Address, intersection, or zone"
                    className="w-full rounded-lg border border-[#d6cceb] bg-white pl-9 pr-3.5 py-2.5 text-sm text-[#131b3a] placeholder:text-slate-400 focus:border-[#6d28d9] focus:outline-none focus:ring-2 focus:ring-[#6d28d9]/15"
                  />
                </div>
                {validationErrors.locationText && (
                  <p className="text-xs font-medium text-rose-700 flex items-center gap-1.5" role="alert">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {validationErrors.locationText}
                  </p>
                )}
              </div>

              {/* Collapsible Optional GPS Coordinates */}
              <details
                open={Boolean(latitudeText || longitudeText || validationErrors.coordinates)}
                className="group rounded-xl bg-[#f7f5fc] border border-[#e8e2f8] p-3.5"
              >
                <summary className="flex items-center justify-between text-xs font-semibold text-[#131b3a] cursor-pointer list-none">
                  <span>GPS Coordinates (Optional)</span>
                  <ChevronDown className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-180" />
                </summary>
                <div className="grid grid-cols-2 gap-3 pt-3 mt-2 border-t border-[#e8e2f8]">
                  <div>
                    <label htmlFor="report-lat" className="text-[11px] font-medium text-slate-500 block mb-1">
                      Latitude
                    </label>
                    <input
                      id="report-lat"
                      type="text"
                      inputMode="decimal"
                      value={latitudeText}
                      onChange={(e) => setLatitudeText(e.target.value)}
                      placeholder="37.7749"
                      className="w-full rounded-lg border border-[#d6cceb] bg-white px-3 py-2 text-xs font-mono text-[#131b3a]"
                    />
                  </div>
                  <div>
                    <label htmlFor="report-lng" className="text-[11px] font-medium text-slate-500 block mb-1">
                      Longitude
                    </label>
                    <input
                      id="report-lng"
                      type="text"
                      inputMode="decimal"
                      value={longitudeText}
                      onChange={(e) => setLongitudeText(e.target.value)}
                      placeholder="-122.4194"
                      className="w-full rounded-lg border border-[#d6cceb] bg-white px-3 py-2 text-xs font-mono text-[#131b3a]"
                    />
                  </div>
                </div>
                {validationErrors.coordinates && (
                  <p className="text-xs font-medium text-rose-700 mt-2" role="alert">
                    {validationErrors.coordinates}
                  </p>
                )}
              </details>

              {/* Visual Upload Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="text-xs font-bold text-[#131b3a] block">Photo Evidence</span>
                  <label
                    htmlFor="report-image-upload"
                    className="flex flex-col items-center justify-center gap-2 px-4 py-5 rounded-xl border border-dashed border-[#c4b5fd] bg-[#f7f5fc] hover:bg-[#f3effc] text-xs font-semibold text-[#5b21b6] cursor-pointer transition-colors"
                  >
                    <ImagePlus className="w-5 h-5" />
                    <span>{imageFile ? 'Replace Photo' : 'Upload Photo'}</span>
                  </label>
                  <input
                    id="report-image-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleImageChange}
                    className="sr-only"
                  />
                  {validationErrors.image && (
                    <p className="text-xs text-rose-700">{validationErrors.image}</p>
                  )}
                  {imageFile && (
                    <div className="relative rounded-lg overflow-hidden border border-[#e3dbf5]">
                      <img
                        src={imageFile.previewUrl}
                        alt="Uploaded incident preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-24 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          revokeUrlIfEphemeral(imageFile.previewUrl);
                          setImageFile(null);
                        }}
                        aria-label="Remove photo"
                        className="absolute top-1.5 right-1.5 p-1 rounded-md bg-[#131b3a]/85 text-white hover:bg-[#131b3a]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-bold text-[#131b3a] block">Audio Clip</span>
                  <label
                    htmlFor="report-audio-upload"
                    className="flex flex-col items-center justify-center gap-2 px-4 py-5 rounded-xl border border-dashed border-[#c4b5fd] bg-[#f7f5fc] hover:bg-[#f3effc] text-xs font-semibold text-[#5b21b6] cursor-pointer transition-colors"
                  >
                    <FileAudio className="w-5 h-5" />
                    <span>{audioFile ? 'Replace Audio' : 'Upload Audio'}</span>
                  </label>
                  <input
                    id="report-audio-upload"
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioChange}
                    className="sr-only"
                  />
                  {validationErrors.audio && (
                    <p className="text-xs text-rose-700">{validationErrors.audio}</p>
                  )}
                  {audioFile && (
                    <div className="p-2.5 rounded-lg border border-[#e3dbf5] bg-[#f7f5fc] space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#131b3a]">
                        <span className="truncate font-medium">{audioFile.name}</span>
                        <button
                          type="button"
                          onClick={() => {
                            revokeUrlIfEphemeral(audioFile.previewUrl);
                            setAudioFile(null);
                          }}
                          aria-label="Remove audio"
                          className="text-rose-700 hover:text-rose-900"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <audio controls src={audioFile.previewUrl} className="w-full h-8" />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#e3dbf5] text-xs font-semibold text-[#131b3a] hover:bg-[#f7f5fc]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#131b3a] text-white text-xs font-semibold hover:bg-slate-800"
                >
                  Next: Review
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#f7f5fc] border border-[#e8e2f8] space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#131b3a]">Intake Summary</span>
                  <span className="text-[#5b21b6] font-semibold">{category}</span>
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] text-slate-500 block">Location</span>
                  <span className="font-medium text-[#131b3a] block">
                    {locationText.trim() || 'Missing location'}
                    {latitudeText && longitudeText ? ` (${latitudeText}, ${longitudeText})` : ''}
                  </span>
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] text-slate-500 block">Notes</span>
                  <p className="text-[#131b3a] line-clamp-3">
                    {description.trim() || 'No text provided'}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-slate-600">
                  <span>Photo: {imageFile ? imageFile.name : 'None'}</span>
                  <span aria-hidden="true">·</span>
                  <span>Audio: {audioFile ? audioFile.name : 'None'}</span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#e3dbf5] text-xs font-semibold text-[#131b3a] hover:bg-[#f7f5fc]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#131b3a]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear
                </button>
              </div>
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                <span>{serverError}</span>
              </div>
              <button
                type="button"
                onClick={() => void runAnalysis()}
                className="px-2.5 py-1 rounded-md bg-white border border-rose-200 text-[11px] font-semibold text-rose-800 hover:bg-rose-100 shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {/* Prominent Analyze CTA */}
          <button
            type="submit"
            disabled={isAnalyzing}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#6d28d9] text-white text-sm font-semibold hover:bg-[#5b21b6] disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing Incident...
              </>
            ) : (
              <>
                <ShieldAlert className="w-4 h-4" />
                Analyze Incident
              </>
            )}
          </button>
        </form>

        {/* Right Side: Organized AI Analysis Results */}
        <div className="xl:col-span-6 space-y-4">
          {!analysisResult && !isAnalyzing && (
            <div className="bg-white border border-[#e8e2f8] rounded-xl p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#f3effc] text-[#6d28d9] flex items-center justify-center mx-auto">
                <FileCheck2 className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-[#131b3a]">AI Triage Ready</h2>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Complete intake and click Analyze Incident to generate hazards, uncertainties, and
                action cards.
              </p>
            </div>
          )}

          {isAnalyzing && (
            <div className="bg-white border border-[#e8e2f8] rounded-xl p-6 space-y-4" aria-busy="true">
              <div className="flex items-center gap-3">
                <Loader2 className="w-5 h-5 animate-spin text-[#6d28d9]" />
                <span className="text-sm font-semibold text-[#131b3a]">
                  Analyzing text &amp; media with Gemini...
                </span>
              </div>
              <div className="space-y-3 animate-pulse">
                <div className="h-5 bg-[#f3effc] rounded w-2/3" />
                <div className="h-14 bg-[#f7f5fc] rounded-lg w-full" />
                <div className="grid grid-cols-3 gap-3">
                  <div className="h-24 bg-[#f7f5fc] rounded-lg" />
                  <div className="h-24 bg-[#f7f5fc] rounded-lg" />
                  <div className="h-24 bg-[#f7f5fc] rounded-lg" />
                </div>
              </div>
            </div>
          )}

          {analysisResult && !isAnalyzing && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <AiAnalysisResultView analysis={analysisResult} />

              <div className="bg-white border border-[#e8e2f8] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                {!savedRecord ? (
                  <button
                    type="button"
                    onClick={handleSaveToWorkspace}
                    disabled={isSaving}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6d28d9] text-white text-xs font-semibold hover:bg-[#5b21b6] disabled:opacity-60 transition-colors"
                  >
                    {isSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    Save Incident
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-semibold text-teal-700 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      {saveMessage}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenReportGenerator(savedRecord)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#131b3a] text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Export PDF
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
