import React, { useMemo, useState } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import {
  CAR_MODELS,
  CarModelId,
  NAV_ITEMS,
  SectionId,
} from '../data/carModels';

interface SearchModalProps {
  open: boolean;
  modelId: CarModelId;
  onSelectModel: (id: CarModelId) => void;
  onClose: () => void;
  onNavigate: (section: SectionId) => void;
  onSelectHotspot: (id: string) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  modelId,
  onSelectModel,
  onClose,
  onNavigate,
  onSelectHotspot,
}) => {
  const [query, setQuery] = useState('');
  const model = CAR_MODELS[modelId];

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const entries: {
      title: string;
      subtitle: string;
      action: () => void;
    }[] = [
      {
        title: 'Porsche 911 Carrera 4S',
        subtitle: 'Switch model',
        action: () => {
          onSelectModel('porsche-911');
          onClose();
        },
      },
      {
        title: "65' Ford Mustang Convertible",
        subtitle: 'Switch model',
        action: () => {
          onSelectModel('mustang-65');
          onClose();
        },
      },
      ...NAV_ITEMS.map((n) => ({
        title: n.label,
        subtitle: 'Presentation section',
        action: () => {
          onNavigate(n.id);
          onClose();
        },
      })),
      ...model.bodyVariants.map((v) => ({
        title: v.label,
        subtitle: v.headline,
        action: () => {
          onNavigate('exterior');
          onClose();
        },
      })),
      ...model.detailHotspots.map((h) => ({
        title: h.title,
        subtitle: h.subtitle,
        action: () => {
          onSelectHotspot(h.id);
          onNavigate('details');
          onClose();
        },
      })),
      ...model.techSpecs.flatMap((g) =>
        g.items.map((item) => ({
          title: `${item.label}: ${item.value}`,
          subtitle: g.category,
          action: () => {
            onNavigate('specs');
            onClose();
          },
        }))
      ),
    ];

    if (!q) return entries.slice(0, 8);
    return entries
      .filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.subtitle.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [query, model, onSelectModel, onClose, onNavigate, onSelectHotspot]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-start justify-center pt-24 px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Search models and specifications"
    >
      <div
        className="w-full max-w-xl bg-white shadow-2xl border border-black/10 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-black/10 pb-3">
          <div className="flex items-center gap-3 flex-1">
            <Search className="w-4 h-4 text-[#7A7A7A] shrink-0" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search: Mustang, 911, V8, PDK, Targa..."
              className="w-full text-sm text-[#141414] placeholder:text-[#999999] outline-none bg-transparent"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="w-8 h-8 flex items-center justify-center text-[#7A7A7A] hover:text-[#141414] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 divide-y divide-black/5 max-h-80 overflow-y-auto">
          {results.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#7A7A7A]">
              No results found for "{query}"
            </p>
          ) : (
            results.map((item, i) => (
              <button
                key={`${item.title}-${i}`}
                type="button"
                onClick={item.action}
                className="w-full text-left py-3 px-2 hover:bg-[#F5F4EF] transition-colors flex items-center justify-between gap-4 cursor-pointer"
              >
                <span className="text-sm font-medium text-[#141414]">
                  {item.title}
                </span>
                <span className="text-xs text-[#8C8C8C] shrink-0">
                  {item.subtitle}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface ShowroomModalProps {
  open: boolean;
  onClose: () => void;
}

const CENTERS = [
  {
    city: 'Los Angeles',
    name: 'Classic & Sport Showroom Studio',
    address: '8420 Sunset Blvd, West Hollywood',
    hours: 'Daily 09:00 AM – 09:00 PM',
  },
  {
    city: 'Stuttgart',
    name: 'Porsche Experience Zentrum',
    address: 'Porscheplatz 9, Zuffenhausen',
    hours: 'Mon–Sat 08:30 AM – 06:30 PM',
  },
  {
    city: 'Dearborn',
    name: 'Heritage Mustang Pavilion',
    address: '1200 Michigan Ave, Suite 4',
    hours: 'Daily 09:00 AM – 08:00 PM',
  },
];

export const ShowroomModal: React.FC<ShowroomModalProps> = ({
  open,
  onClose,
}) => {
  const [selectedCity, setSelectedCity] = useState(CENTERS[0].city);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Showrooms"
    >
      <div
        className="w-full max-w-lg bg-white shadow-2xl border border-black/10 p-6 md:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-[#8C8C8C]">Official Centers</p>
            <h2 className="font-display text-xl font-bold text-[#141414] mt-1">
              Porsche &amp; Mustang Showrooms
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close showrooms modal"
            className="w-8 h-8 flex items-center justify-center text-[#7A7A7A] hover:text-[#141414] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {CENTERS.map((center) => {
            const active = selectedCity === center.city;
            return (
              <button
                key={center.city}
                type="button"
                onClick={() => setSelectedCity(center.city)}
                className={`w-full text-left p-4 border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#D7BA5B] bg-[#FAF7EE]'
                    : 'border-black/10 hover:border-black/25 bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-[#141414] flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#B89033]" />
                    {center.name}
                  </span>
                  <span className="text-xs text-[#7A7A7A]">{center.city}</span>
                </div>
                <p className="text-xs text-[#555555] mt-1.5">
                  {center.address} · {center.hours}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
