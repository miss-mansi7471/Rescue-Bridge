import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { MapPin, AlertCircle } from 'lucide-react';
import type { IncidentPriority, IncidentRecord } from '../types/incident';
import { getMapVisibleIncidents } from '../utils/incidentLogic';

interface IncidentMapProps {
  incidents: IncidentRecord[];
  selectedIncidentId?: string | null;
  onSelectIncident?: (incident: IncidentRecord) => void;
  heightClass?: string;
}

const PRIORITY_MARKER_COLORS: Record<IncidentPriority, string> = {
  Critical: '#dc2626',
  High: '#d97706',
  Medium: '#5b21b6',
  Low: '#0f766e',
};

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function IncidentMap({
  incidents,
  selectedIncidentId,
  onSelectIncident,
  heightClass = 'h-80',
}: IncidentMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectIncident);
  onSelectRef.current = onSelectIncident;
  const lastBoundsKeyRef = useRef<string>('');
  const [tileWarning, setTileWarning] = useState(false);

  const mappableIncidents = useMemo(() => getMapVisibleIncidents(incidents), [incidents]);
  const excludedCount = incidents.length - mappableIncidents.length;
  const boundsKey = useMemo(
    () => mappableIncidents.map((i) => `${i.id}:${i.latitude}:${i.longitude}`).join('|'),
    [mappableIncidents]
  );

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [37.768, -122.425],
      zoom: 12,
      zoomControl: true,
      scrollWheelZoom: false,
      zoomAnimation: false,
      fadeAnimation: false,
      markerZoomAnimation: false,
    });

    const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });

    tileLayer.on('tileerror', () => {
      setTileWarning(true);
    });

    tileLayer.addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layerGroup;

    return () => {
      map.stop();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      lastBoundsKeyRef.current = '';
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = markersLayerRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    if (mappableIncidents.length === 0) {
      lastBoundsKeyRef.current = '';
      return;
    }

    const bounds: L.LatLngExpression[] = [];

    for (const inc of mappableIncidents) {
      if (inc.latitude === undefined || inc.longitude === undefined) continue;
      const color = PRIORITY_MARKER_COLORS[inc.priority];
      const isSelected = inc.id === selectedIncidentId;
      const badgeLabel = inc.isDemo ? 'DEMO' : 'SAVED';

      const iconHtml = `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-90%);">
          <div style="background:${color};color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;border:${isSelected ? '2px solid #131b3a' : '1.5px solid #ffffff'};box-shadow:0 2px 6px rgba(19,27,58,0.28);white-space:nowrap;">
            ${escapeHtml(inc.priority.toUpperCase())} · ${badgeLabel}
          </div>
          <div style="width:10px;height:10px;border-radius:9999px;background:${color};border:2px solid #fff;margin-top:2px;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>
        </div>
      `;

      const icon = L.divIcon({
        className: 'rescuebridge-marker-icon',
        html: iconHtml,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([inc.latitude, inc.longitude], { icon });
      const popupHtml = `
        <div style="min-width:210px;font-family:'DM Sans',sans-serif;color:#131b3a;">
          <div style="font-size:11px;font-weight:700;color:#5b21b6;margin-bottom:3px;">
            ${escapeHtml(inc.id)} ${inc.isDemo ? '(DEMO LOCATION)' : '(SAVED RECORD)'}
          </div>
          <div style="font-size:13px;font-weight:700;line-height:1.3;margin-bottom:4px;">
            ${escapeHtml(inc.title)}
          </div>
          <div style="font-size:11px;color:#475569;margin-bottom:4px;">
            ${escapeHtml(inc.locationText)}
          </div>
          <div style="font-size:11px;font-weight:600;color:${color};">
            Priority: ${escapeHtml(inc.priority)} · ${escapeHtml(inc.status)}
          </div>
        </div>
      `;
      marker.bindPopup(popupHtml);

      marker.on('click', () => {
        onSelectRef.current?.(inc);
      });

      marker.addTo(layerGroup);
      bounds.push([inc.latitude, inc.longitude]);
    }

    if (lastBoundsKeyRef.current !== boundsKey) {
      lastBoundsKeyRef.current = boundsKey;
      if (bounds.length === 1) {
        map.setView(bounds[0], 14, { animate: false });
      } else if (bounds.length > 1) {
        map.fitBounds(L.latLngBounds(bounds), {
          padding: [36, 36],
          maxZoom: 14,
          animate: false,
        });
      }
    }
  }, [mappableIncidents, boundsKey, selectedIncidentId]);

  return (
    <div className="space-y-2.5">
      <div
        className={`relative w-full ${heightClass} rounded-lg overflow-hidden border border-[#e3dbf5] bg-[#f1edf9]`}
        data-testid="incident-map-container"
      >
        <div ref={containerRef} className="w-full h-full" aria-label="Interactive OpenStreetMap of incidents with supplied coordinates" />

        {mappableIncidents.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#f7f5fc]/90 p-6 text-center z-[5]">
            <MapPin className="w-8 h-8 text-[#6d28d9] mb-2" />
            <p className="text-sm font-semibold text-[#131b3a]">No Incidents With Supplied Coordinates</p>
            <p className="text-xs text-slate-600 mt-1 max-w-sm">
              RescueBridge only maps incidents that include explicit latitude and longitude coordinates.
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex items-center gap-3">
          <span>
            Showing <strong className="text-[#131b3a] tabular-nums">{mappableIncidents.length}</strong>{' '}
            coordinate-verified {mappableIncidents.length === 1 ? 'location' : 'locations'}
          </span>
          {excludedCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-800 font-medium">
                {excludedCount} {excludedCount === 1 ? 'incident' : 'incidents'} without coordinates excluded
              </span>
            </>
          )}
        </div>
        {tileWarning && (
          <span className="inline-flex items-center gap-1 text-amber-800">
            <AlertCircle className="w-3.5 h-3.5" />
            Map tiles restricted offline; coordinate markers remain active.
          </span>
        )}
      </div>
    </div>
  );
}
