import React, { useState } from 'react';
import { useSagip } from '../context/SagipContext';
import { CircularStamp, PaperCheckboxBox, PerforatedLine } from './PaperUi';

export function HomeView() {
  const { language, setPage, privacyAcknowledged, settings } = useSagip();
  const [selectedChoice, setSelectedChoice] = useState<string>('report');

  const navigateTo = (
    target: 'urgent' | 'report' | 'privacy' | 'rights' | 'status' | 'notebook' | 'contacts',
    thirdParty = false
  ) => {
    try {
      if (thirdParty) {
        sessionStorage.setItem('sagip_prefill_third_party', '1');
      } else {
        sessionStorage.removeItem('sagip_prefill_third_party');
      }
    } catch {
      // ignore
    }
    setPage(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const options = [
    {
      id: 'danger',
      urgent: true,
      labelEn: 'I am in danger right now.',
      labelFil: 'Nasa panganib ako ngayon mismo.',
      hintEn: '→ emergency numbers only',
      hintFil: '→ mga numerong pang-emerhensya lamang',
      action: () => navigateTo('urgent'),
    },
    {
      id: 'report',
      urgent: false,
      labelEn: 'Something happened. I want to tell the desk.',
      labelFil: 'May nangyari. Gusto kong mag-ulat sa desk.',
      hintEn: '→ Form S-2',
      hintFil: '→ Form S-2',
      action: () => navigateTo(privacyAcknowledged ? 'report' : 'privacy', false),
    },
    {
      id: 'rights',
      urgent: false,
      labelEn: "I'm not sure if it counts as abuse.",
      labelFil: 'Hindi ako sigurado kung pang-aabuso ito.',
      hintEn: '→ plain guide, RA 9262',
      hintFil: '→ simpleng gabay, RA 9262',
      action: () => navigateTo('rights'),
    },
    {
      id: 'third-party',
      urgent: false,
      labelEn: "I'm worried about someone else.",
      labelFil: 'Nag-aalala ako para sa ibang tao.',
      hintEn: '→ how to help',
      hintFil: '→ ulat para sa iba',
      action: () => navigateTo(privacyAcknowledged ? 'report' : 'privacy', true),
    },
    {
      id: 'status',
      urgent: false,
      labelEn: 'I already have a reference code.',
      labelFil: 'May reference code na ako.',
      hintEn: '→ check status',
      hintFil: '→ tingnan ang estado',
      action: () => navigateTo('status'),
    },
  ];

  return (
    <article className="paper-sheet relative">
      {/* Upper Form Sheet */}
      <div className="px-6 sm:px-12 pt-8 sm:pt-10 pb-6">
        {/* Centered Masthead */}
        <header className="text-center space-y-1 pb-5 border-b-[1.5px] border-[#181614]">
          <p className="text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.16em] text-[#4D473F]">
            {settings.barangayName.toUpperCase()} · VIOLENCE AGAINST WOMEN AND CHILDREN DESK
          </p>
          <h1 className="font-typewriter text-2xl sm:text-[31px] tracking-wide text-[#181614] leading-tight">
            FORM S-1 · PARA SA IYO LAMANG
          </h1>
          <p className="text-xs font-mono text-[#4D473F]">
            {language === 'en'
              ? 'For your eyes only. Nothing here is saved until you send it.'
              : 'Para sa iyo lamang. Walang sine-save dito hangga’t hindi mo ipinapadala.'}
          </p>
        </header>

        {/* Item 1 + Red Circular Stamp */}
        <div className="relative pt-7 pb-5 flex items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-lg">
            <p className="text-xs font-mono text-[#5C554B]">Item 1.</p>
            <h2 className="font-typewriter text-3xl sm:text-[38px] text-[#181614] leading-[1.12]">
              {language === 'en'
                ? 'What is happening right now?'
                : 'Ano ang nangyayari ngayon?'}
            </h2>
            <p className="text-xs font-mono text-[#4D473F] pt-1">
              {language === 'en'
                ? 'Check one box. You can come back and pick another.'
                : 'Pumili ng isang kahon. Maaari kang bumalik at pumili ng iba.'}
            </p>
          </div>

          <CircularStamp
            mainLine="ANONYMOUS OK"
            subLines={['HINDI KAILANGAN', 'NG PANGALAN']}
            className="shrink-0 -mt-2"
          />
        </div>

        {/* 5 Checkbox Rows with left-margin blue handwriting */}
        <div className="relative border-t border-[#181614]">
          {/* Handwritten margin annotation on desktop */}
          <div
            aria-hidden="true"
            className="hidden md:flex flex-col items-end font-hand text-[#1E4D9B] text-lg leading-none absolute -left-11 top-2 -rotate-6 select-none pointer-events-none"
          >
            <span>start</span>
            <span>here →</span>
          </div>

          {options.map((opt) => {
            const isSelected = selectedChoice === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onMouseEnter={() => setSelectedChoice(opt.id)}
                onFocus={() => setSelectedChoice(opt.id)}
                onClick={() => {
                  setSelectedChoice(opt.id);
                  opt.action();
                }}
                className="w-full py-4 border-b border-[#7D756A] flex items-center justify-between gap-4 text-left hover:bg-[#F4EFE1]/70 transition-colors cursor-pointer group"
              >
                <span className="flex items-center gap-4 min-w-0">
                  <PaperCheckboxBox checked={isSelected && !opt.urgent} urgent={opt.urgent} />
                  <span
                    className={`font-mono text-sm sm:text-[16px] font-bold tracking-tight ${
                      opt.urgent ? 'text-[#C4251C]' : 'text-[#181614]'
                    }`}
                  >
                    {language === 'en' ? opt.labelEn : opt.labelFil}
                  </span>
                </span>

                <span
                  className={`hidden sm:inline font-mono text-xs whitespace-nowrap shrink-0 ${
                    opt.urgent
                      ? 'text-[#C4251C]'
                      : 'text-[#5C554B] group-hover:text-[#181614]'
                  }`}
                >
                  {language === 'en' ? opt.hintEn : opt.hintFil}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom 2-Column Strip: Danger Box + Notebook / Walang Pressure */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-7 pb-2 items-start">
          <div className="border-[1.5px] border-[#C4251C] p-4 space-y-1.5 bg-[#FBF9F2]">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#C4251C]">
              {language === 'en' ? 'IF YOU ARE IN DANGER' : 'KUNG IKAW AY NASA PANGANIB'}
            </p>
            <p className="font-mono text-sm text-[#181614] leading-relaxed">
              Call <strong className="text-lg">911</strong> · Barangay desk{' '}
              <strong className="tabular-nums">{settings.deskContact}</strong>
            </p>
          </div>

          <div className="space-y-3 text-xs font-mono text-[#181614] leading-relaxed">
            <p>
              <strong>
                {language === 'en'
                  ? 'Not ready for any of this?'
                  : 'Hindi pa handa sa mga ito?'}
              </strong>{' '}
              {language === 'en'
                ? 'Keep private notes in your own notebook. It stays on this device only.'
                : 'Magtago ng pribadong tala sa sarili mong talaarawan. Sa device lang na ito ito mananatili.'}{' '}
              <button
                type="button"
                onClick={() => navigateTo('notebook')}
                className="underline underline-offset-4 font-bold hover:text-[#1E4D9B] cursor-pointer"
              >
                {language === 'en' ? 'Open notebook' : 'Buksan ang talaarawan'}
              </button>
            </p>
            <p className="font-hand text-[#1E4D9B] text-xl -rotate-1">
              walang pressure. take your time.
            </p>
          </div>
        </div>
      </div>

      {/* Perforated Scissor Tear-Off Reference Stub */}
      <div className="bg-[#F4EFE1] border-t border-dashed border-[#7D756A] relative">
        <div className="px-6 sm:px-12 pt-5 pb-7 space-y-3">
          <span
            aria-hidden="true"
            className="absolute -top-3 left-4 bg-[#FBF9F2] px-1 text-[#4D473F] text-sm select-none"
          >
            ✂
          </span>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C554B]">
            REFERENCE STUB · KEEP THIS PART
          </p>
          <p className="font-typewriter text-2xl sm:text-3xl tracking-[0.18em] text-[#181614] select-none">
            _ _ _ _ - _ _ _ _ - _ _ _ _
          </p>
          <p className="font-mono text-[11px] text-[#5C554B]">
            Your 12-character code prints here after you send a report. Lost codes can&apos;t be recovered.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigateTo('status')}
              className="px-5 py-2.5 border-[1.5px] border-[#181614] bg-[#FBF9F2] hover:bg-[#181614] hover:text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              CHECK A CODE
            </button>
            <button
              type="button"
              onClick={() => navigateTo('contacts')}
              className="font-mono text-xs underline underline-offset-4 text-[#4D473F] hover:text-[#181614] cursor-pointer"
            >
              Directory D-1 · Support contacts
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
