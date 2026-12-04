import { useState } from 'react';

interface ProductVisualProps {
  imageUrl: string;
  name: string;
  sku: string;
  category: string;
  className?: string;
}

export function ProductVisual({ imageUrl, name, sku, category, className = '' }: ProductVisualProps) {
  const [imgError, setImgError] = useState(false);

  const isSchematic = imageUrl.startsWith('schematic:') || imgError || !imageUrl;

  if (!isSchematic) {
    return (
      <img
        src={imageUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  const variant = imageUrl.replace('schematic:', '');

  return (
    <div
      className={`w-full h-full bg-[#F1F5F9] flex flex-col justify-between p-5 border-b border-slate-200 select-none ${className}`}
      role="img"
      aria-label={`${name} architectural schematic`}
    >
      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
        <span>{sku}</span>
        <span>{category}</span>
      </div>

      <div className="flex-1 flex items-center justify-center my-2">
        {variant === 'isolation-pad' ? (
          <svg viewBox="0 0 220 120" className="w-4/5 h-28 text-slate-800" fill="none" stroke="currentColor" strokeWidth="1.25">
            <rect x="24" y="26" width="76" height="68" rx="2" className="fill-white" />
            <rect x="32" y="34" width="60" height="52" strokeDasharray="3 3" className="text-slate-400" />
            <rect x="120" y="26" width="76" height="68" rx="2" className="fill-white" />
            <rect x="128" y="34" width="60" height="52" strokeDasharray="3 3" className="text-slate-400" />
            <line x1="24" y1="106" x2="100" y2="106" className="text-[#1D4ED8]" />
            <line x1="120" y1="106" x2="196" y2="106" className="text-[#1D4ED8]" />
          </svg>
        ) : (
          <svg viewBox="0 0 240 120" className="w-4/5 h-28 text-slate-800" fill="none" stroke="currentColor" strokeWidth="1.25">
            <rect x="20" y="28" width="200" height="64" rx="4" className="fill-white" />
            <rect x="30" y="38" width="115" height="20" rx="2" className="text-slate-500" />
            <rect x="30" y="64" width="115" height="18" rx="2" className="text-slate-400" />
            <rect x="155" y="38" width="55" height="44" rx="2" className="text-[#1D4ED8]" />
            <line x1="20" y1="104" x2="220" y2="104" strokeDasharray="2 3" className="text-slate-400" />
          </svg>
        )}
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
        <span>Elevation Scale 1:5</span>
        <span>Technical Edition</span>
      </div>
    </div>
  );
}
