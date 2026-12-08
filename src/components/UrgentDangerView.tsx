import React from 'react';
import { useSagip } from '../context/SagipContext';

export function UrgentDangerView() {
  const { language, setPage, supportContacts, settings } = useSagip();

  const deskContact = supportContacts.find((c) => c.receivesSagipReports);
  const policeContact = supportContacts.find((c) =>
    c.officeNameEn.toLowerCase().includes('pnp')
  );
  const socialContact = supportContacts.find((c) =>
    c.officeNameEn.toLowerCase().includes('social')
  );

  return (
    <article className="paper-sheet overflow-hidden max-w-xl w-full mx-auto">
      {/* Solid Crimson Urgent Header Bar */}
      <div className="bg-[#C4251C] text-white px-5 py-3.5 flex items-center justify-between gap-4 font-mono text-xs">
        <button
          type="button"
          onClick={() => setPage('home')}
          className="underline underline-offset-4 hover:opacity-85 cursor-pointer"
        >
          ← back
        </button>
        <span className="font-bold uppercase tracking-[0.14em]">FORM S-0 · URGENT</span>
      </div>

      <div className="p-6 sm:p-10 space-y-6">
        <h1 className="font-typewriter text-3xl sm:text-4xl text-[#181614] leading-tight">
          {language === 'en'
            ? 'If you are in danger, call now.'
            : 'Kung nasa panganib ka, tumawag ngayon.'}
        </h1>

        {/* Big Red-Bordered 911 Emergency Box */}
        <a
          href="tel:911"
          className="block border-[2.5px] border-[#C4251C] p-5 sm:p-6 hover:bg-[#F9E4E1]/40 transition-colors"
        >
          <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#C4251C]">
            EMERGENCY
          </p>
          <div className="flex items-center justify-between gap-4 mt-1">
            <span className="font-mono text-5xl sm:text-6xl font-bold text-[#C4251C] tabular-nums tracking-tight">
              911
            </span>
            <span className="font-mono text-sm font-bold uppercase tracking-wider text-[#C4251C]">
              CALL →
            </span>
          </div>
        </a>

        {/* Crisp Ruled Barangay & Agency Numbers */}
        <div className="border-t border-[#181614] divide-y divide-[#181614] text-sm font-mono">
          <div className="py-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[#181614]">Barangay VAWC Desk</span>
            <a
              href={`tel:${(deskContact?.phone || settings.deskContact).replace(/[^\d+]/g, '')}`}
              className="font-bold text-[#181614] hover:underline tabular-nums"
            >
              {deskContact?.phone || settings.deskContact}
            </a>
          </div>

          <div className="py-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[#181614]">PNP Women &amp; Children</span>
            <a
              href={`tel:${(policeContact?.phone || '117').replace(/[^\d+]/g, '')}`}
              className="font-bold text-[#181614] hover:underline tabular-nums"
            >
              {policeContact?.phone || '(02) 8723-0401'}
            </a>
          </div>

          <div className="py-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[#181614]">Social Welfare (C/MSWDO)</span>
            <a
              href={`tel:${(socialContact?.phone || '(02) 8931-8101').replace(/[^\d+]/g, '')}`}
              className="font-bold text-[#181614] hover:underline tabular-nums"
            >
              {socialContact?.phone || '(02) 8931-8101'}
            </a>
          </div>
        </div>

        {/* Plain-Language Safety Guidance */}
        <div className="space-y-3 pt-1 font-mono text-sm text-[#181614] leading-relaxed">
          <p>
            <strong>If you can&apos;t talk safely:</strong> go to a neighbour, a sari-sari store or any public place, and ask them to call for you.
          </p>
          <p className="text-xs text-[#6B645A]">
            No pictures on this page, on purpose. Numbers are set by your barangay ({settings.barangayName}).
          </p>
        </div>

        <div className="pt-2 border-t border-[#BDB4A3] flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <button
            type="button"
            onClick={() => setPage('contacts')}
            className="underline underline-offset-4 text-[#181614] cursor-pointer"
          >
            View full Directory D-1 →
          </button>
          <button
            type="button"
            onClick={() => setPage('home')}
            className="underline underline-offset-4 text-[#5C554B] hover:text-[#181614] cursor-pointer"
          >
            Return to Form S-1
          </button>
        </div>
      </div>
    </article>
  );
}
