import type { IncidentRecord } from '../types/incident';

export const DEMO_INCIDENTS: IncidentRecord[] = [
  {
    id: 'DEMO-101',
    ownerId: 'demo-workspace',
    title: 'Fallen oak limb across energized residential power lines',
    description:
      'Caller reports a heavy oak branch snapped during 45 mph gusts and came down across overhead distribution wires on Maplecrest Ave near house 142. Wet pavement and orange cones placed by neighbor, no active arcing seen right now, unsure if lines are de-energized.',
    category: 'Utility Outage',
    priority: 'Critical',
    priorityExplanation:
      'Classified Critical because a tree limb is resting directly on overhead utility conductors above wet asphalt in a residential block, creating severe electrocution and fire potential until utility crews confirm de-energization.',
    status: 'Under Review',
    locationText: '142 Maplecrest Ave, Sunset District (Demo)',
    hasCoordinates: true,
    latitude: 37.7689,
    longitude: -122.4481,
    incidentType: 'Downed / Compromised Overhead Power Line',
    summary:
      'A large oak branch has fallen across overhead residential power lines above wet asphalt on Maplecrest Ave. Safety cones are visible near the scene, and no active electrical arcing is confirmed in the photo, though line energization status remains unknown.',
    potentialHazards: [
      'Live electrical shock or step-potential hazard across wet asphalt',
      'Secondary line snap or pole structural load failure under tree weight',
      'Ignition risk if energized conductor contacts dry foliage or nearby roofs',
    ],
    availableEvidence: [
      'Submitted field photo shows a fractured oak limb resting across overhead conductors with wet road surface and two orange traffic cones',
      'Witness description notes recent 45 mph wind gusts and proximity to residential driveways',
    ],
    missingInformation: [
      'Whether the utility provider has isolated or de-energized the feeder circuit',
      'Exact number of households currently experiencing outage or brownout',
      'Confirmation that all nearby residents are indoors and clear of the 35-foot perimeter',
    ],
    uncertainties: [
      'Energization state of the overhead lines cannot be determined visually from the photograph',
      'Whether a utility crew has already been dispatched by a separate caller is unverified',
    ],
    recommendedActions: [
      'Maintain a strict 35-foot (10-meter) exclusion perimeter around the pole, downed branch, and wet pavement',
      'Manually contact local emergency services (911) and the electric utility emergency line immediately',
      'Advise neighbors to stay indoors and avoid touching metal fences, puddles, or vehicles near the span',
    ],
    officialResources: [
      'Local Emergency Dispatch (911) — report energized conductor hazard',
      'Electric Utility Outage & Wire-Down Hotline',
      'Ready.gov Power Outage & Downed Line Safety Guidance',
    ],
    coordinatorNotes: 'Demo baseline record illustrating Critical utility triage with photo evidence.',
    imageUrl: '/src/assets/images/demo_storm_powerline_1796711706997.jpg',
    hasImageAttachment: true,
    isDemo: true,
    createdAt: '2026-12-07T18:15:00.000Z',
    updatedAt: '2026-12-07T19:40:00.000Z',
  },
  {
    id: 'DEMO-102',
    ownerId: 'demo-workspace',
    title: 'Standing stormwater flooding inside 4th Street rail underpass',
    description:
      'Storm runoff backed up past the storm grates inside the 4th Street concrete underpass. Water is up to curb height across both westbound lanes, road closed sign is placed at the east approach, unsure how deep the center dip is.',
    category: 'Infrastructure',
    priority: 'High',
    priorityExplanation:
      'Classified High due to an impassable arterial roadway underpass with unknown center-channel water depth, creating vehicle stalling and submerged-hazard risks for motorists.',
    status: 'Action Planned',
    locationText: '4th Street Underpass & Berry Corridor (Demo)',
    hasCoordinates: true,
    latitude: 37.7755,
    longitude: -122.4042,
    incidentType: 'Urban Roadway Underpass Flooding',
    summary:
      'Stormwater has pooled across the full roadway width inside the 4th Street underpass, reaching curb height at the perimeter. A temporary road-closed barricade is present at one approach, while water depth at the lowest grade point remains unmeasured.',
    potentialHazards: [
      'Vehicle stalling or occupant entrapment in deeper center-dip standing water',
      'Hidden submerged debris, open drainage grates, or electrical junction exposure',
      'Traffic diversion congestion onto adjacent neighborhood intersections',
    ],
    availableEvidence: [
      'Submitted photo confirms standing turbid water spanning lanes inside concrete underpass',
      'Orange ROAD CLOSED barricade visible on the foreground approach',
    ],
    missingInformation: [
      'Exact water depth in inches/centimeters at the lowest point of the underpass',
      'Whether the opposite approach has an active barricade preventing wrong-way entry',
      'Status of municipal storm-drain pump station operation',
    ],
    uncertainties: [
      'Rate of water rise or recession cannot be confirmed from a single static photograph',
      'Possible contamination with fuel or sewage runoff is unverified',
    ],
    recommendedActions: [
      'Verify both eastbound and westbound approaches have visible physical barricades',
      'Coordinate with Municipal Public Works / Storm Drainage crew for pump and grate clearance',
      'Issue traveler detour notice advising drivers never to bypass flood barricades',
    ],
    officialResources: [
      'Municipal 311 / Public Works Flood & Drainage Operations',
      'Ready.gov Flood Safety (Turn Around, Don’t Drown)',
      'Local Transit Authority Service Advisories',
    ],
    coordinatorNotes: 'Public works pump inspection requested in demo scenario.',
    imageUrl: '/src/assets/images/demo_flooded_underpass_1796711707117.jpg',
    hasImageAttachment: true,
    isDemo: true,
    createdAt: '2026-12-07T16:45:00.000Z',
    updatedAt: '2026-12-07T19:10:00.000Z',
  },
  {
    id: 'DEMO-103',
    ownerId: 'demo-workspace',
    title: 'Smoke venting from rooftop exhaust duct at Pier 4 loading dock',
    description:
      'Facility supervisor noticed steady light-gray smoke coming out of the roof exhaust duct above Receiving Bays 1-6. Yard crew placed orange cones along the apron and stepped out, unclear if it is a burnt HVAC belt, compressor fault, or interior fire.',
    category: 'Fire & Hazmat',
    priority: 'High',
    priorityExplanation:
      'Classified High because continuous smoke is discharging from an industrial warehouse ventilation stack with unknown source material inside an active loading facility.',
    status: 'Under Review',
    locationText: 'Pier 4 Logistics Warehouse, Bays 1–6 (Demo)',
    hasCoordinates: true,
    latitude: 37.7524,
    longitude: -122.3885,
    incidentType: 'Industrial Building Smoke / Ventilation Fault',
    summary:
      'Continuous light-gray smoke is venting from a metal rooftop exhaust stack above Receiving Bays 1–6 at an industrial warehouse. Safety cones mark the apron perimeter and a worker is outside, while the internal source of combustion or mechanical overheating is unconfirmed.',
    potentialHazards: [
      'Possible concealed duct fire or spreading electrical/mechanical ignition inside the building',
      'Respiratory exposure to unknown combustion byproducts or refrigerant fumes',
      'Obstruction of loading apron access if parked delivery vehicles remain near bays',
    ],
    availableEvidence: [
      'Uploaded photograph shows light-gray plume venting from rooftop cylindrical duct above Bay 3–4',
      'Orange safety cones deployed across concrete apron; personnel visible outside structure',
    ],
    missingInformation: [
      'Interior smoke alarm panel status and sprinkler flow indicators',
      'Inventory of stored materials or hazardous substances inside Bays 1–6',
      'Confirmation that all warehouse staff have evacuated and been accounted for at the muster point',
    ],
    uncertainties: [
      'Whether smoke originates from mechanical HVAC overheating or active structural fire is unverified',
      'Exact toxicity of vented plume cannot be determined visually',
    ],
    recommendedActions: [
      'Evacuate interior bays immediately and conduct headcount at the upwind assembly point',
      'Manually contact 911 / Fire Department so trained crews can inspect the duct with thermal imaging',
      'Keep loading dock apron clear for emergency apparatus and isolate non-essential power if safe',
    ],
    officialResources: [
      'Local Fire Department / 911 Emergency Dispatch',
      'CHEMTREC / Poison Control (1-800-222-1222) if chemical odor develops',
      'OSHA Facility Evacuation & Muster Guidelines',
    ],
    coordinatorNotes: 'Awaiting confirmation on interior alarm panel readout.',
    imageUrl: '/src/assets/images/demo_warehouse_smoke_1796711708451.jpg',
    hasImageAttachment: true,
    isDemo: true,
    createdAt: '2026-12-07T15:20:00.000Z',
    updatedAt: '2026-12-07T18:55:00.000Z',
  },
  {
    id: 'DEMO-104',
    ownerId: 'demo-workspace',
    title: 'Traffic signal blackout along Market & 8th transit corridor',
    description:
      'Signals at Market & 8th and Market & 9th went dark about 20 minutes ago. Buses and delivery trucks are backing up, pedestrians crossing cautiously. No collision reported yet.',
    category: 'Traffic & Transit',
    priority: 'Medium',
    priorityExplanation:
      'Classified Medium because dark signalized intersections elevate collision and pedestrian risk along a busy corridor, though no injuries or crashes are currently reported.',
    status: 'Monitoring',
    locationText: 'Market St & 8th St Intersection (Demo)',
    hasCoordinates: true,
    latitude: 37.7778,
    longitude: -122.4167,
    incidentType: 'Multi-Intersection Traffic Signal Outage',
    summary:
      'Traffic control signals at two consecutive intersections along Market Street are completely dark, causing transit delays and unguided pedestrian crossings. No collisions have been reported so far.',
    potentialHazards: [
      'Right-angle vehicle collisions if drivers fail to treat dark signals as four-way stops',
      'Pedestrian and cyclist conflict in low-visibility dusk conditions',
      'Transit corridor gridlock delaying emergency vehicle passage',
    ],
    availableEvidence: [
      'Reporter observation covering Market & 8th and Market & 9th intersections over a 20-minute window',
    ],
    missingInformation: [
      'Whether nearby street lighting or building power is also affected',
      'Presence of traffic control officers on site',
    ],
    uncertainties: [
      'Root cause (controller cabinet fault vs localized grid outage) is unconfirmed',
    ],
    recommendedActions: [
      'Report signal outage to Municipal Transportation Traffic Management Center',
      'Request temporary traffic control officer deployment if outage persists during peak commute',
      'Advise commuters and transit riders to treat intersections as all-way stops and use high visibility',
    ],
    officialResources: [
      'Municipal 311 / Traffic Signal Operations',
      'Local Non-Emergency Police Traffic Line',
    ],
    coordinatorNotes: 'Monitoring corridor congestion every 30 minutes.',
    hasImageAttachment: false,
    isDemo: true,
    createdAt: '2026-12-07T14:05:00.000Z',
    updatedAt: '2026-12-07T17:30:00.000Z',
  },
  {
    id: 'DEMO-105',
    ownerId: 'demo-workspace',
    title: 'Reported chemical odor and dizziness in Midtown Transit Concourse',
    description:
      'Two commuters messaged separately about a sharp solvent smell near the lower mezzanine faregates at Midtown Transit Concourse and feeling lightheaded. Exact concourse entrance and coordinates were not shared yet.',
    category: 'Medical',
    priority: 'Critical',
    priorityExplanation:
      'Classified Critical because multiple occupants report acute neurological symptoms (dizziness/lightheadedness) alongside an unidentified chemical odor in an enclosed public transit space.',
    status: 'Under Review',
    locationText: 'Midtown Transit Concourse, Lower Mezzanine — exact coordinates unverified (Demo)',
    hasCoordinates: false,
    incidentType: 'Suspected Enclosed-Space Chemical Vapor / Symptomatic Exposure',
    summary:
      'Two separate unverified commuter reports describe a sharp solvent odor and dizziness near the lower mezzanine faregates of Midtown Transit Concourse. Exact station entrance and GPS coordinates were not supplied.',
    potentialHazards: [
      'Acute inhalation toxicity or oxygen displacement in an enclosed underground concourse',
      'Potential rapid escalation affecting high-density commuter foot traffic',
      'Risk of secondary fainting or crowd-rush injuries near escalators',
    ],
    availableEvidence: [
      'Two independent text messages citing sharp solvent odor and dizziness symptoms',
    ],
    missingInformation: [
      'Exact station street address, concourse entrance, and GPS coordinates',
      'Number of symptomatic individuals and severity of respiratory distress',
      'Whether transit station staff or ventilation override have been alerted',
    ],
    uncertainties: [
      'Source and chemical identity of odor are completely unverified (could be maintenance solvent or hazardous leak)',
      'Exact station wing/platform location not confirmed; excluded from Incident Map until coordinates are verified',
    ],
    recommendedActions: [
      'Instruct callers to exit immediately to fresh outdoor air at street level',
      'Manually contact 911 / Transit Police and Hazmat EMS with exact station entrance details',
      'Alert station attendants to halt entry into the lower mezzanine pending air-quality monitoring',
    ],
    officialResources: [
      'Local Emergency Dispatch (911)',
      'Poison Control Center (1-800-222-1222)',
      'Transit Control Center Emergency Line',
    ],
    coordinatorNotes:
      'Intentionally lacks coordinates in demo dataset to demonstrate strict coordinate-only map filtering.',
    hasImageAttachment: false,
    isDemo: true,
    createdAt: '2026-12-07T19:00:00.000Z',
    updatedAt: '2026-12-07T19:50:00.000Z',
  },
  {
    id: 'DEMO-106',
    ownerId: 'demo-workspace',
    title: 'Cleared storm branches and storm drain blockage at Cedar Ridge Trailhead',
    description:
      'Park volunteer confirmed fallen eucalyptus twigs and leaves clogging the culvert grate at Cedar Ridge Trailhead parking lot were raked clear; minor pooling has drained.',
    category: 'Natural Disaster',
    priority: 'Low',
    priorityExplanation:
      'Classified Low because the localized drainage blockage has already been cleared and residual pooling is receding with no threat to structures or traffic.',
    status: 'Resolved',
    locationText: 'Cedar Ridge Trailhead Parking Lot (Demo)',
    hasCoordinates: true,
    latitude: 37.7612,
    longitude: -122.4631,
    incidentType: 'Minor Storm Debris & Culvert Blockage',
    summary:
      'Storm-driven leaves and small branches obstructing a trailhead parking culvert have been cleared by local volunteers, and standing water has drained.',
    potentialHazards: [
      'Minor residual slipperiness on wet trailhead gravel and asphalt',
    ],
    availableEvidence: [
      'Volunteer field confirmation that culvert grate is clear and water is draining normally',
    ],
    missingInformation: [
      'No critical gaps remaining; routine parks maintenance sweep scheduled',
    ],
    uncertainties: [
      'Additional heavy rain later tonight could re-accumulate debris upstream',
    ],
    recommendedActions: [
      'Log clearance with Parks & Recreation maintenance for routine follow-up after storm passes',
    ],
    officialResources: [
      'Municipal Parks & Recreation Maintenance Desk (311)',
    ],
    coordinatorNotes: 'Closed after volunteer verification.',
    hasImageAttachment: false,
    isDemo: true,
    createdAt: '2026-12-07T11:30:00.000Z',
    updatedAt: '2026-12-07T13:15:00.000Z',
  },
];

