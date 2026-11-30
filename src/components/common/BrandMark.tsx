import { BRAND } from '../../config/brand';

interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = '' }: BrandMarkProps) {
  return (
    <span
      className={`font-[family-name:var(--font-display)] text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 ${className}`}
    >
      {BRAND.name}
    </span>
  );
}
