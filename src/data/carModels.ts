export type CarModelId = 'porsche-911' | 'mustang-65';

export type SectionId =
  | 'home'
  | 'dynamics'
  | 'exterior'
  | 'details'
  | 'specs'
  | 'gallery';

export type BodyVariantId = 'coupe' | 'cabriolet' | 'targa';

export interface NavItem {
  id: SectionId;
  label: string;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home' },
  { id: 'dynamics', label: 'Dynamics' },
  { id: 'exterior', label: 'Exterior' },
  { id: 'details', label: 'Details' },
  { id: 'specs', label: 'Specifications' },
  { id: 'gallery', label: 'Gallery' },
];

export interface BodyVariant {
  id: BodyVariantId;
  label: string;
  headline: string;
  description: string;
}

export interface PaintFinish {
  id: string;
  name: string;
  hex: string;
  metalness: number;
  roughness: number;
}

export interface DynamicsPillar {
  id: string;
  title: string;
  detail: string;
}

export interface DetailHotspot {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  cameraPose: {
    pos: [number, number, number];
    target: [number, number, number];
    carRotY: number;
  };
}

export interface SpecGroup {
  category: string;
  items: { label: string; value: string }[];
}

export interface CarModelConfig {
  id: CarModelId;
  shortName: string;
  brandWordmark: string;
  backdropWord: string;
  heroTitle: string;
  heroSubtitle: string;
  defaultVariant: BodyVariantId;
  defaultPaintId: string;
  ribbonColor: string;
  dynamicsTitle: string;
  dynamicsMetrics: {
    power: string;
    powerLabel: string;
    accel: string;
    accelLabel: string;
    topSpeed: string;
    topSpeedLabel: string;
    consumption: string;
    consumptionUnit: string;
    emissions: string;
    emissionsUnit: string;
  };
  dynamicsPillars: DynamicsPillar[];
  exteriorLeft: {
    title1: string;
    subtitle1: string;
    title2: string;
    body2: string;
  };
  bodyVariants: BodyVariant[];
  paintFinishes: PaintFinish[];
  detailHotspots: DetailHotspot[];
  techSpecs: SpecGroup[];
}

