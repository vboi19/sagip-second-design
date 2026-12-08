import React from 'react';
import { UrgencyLevel } from '../types/sagip';

/** Hand-drawn blue ballpoint check inside a crisp square checkbox */
export function PaperCheckboxBox({
  checked,
  urgent = false,
}: {
  checked: boolean;
  urgent?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex items-center justify-center w-6 h-6 shrink-0 border-[1.5px] bg-[#FBF9F2] ${
        urgent ? 'border-[#C4251C]' : 'border-[#181614]'
      }`}
    >
      {checked && (
        <svg
          viewBox="0 0 28 28"
          className="w-7 h-7 -mt-1.5 -mr-1 text-[#1E4D9B] overflow-visible"
          fill="none"
        >
          <path
            d="M4 15.5 L11.5 22.5 L25 4.5"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </span>
  );
}

/** Circular double-ring red rubber stamp */
export function CircularStamp({
  topLine,
  mainLine,
  subLines,
  className = '',
}: {
  topLine?: string;
  mainLine: string;
  subLines?: string[];
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`w-[104px] h-[104px] sm:w-[114px] sm:h-[114px] rounded-full border-[1.5px] border-[#C4251C]/75 p-[3px] flex items-center justify-center -rotate-12 select-none pointer-events-none ${className}`}
    >
      <div className="w-full h-full rounded-full border border-[#C4251C]/70 flex flex-col items-center justify-center text-center px-2 text-[#C4251C]/85 leading-tight">
        {topLine && (
          <span className="font-mono text-[8px] font-bold uppercase tracking-widest">
            {topLine}
          </span>
        )}
        <span className="font-mono text-[11px] sm:text-[12px] font-bold uppercase tracking-wider">
          {mainLine}
        </span>
        {subLines &&
          subLines.map((line) => (
            <span
              key={line}
              className="font-mono text-[7px] uppercase tracking-wide mt-0.5 leading-tight"
            >
              {line}
            </span>
          ))}
      </div>
    </div>
  );
}

/** Tilted rectangular ink stamp for urgency levels in the Case Logbook */
export function UrgencyStamp({ urgency }: { urgency?: UrgencyLevel }) {
  if (!urgency) {
    return (
      <span className="inline-block border border-dashed border-[#787066] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#787066]">
        UNSET
      </span>
    );
  }
  const styles =
    urgency === 'High'
      ? 'border-[#C4251C] text-[#C4251C] -rotate-3'
      : urgency === 'Medium'
        ? 'border-[#A15C07] text-[#A15C07] -rotate-2'
        : 'border-[#181614] text-[#181614] rotate-2';
  const label = urgency === 'Medium' ? 'MED' : urgency.toUpperCase();
  return (
    <span
      className={`inline-block border-[1.5px] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider leading-none ${styles}`}
    >
      {label}
    </span>
  );
}

/** Perforated scissor tear-off line */
export function PerforatedLine() {
  return (
    <div className="relative flex items-center my-6 select-none" aria-hidden="true">
      <span className="pr-2 pl-3 text-[#4D473F] text-sm leading-none bg-transparent">✂</span>
      <div className="flex-1 border-t border-dashed border-[#7D756A]" />
    </div>
  );
}

/** Wire paperclip icon for attached Form S-2 sheet in Case File */
export function PaperClipGraphic({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 52"
      fill="none"
      className={`w-5 h-11 text-[#6C665E] ${className}`}
    >
      <path
        d="M7 14V40C7 44.4 10.6 48 15 48C19.4 48 23 44.4 23 40V10C23 5 19 1 14 1C9 1 5 5 5 10V36C5 38.8 7.2 41 10 41C12.8 41 15 38.8 15 36V13"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
