import { BROADCAST_FORMATS, type BroadcastFormatItem } from '../../services/mock/landingData';

function FormatPreviewVisual({ id }: { id: BroadcastFormatItem['id'] }) {
  if (id === 'live') {
    return (
      <svg viewBox="0 0 320 150" aria-hidden="true" className="h-full w-full bg-[#090D13]">
        <rect x="12" y="12" width="296" height="126" rx="4" fill="#0E141D" stroke="#1E293B" />
        {/* Stylized broadcast field perspective */}
        <polygon points="48,118 272,118 242,46 78,46" fill="none" stroke="#334155" strokeWidth="1.2" />
        <line x1="160" y1="46" x2="160" y2="118" stroke="#334155" strokeWidth="1" />
        {/* Lower-third graphic overlay */}
        <rect x="24" y="96" width="178" height="26" rx="3" fill="#0B1118" stroke="#22D3EE" strokeOpacity="0.6" />
        <rect x="32" y="104" width="44" height="10" rx="2" fill="#22D3EE" fillOpacity="0.25" />
        <line x1="86" y1="106" x2="188" y2="106" stroke="#CBD5E1" strokeWidth="2" />
        <line x1="86" y1="114" x2="152" y2="114" stroke="#64748B" strokeWidth="1.5" />
        {/* Top corner scoreboard */}
        <rect x="24" y="22" width="96" height="18" rx="2" fill="#0B1118" stroke="#334155" />
        <rect x="30" y="27" width="18" height="8" rx="1" fill="#22D3EE" />
        <rect x="54" y="27" width="18" height="8" rx="1" fill="#A3E635" />
      </svg>
    );
  }

  if (id === 'virtual') {
    return (
      <svg viewBox="0 0 320 150" aria-hidden="true" className="h-full w-full bg-[#090D13]">
        <rect x="24" y="16" width="272" height="118" rx="4" fill="#0B131B" stroke="#1E293B" />
        <line x1="160" y1="16" x2="160" y2="134" stroke="#1E293B" strokeWidth="1.2" />
        <circle cx="160" cy="75" r="24" fill="none" stroke="#1E293B" strokeWidth="1.2" />
        <path d="M 74 92 L 138 64 L 214 52 L 246 74" fill="none" stroke="#22D3EE" strokeWidth="1.8" />
        <circle cx="74" cy="92" r="4" fill="#94A3B8" />
        <circle cx="138" cy="64" r="4" fill="#22D3EE" />
        <circle cx="214" cy="52" r="4" fill="#22D3EE" />
        <circle cx="246" cy="74" r="5" fill="#A3E635" />
        <circle cx="246" cy="74" r="14" fill="#A3E635" fillOpacity="0.16" />
      </svg>
    );
  }

  if (id === 'studio') {
    return (
      <svg viewBox="0 0 320 150" aria-hidden="true" className="h-full w-full bg-[#090D13]">
        {/* Three synchronized AI studio modules */}
        <rect x="20" y="24" width="84" height="102" rx="4" fill="#0E141D" stroke="#22D3EE" strokeOpacity="0.45" />
        <rect x="118" y="24" width="84" height="102" rx="4" fill="#0E141D" stroke="#A3E635" strokeOpacity="0.45" />
        <rect x="216" y="24" width="84" height="102" rx="4" fill="#0E141D" stroke="#334155" />
        {/* Voice waveform bars */}
        <path d="M 34 86 L 34 70 M 44 92 L 44 62 M 54 84 L 54 72 M 64 96 L 64 58 M 74 88 L 74 68 M 84 82 L 84 74" stroke="#22D3EE" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M 132 82 L 132 74 M 142 90 L 142 66 M 152 94 L 152 60 M 162 84 L 162 72 M 172 88 L 172 68 M 182 82 L 182 74" stroke="#A3E635" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="230" y1="62" x2="286" y2="62" stroke="#64748B" strokeWidth="2" />
        <line x1="230" y1="74" x2="274" y2="74" stroke="#475569" strokeWidth="2" />
        <line x1="230" y1="86" x2="280" y2="86" stroke="#475569" strokeWidth="2" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 320 150" aria-hidden="true" className="h-full w-full bg-[#090D13]">
      <rect x="18" y="18" width="284" height="114" rx="4" fill="#0E141D" stroke="#1E293B" />
      <path d="M 36 106 L 82 90 L 128 96 L 174 68 L 220 74 L 284 42" fill="none" stroke="#22D3EE" strokeWidth="2" />
      <path d="M 36 112 L 82 104 L 128 84 L 174 88 L 220 62 L 284 56" fill="none" stroke="#A3E635" strokeWidth="1.6" strokeDasharray="3 3" />
      <rect x="36" y="34" width="58" height="14" rx="2" fill="#131B26" stroke="#334155" />
      <rect x="102" y="34" width="58" height="14" rx="2" fill="#131B26" stroke="#334155" />
    </svg>
  );
}

export function BroadcastFormatsSection() {
  return (
    <section className="border-b border-slate-800/80 bg-[#0B0E13] py-20 lg:py-24">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-cyan-400">
            Formatos de transmissão
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Uma plataforma. Diferentes experiências.
          </h2>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {BROADCAST_FORMATS.map((item) => (
            <article
              key={item.id}
              className="overflow-hidden rounded-lg border border-slate-800/90 bg-[#10151C]"
            >
              <div className="aspect-[16/8] w-full border-b border-slate-800/80">
                <FormatPreviewVisual id={item.id} />
              </div>
              <div className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-[family-name:var(--font-mono)] font-semibold text-cyan-400">
                    {item.code}
                  </span>
                  <span className="text-slate-400">{item.capability}</span>
                </div>
                <h3 className="mt-3 text-lg font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {item.description}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
