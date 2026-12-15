import React from 'react';
import { CarModelId } from '../data/carModels';
import { PorscheCrest } from './PorscheCrest';

interface BrandEmblemProps {
  modelId: CarModelId;
  className?: string;
}

export const MustangTriBarEmblem: React.FC<{ className?: string }> = ({
  className = 'w-10 h-8',
}) => (
  <svg
    viewBox="0 0 120 84"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="Ford Mustang 1965 Emblem"
  >
    {/* Classic Tri-Bar Stripes */}
    <rect x="44" y="10" width="10" height="64" rx="1" fill="#B91C1C" />
    <rect x="55" y="10" width="10" height="64" rx="1" fill="#F3F4F6" stroke="#D1D5DB" strokeWidth="1" />
    <rect x="66" y="10" width="10" height="64" rx="1" fill="#1D4ED8" />
    <rect x="42" y="8" width="36" height="68" rx="2" stroke="#4B5563" strokeWidth="2" />

    {/* Galloping Chrome Pony Silhouette */}
    <path
      d="M22 44 C30 37 42 35 55 36 C63 36 72 34 79 30 C84 27 89 24 94 25 C97 26 98 29 96 31 C93 33 89 34 86 37 C89 41 96 46 102 49 L99 53 C91 49 84 45 78 44 C73 45 64 46 56 47 C47 50 38 56 31 61 L27 57 C33 52 38 48 42 45 C35 45 27 47 20 51 L17 48 Z"
      fill="#1F2937"
      stroke="#E5E7EB"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

export const BrandEmblem: React.FC<BrandEmblemProps> = ({
  modelId,
  className,
}) => {
  if (modelId === 'mustang-65') {
    return <MustangTriBarEmblem className={className || 'w-11 h-9'} />;
  }
  return <PorscheCrest className={className || 'w-8 h-10'} />;
};