export const CAR_MODELS: Record<CarModelId, CarModelConfig> = {
  'porsche-911': {
    id: 'porsche-911',
    shortName: 'Porsche 911',
    brandWordmark: 'PORSCHE',
    backdropWord: 'PORSCHE',
    heroTitle: '911 CARRERA 4S',
    heroSubtitle: 'from $122,400 MSRP',
    defaultVariant: 'coupe',
    defaultPaintId: 'gt-silver',
    ribbonColor: '#EFE2AE',
    dynamicsTitle: '911 Carrera 4S',
    dynamicsMetrics: {
      power: '331 kW / 450 hp',
      powerLabel: 'Power (kW) / Power (hp)',
      accel: '3.6 s',
      accelLabel: 'Acceleration 0–100 km/h',
      topSpeed: '306 km/h',
      topSpeedLabel: 'Top track speed',
      consumption: '9.4 – 10.7',
      consumptionUnit: 'l/100 km',
      emissions: '214 – 245',
      emissionsUnit: 'g/km',
    },
    dynamicsPillars: [
      {
        id: 'engine',
        title: 'Powerful twin-turbo six-cylinder boxer engine in the rear',
        detail:
          'The 3.0-liter twin-turbo flat-six engine delivers 331 kW (450 hp) at 6,500 rpm and 530 Nm of torque for effortless linear thrust.',
      },
      {
        id: 'pdk',
        title: 'Precision-engineered Porsche Doppelkupplung (PDK) transmission',
        detail:
          'The 8-speed dual-clutch transmission executes millisecond gear changes with zero interruption of power to the Porsche Traction Management all-wheel drive.',
      },
      {
        id: 'systems',
        title: 'Active chassis systems for heightened driving dynamics',
        detail:
          'PASM adaptive suspension, Porsche Torque Vectoring Plus (PTV Plus), and optional rear-axle steering deliver razor-sharp precision in every corner.',
      },
    ],
    exteriorLeft: {
      title1: 'Blending heritage and modernity',
      subtitle1: 'Iconic sloping Flyline roofline and continuous light strip',
      title2: 'Timeless design language',
      body2:
        'The 911 Carrera silhouette is unmistakably defined by its iconic sloping Flyline, shaping Porsche DNA since 1963 alongside benchmark sports car performance.',
    },
    bodyVariants: [
      {
        id: 'coupe',
        label: 'Coupe',
        headline: 'Model 4S',
        description:
          'The Coupe embodies the purest Porsche genes. A long, low front hood, upright windshield, and gently sloping roofline define the timeless profile of every 911.',
      },
      {
        id: 'cabriolet',
        label: 'Cabriolet',
        headline: 'Model 4S Cabriolet',
        description:
          'Open-top driving pairs the iconic 911 silhouette with pure freedom. The automated fabric soft top with magnesium bows retracts smoothly in just 12 seconds.',
      },
      {
        id: 'targa',
        label: 'Targa',
        headline: 'Model 4S Targa',
        description:
          'The signature brushed-aluminum Targa roll hoop and wraparound rear glass dome create an unmistakable profile honoring the classic 1965 Targa.',
      },
    ],
    paintFinishes: [
      { id: 'gt-silver', name: 'GT Silver Metallic', hex: '#C4C8CE', metalness: 0.78, roughness: 0.22 },
      { id: 'carrara-white', name: 'Carrara White', hex: '#ECEEEF', metalness: 0.25, roughness: 0.18 },
      { id: 'guards-red', name: 'Guards Red', hex: '#B81D24', metalness: 0.35, roughness: 0.16 },
      { id: 'gentian-blue', name: 'Gentian Blue', hex: '#1C355E', metalness: 0.72, roughness: 0.2 },
      { id: 'chalk', name: 'Chalk (Crayon)', hex: '#C8C5BD', metalness: 0.18, roughness: 0.2 },
      { id: 'jet-black', name: 'Jet Black Metallic', hex: '#181A1D', metalness: 0.65, roughness: 0.16 },
    ],
    detailHotspots: [
      {
        id: 'lightbar',
        title: 'Rear Light Strip & 4S Haunches',
        subtitle: 'Signature three-dimensional tail light',
        description:
          'A continuous LED light strip spanning the full width accentuates the 44 mm wider rear fenders of the all-wheel-drive Carrera 4S.',
        cameraPose: { pos: [0.35, 1.45, 3.65], target: [0.0, 0.72, 0.0], carRotY: Math.PI * 0.92 },
      },
      {
        id: 'brakes',
        title: 'PCCB Brakes & 20/21" Wheels',
        subtitle: 'Yellow calipers · Cross-drilled rotors',
        description:
          'Staggered forged Carrera S alloy wheels (20" front, 21" rear) frame six-piston monobloc calipers and cross-drilled composite rotors.',
        cameraPose: { pos: [-1.85, 0.58, 2.55], target: [-0.9, 0.38, 0.0], carRotY: -Math.PI * 0.55 },
      },
      {
        id: 'headlights',
        title: 'LED Matrix Headlights PDLS+',
        subtitle: 'Four-point daytime running lights',
        description:
          'Slanted round headlamps set into raised front fenders feature Porsche four-point LED daytime running lights and adaptive main beams.',
        cameraPose: { pos: [1.55, 0.92, 3.05], target: [0.2, 0.56, 0.6], carRotY: -Math.PI * 0.2 },
      },
      {
        id: 'flyline',
        title: 'Flyline Roof Silhouette',
        subtitle: 'Aerodynamic form since 1963',
        description:
          'A single sweeping arc from the steeply raked windshield to the active rear spoiler minimizes lift at high speeds and defines 911 heritage.',
        cameraPose: { pos: [0.0, 1.35, 4.75], target: [0.0, 0.68, 0.0], carRotY: -Math.PI * 0.5 },
      },
    ],
    techSpecs: [
      {
        category: 'Engine & Drivetrain',
        items: [
          { label: 'Engine layout', value: 'Twin-turbo 6-cylinder boxer' },
          { label: 'Displacement', value: '2,981 cc' },
          { label: 'Max power', value: '331 kW / 450 hp @ 6,500 rpm' },
          { label: 'Max torque', value: '530 Nm @ 2,300–5,000 rpm' },
          { label: 'Transmission', value: '8-speed PDK, all-wheel drive PTM' },
        ],
      },
      {
        category: 'Performance',
        items: [
          { label: '0–100 km/h', value: '3.6 s (3.4 s with Sport Chrono)' },
          { label: '0–160 km/h', value: '8.1 s' },
          { label: 'Top track speed', value: '306 km/h' },
          { label: 'Fuel consumption (combined)', value: '9.4 – 10.7 l/100 km' },
          { label: 'CO2 emissions', value: '214 – 245 g/km' },
        ],
      },
      {
        category: 'Dimensions & Weight',
        items: [
          { label: 'Length / Width / Height', value: '4,519 / 1,852 / 1,300 mm' },
          { label: 'Wheelbase', value: '2,450 mm' },
          { label: 'Curb weight (DIN)', value: '1,565 kg' },
          { label: 'Tires (front / rear)', value: '245/35 ZR20 · 305/30 ZR21' },
        ],
      },
    ],
  },

  'mustang-65': {
    id: 'mustang-65',
    shortName: "Mustang '65",
    brandWordmark: 'MUSTANG',
    backdropWord: 'MUSTANG',
    heroTitle: "65' FORD MUSTANG",
    heroSubtitle: 'Convertible · Classic 1965 Legend',
    defaultVariant: 'cabriolet',
    defaultPaintId: 'caspian-blue',
    ribbonColor: '#D6DFEB',
    dynamicsTitle: "65' Mustang Convertible",
    dynamicsMetrics: {
      power: '202 kW / 271 hp',
      powerLabel: '289 Hi-Po V8 (4.7L)',
      accel: '6.8 s',
      accelLabel: 'Acceleration 0–100 km/h',
      topSpeed: '205 km/h',
      topSpeedLabel: 'Top speed',
      consumption: '14.2 – 16.5',
      consumptionUnit: 'l/100 km',
      emissions: '4,728 cc',
      emissionsUnit: 'V8 Windsor',
    },
    dynamicsPillars: [
      {
        id: 'v8',
        title: 'Legendary 289 Windsor small-block V8 engine (4.7 liters)',
        detail:
          'Cast-iron V8 with a four-barrel carburetor produces 271 hp and the unmistakable deep rumble of a golden-era American pony car.',
      },
      {
        id: 'gearbox',
        title: '4-speed Toploader manual or Cruise-O-Matic transmission',
        detail:
          'Crisp mechanical shifts and classic rear-wheel drive channel full V8 torque through a limited-slip rear differential.',
      },
      {
        id: 'chassis',
        title: 'GT handling package and independent coil-spring front suspension',
        detail:
          'Heavy-duty sway bars, front disc brakes, and a balanced open-top chassis deliver engaging poise along coastal canyon roads.',
      },
    ],
    exteriorLeft: {
      title1: 'Golden-era 1960s American styling',
      subtitle1: 'Long sculpted hood, chrome grille, and open cockpit',
      title2: 'The original pony car icon',
      body2:
        'The 1965 Ford Mustang set the blueprint for an entire class: long hood proportions, signature side cove creases, triple vertical tail lamps, and bright chrome trim.',
    },
    bodyVariants: [
      {
        id: 'cabriolet',
        label: 'Convertible',
        headline: 'Convertible 1965',
        description:
          'Classic open-top convertible finished with Saddle Tan leather seating, chrome-framed windshield, and a three-spoke wood-rimmed steering wheel.',
      },
      {
        id: 'coupe',
        label: 'Hardtop',
        headline: 'Hardtop Coupe 1965',
        description:
          'Crisp two-door notchback hardtop with signature formal C-pillars and clean proportions true to the original 1964½–1965 Mustang.',
      },
      {
        id: 'targa',
        label: 'Fastback',
        headline: 'Fastback 2+2 1965',
        description:
          'Sweeping 2+2 fastback roofline flowing smoothly into the rear deck, famously inspiring the track-bred Shelby GT350.',
      },
    ],
    paintFinishes: [
      { id: 'caspian-blue', name: 'Caspian Blue Metallic', hex: '#142F59', metalness: 0.72, roughness: 0.22 },
      { id: 'poppy-red', name: 'Poppy Red', hex: '#C93022', metalness: 0.28, roughness: 0.18 },
      { id: 'wimbledon-white', name: 'Wimbledon White', hex: '#EFECE2', metalness: 0.18, roughness: 0.2 },
      { id: 'silver-frost', name: 'Silver Frost Metallic', hex: '#B8C0C8', metalness: 0.78, roughness: 0.2 },
      { id: 'honey-gold', name: 'Honey Gold Metallic', hex: '#C6A355', metalness: 0.7, roughness: 0.24 },
      { id: 'raven-black', name: 'Raven Black', hex: '#16181C', metalness: 0.55, roughness: 0.18 },
    ],
    detailHotspots: [
      {
        id: 'grille',
        title: 'Chrome Grille & Round Headlamps',
        subtitle: 'Running Pony emblem · GT fog lamps',
        description:
          'Signature honeycomb grille centered by the chrome-corralled galloping mustang emblem and classic fluted round glass headlamps.',
        cameraPose: { pos: [1.55, 0.9, 3.15], target: [0.15, 0.58, 0.7], carRotY: -Math.PI * 0.18 },
      },
      {
        id: 'cockpit',
        title: 'Saddle Tan Open Cockpit',
        subtitle: 'Leather, chrome & classic gauges',
        description:
          'Two-tone cabin featuring Saddle Tan upholstery, bright chrome dash trim, and a classic three-spoke steering wheel.',
        cameraPose: { pos: [0.65, 1.85, 2.35], target: [0.0, 0.78, 0.05], carRotY: -Math.PI * 0.38 },
      },
      {
        id: 'taillights',
        title: 'Triple Tail Lamps & CA Plate',
        subtitle: 'Signature 1965 rear fascia',
        description:
          'Three vertical ruby lenses per side framed in chrome bezels, dual exhaust outlets, and a vintage California license plate.',
        cameraPose: { pos: [0.35, 1.38, 3.65], target: [0.0, 0.66, 0.0], carRotY: Math.PI * 0.92 },
      },
      {
        id: 'wheels',
        title: '14" Styled Steel Wheels',
        subtitle: 'Chrome rims & whitewall tires',
        description:
          'Period-correct chrome styled steel wheels with center spinner caps wrapped in classic whitewall radial tires.',
        cameraPose: { pos: [-1.85, 0.58, 2.6], target: [-0.85, 0.36, 0.0], carRotY: -Math.PI * 0.55 },
      },
    ],
    techSpecs: [
      {
        category: 'Engine & Drivetrain',
        items: [
          { label: 'Engine type', value: 'V8 289 cu in Windsor (4-barrel)' },
          { label: 'Displacement', value: '4,728 cc' },
          { label: 'Max power', value: '202 kW / 271 hp @ 6,000 rpm' },
          { label: 'Max torque', value: '423 Nm @ 3,400 rpm' },
          { label: 'Transmission', value: '4-speed Toploader manual, RWD' },
        ],
      },
      {
        category: 'Performance',
        items: [
          { label: '0–100 km/h', value: '6.8 s' },
          { label: 'Quarter mile (402 m)', value: '14.9 s' },
          { label: 'Top speed', value: '205 km/h' },
          { label: 'Fuel consumption (combined)', value: '14.2 – 16.5 l/100 km' },
          { label: 'Fuel tank capacity', value: '61 L' },
        ],
      },
      {
        category: 'Dimensions & Weight',
        items: [
          { label: 'Length / Width / Height', value: '4,613 / 1,732 / 1,300 mm' },
          { label: 'Wheelbase', value: '2,743 mm' },
          { label: 'Curb weight', value: '1,315 kg' },
          { label: 'Tires', value: '6.95-14 / 205/70 R14 Whitewall' },
        ],
      },
    ],
  },
};