export interface SampleReportPreset {
  id: string;
  label: string;
  category: IncidentRecord['category'];
  locationText: string;
  latitudeText: string;
  longitudeText: string;
  description: string;
}

export const SAMPLE_REPORT_PRESETS: SampleReportPreset[] = [
  {
    id: 'preset-gas',
    label: 'Suspected Gas Line Odor',
    category: 'Fire & Hazmat',
    locationText: '740 Valencia St, outside bakery rear alley',
    latitudeText: '37.7609',
    longitudeText: '-122.4216',
    description:
      'Strong rotten-egg sulfur smell near the rear alley gas meter behind 740 Valencia St. Two staff members noticed a hissing sound after a delivery truck bumped the yellow bollard 5 minutes ago. Unsure if anyone called the gas company yet.',
  },
  {
    id: 'preset-bridge',
    label: 'Roadway Sinkhole Warning',
    category: 'Infrastructure',
    locationText: '19th Ave & Lincoln Way northbound curb lane',
    latitudeText: '37.7654',
    longitudeText: '-122.4773',
    description:
      'Asphalt depression roughly 4 feet wide opened next to a sewer manhole on 19th Ave northbound just south of Lincoln Way. Water is seeping beneath the slab edge and cars are swerving at the last second.',
  },
  {
    id: 'preset-medical',
    label: 'Heat Exhaustion at Community Event',
    category: 'Medical',
    locationText: 'Civic Center Plaza east lawn tent',
    latitudeText: '',
    longitudeText: '',
    description:
      'Event volunteer reports an elderly attendee feeling faint, flushed, and confused inside the east lawn shade tent during 94F heat. Shade and water available, unsure about underlying medical history.',
  },
];
