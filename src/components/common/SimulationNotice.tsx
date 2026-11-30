import { Info } from 'lucide-react';

interface SimulationNoticeProps {
  text: string;
  className?: string;
}

export function SimulationNotice({ text, className = '' }: SimulationNoticeProps) {
  return (
    <div
      className={`flex items-center gap-2.5 border border-cyan-500/25 bg-[#101720] px-3.5 py-2 text-xs text-slate-300 rounded-md ${className}`}
    >
      <Info className="h-3.5 w-3.5 shrink-0 text-cyan-400" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}
