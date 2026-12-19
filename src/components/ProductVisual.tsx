import { useState } from 'react';
import { Coffee, Cookie, Package, Utensils, CupSoda } from 'lucide-react';
import { TONE_CLASSES } from '../lib/format';
import type { AccentTone, ProductCategory } from '../types/pos';

interface ProductVisualProps {
  name: string;
  imageUrl: string;
  category: ProductCategory;
  accentTone: AccentTone;
  size?: 'card' | 'thumb';
}

function CategoryGlyph({ category, className }: { category: ProductCategory; className?: string }) {
  switch (category) {
    case 'Coffee':
      return <Coffee className={className} />;
    case 'Tea & Cold':
      return <CupSoda className={className} />;
    case 'Bakery':
      return <Cookie className={className} />;
    case 'Kitchen':
      return <Utensils className={className} />;
    case 'Retail':
    default:
      return <Package className={className} />;
  }
}

export function ProductVisual({
  name,
  imageUrl,
  category,
  accentTone,
  size = 'card',
}: ProductVisualProps) {
  const [imgError, setImgError] = useState(false);
  const tone = TONE_CLASSES[accentTone] || TONE_CLASSES.stone;
  const showImage = Boolean(imageUrl) && !imgError;

  const containerSize = size === 'thumb' ? 'w-11 h-11 rounded-lg shrink-0' : 'w-full aspect-[4/3] rounded-t-[10px]';

  if (showImage) {
    return (
      <div className={`${containerSize} overflow-hidden bg-[#eceff1]`}>
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${containerSize} ${tone.bg} ${tone.fg} flex flex-col items-center justify-center select-none`}
    >
      <CategoryGlyph category={category} className={size === 'thumb' ? 'w-5 h-5 opacity-80' : 'w-8 h-8 opacity-75 mb-1.5'} />
      {size === 'card' && (
        <span className="text-[11px] font-medium tracking-wide opacity-75 px-3 truncate max-w-full">
          {category}
        </span>
      )}
    </div>
  );
}
