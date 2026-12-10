import { useState } from 'react';
import { Gift } from 'lucide-react';

interface LuxuryImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function LuxuryImage({ src, alt, className = '' }: LuxuryImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F8DDE5] via-[#FFF9F5] to-[#F3E5D8] text-[#6E3A4D] p-6 text-center ${className}`}
      >
        <Gift className="w-8 h-8 mb-2 text-[#D6B16D]" strokeWidth={1.5} />
        <span className="font-serif text-base font-semibold tracking-wide text-[#49363E] line-clamp-2">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
