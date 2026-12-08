import React, { useState } from 'react';
import { useSagip } from '../context/SagipContext';
import { PaperCheckboxBox } from './PaperUi';

interface PrivacyNoticeViewProps {
  proceedToReport?: boolean;
}

export function PrivacyNoticeView({ proceedToReport = true }: PrivacyNoticeViewProps) {
  const { settings, privacyAcknowledged, acknowledgePrivacy, setPage } = useSagip();
  const [checked, setChecked] = useState(privacyAcknowledged);
  const [showFullNotice, setShowFullNotice] = useState(false);

  const handleContinue = () => {
    if (!checked) return;
    acknowledgePrivacy();
    setPage('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <article className="paper-sheet px-6 sm:px-12 py-8 sm:py-10 space-y-6">
      <header className="border-b-[1.5px] border-[#181614] pb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C554B]">
            {settings.barangayName.toUpperCase()} · DATA PRIVACY ACT (RA 10173)
          </p>
          <h1 className="font-typewriter text-2xl sm:text-3xl text-[#181614] mt-0.5">
            NOTICE P-1 · HOW YOUR INFORMATION IS HANDLED
          </h1>
        </div>
        <span className="font-mono text-xs text-[#5C554B]">Before you begin</span>
      </header>

      <p className="font-mono text-sm text-[#181614] leading-relaxed">
        SAGIP is a confidential support tool, not an emergency service. Please review these commitments before filling out Form S-2.
      </p>

      <ol className="border-t border-b border-[#181614] divide-y divide-[#BDB4A3] font-mono text-xs sm:text-sm text-[#181614]">
        {[
          'We ask only for what is needed to route your report safely.',
          'No third-party analytics, trackers, or external scripts. We do not record your IP address or browser user-agent.',
          'Sensitive details are encrypted. Only authorized barangay VAWC desk officers can read your report.',
          'You decide what to share, and you can leave immediately at any time with Quick Exit (ESC).',
        ].map((point, idx) => (
          <li key={point} className="py-3.5 flex items-start gap-4">
            <span className="font-bold text-[#5C554B] tabular-nums">0{idx + 1}.</span>
            <span className="leading-relaxed">{point}</span>
          </li>
        ))}
      </ol>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 font-mono text-xs">
        <div className="border border-[#181614] p-4 space-y-1 bg-[#F4EFE1]">
          <p className="uppercase tracking-wider text-[10px] text-[#5C554B] font-bold">
            DATA PROTECTION OFFICER
          </p>
          <p className="text-sm font-bold text-[#181614]">{settings.dpoName}</p>
          <p className="text-[#4D473F]">{settings.dpoContact}</p>
        </div>

        <div className="border border-dashed border-[#C4251C] p-4 space-y-1 bg-[#FBF9F2] text-[#C4251C]">
          <p className="uppercase tracking-wider text-[10px] font-bold">SAFETY CHECK</p>
          <p className="leading-relaxed text-[#181614]">
            Quick Exit leaves this site right away, but does not erase browser history. Use a private window if someone checks your device.
          </p>
        </div>
      </div>

      {showFullNotice && (
        <div className="border border-[#BDB4A3] bg-[#F4EFE1] p-5 font-mono text-xs text-[#181614] space-y-2 leading-relaxed">
          <p className="font-bold uppercase">Full RA 10173 Data Privacy Summary</p>
          <p>
            Under the Data Privacy Act of 2012 (Republic Act No. 10173), you retain full rights over your personal data, including the right to withdraw consent for contact at any time using your report’s 12-character reference code.
          </p>
          <p>
            Administrators manage staff accounts and support directory contacts only and are technically blocked from viewing case narratives or reporter identities. Closed case records follow a {settings.retentionYears}-year retention policy.
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={() => setChecked((v) => !v)}
        className="w-full border-[1.5px] border-[#181614] bg-[#F4EFE1] p-4 flex items-center gap-4 text-left cursor-pointer"
      >
        <PaperCheckboxBox checked={checked} />
        <span className="font-mono text-sm font-bold text-[#181614]">
          I have read the privacy notice (RA 10173).
        </span>
      </button>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t-[1.5px] border-[#181614]">
        <div className="flex items-center gap-5 font-mono text-xs">
          <button
            type="button"
            onClick={() => setPage('home')}
            className="underline underline-offset-4 text-[#4D473F] hover:text-[#181614] cursor-pointer"
          >
            ← Back to Form S-1
          </button>
          <button
            type="button"
            onClick={() => setShowFullNotice((v) => !v)}
            className="underline underline-offset-4 text-[#181614] cursor-pointer"
          >
            {showFullNotice ? 'Hide full notice' : 'Read full notice'}
          </button>
        </div>

        {proceedToReport && (
          <button
            type="button"
            disabled={!checked}
            onClick={handleContinue}
            className={`px-6 py-3 font-mono text-xs font-bold uppercase tracking-wider transition-colors ${
              checked
                ? 'bg-[#181614] hover:bg-[#332E28] text-[#FBF9F2] cursor-pointer'
                : 'bg-[#CFC8BA] text-[#787066] cursor-not-allowed'
            }`}
          >
            ACCEPT &amp; OPEN FORM S-2 →
          </button>
        )}
      </div>
    </article>
  );
}
