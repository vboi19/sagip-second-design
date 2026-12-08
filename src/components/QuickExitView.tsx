import React from 'react';
import { CloudSun, Wind, Droplets } from 'lucide-react';
import { useSagip } from '../context/SagipContext';

interface QuickExitGateProps {
  open: boolean;
  hasLog: boolean;
  onConfirm: (deleteLog: boolean) => void;
  onCancel: () => void;
}

export function QuickExitPrompt({ open, hasLog, onConfirm, onCancel }: QuickExitGateProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-white flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-exit-heading"
    >
      {/* Immediately hides SAGIP behind neutral white canvas while asking optional notebook choice */}
      <div className="max-w-md w-full bg-[#FBF9F2] border-[1.5px] border-[#181614] p-6 space-y-5 shadow-[4px_4px_0_rgba(24,22,20,0.16)]">
        <div className="space-y-2">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#C4251C]">
            QUICK EXIT · ESC
          </p>
          <h2 id="quick-exit-heading" className="font-typewriter text-2xl text-[#181614]">
            Leaving safely
          </h2>
          <p className="font-mono text-xs text-[#4D473F] leading-relaxed">
            Your session and unsaved form entries have been cleared.{' '}
            {hasLog
              ? 'You also have an encrypted private notebook saved on this browser. Would you like to keep it or wipe it?'
              : 'Press continue to open a neutral weather bulletin.'}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 font-mono text-xs">
          {hasLog ? (
            <>
              <button
                type="button"
                onClick={() => onConfirm(false)}
                className="w-full py-2.5 px-4 bg-[#181614] hover:bg-[#332E28] text-[#FBF9F2] font-bold uppercase tracking-wider cursor-pointer"
              >
                Keep notebook &amp; open neutral page
              </button>
              <button
                type="button"
                onClick={() => onConfirm(true)}
                className="w-full py-2.5 px-4 bg-[#C4251C] hover:bg-[#A11C15] text-white font-bold uppercase tracking-wider cursor-pointer"
              >
                Also wipe private notebook &amp; exit
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onConfirm(false)}
              className="w-full py-2.5 px-4 bg-[#181614] hover:bg-[#332E28] text-[#FBF9F2] font-bold uppercase tracking-wider cursor-pointer"
            >
              Open neutral weather page
            </button>
          )}
          <button
            type="button"
            onClick={onCancel}
            className="w-full py-2 px-4 border border-[#181614] text-[#181614] hover:bg-[#F4EFE1] font-bold uppercase tracking-wider cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export function NeutralExitScreen() {
  const { resetFromExit } = useSagip();

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-slate-900 font-sans">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CloudSun className="w-6 h-6 text-sky-700" />
            <span className="font-semibold text-lg text-slate-900">
              Metro Manila Daily Weather &amp; Tide Bulletin
            </span>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">Updated 06:00 AM PHT</span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Today’s Outlook</p>
              <h1 className="text-2xl font-semibold text-slate-900 mt-1">
                Partly cloudy with brief afternoon rainshowers
              </h1>
            </div>
            <div className="text-3xl font-semibold text-sky-800 tabular-nums">31°C</div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-sm">
            <div className="flex items-center gap-2 text-slate-600">
              <Wind className="w-4 h-4 text-slate-400" />
              <span>Northeast wind · 14 km/h</span>
            </div>
            <div className="flex items-center gap-2 text-slate-600">
              <Droplets className="w-4 h-4 text-slate-400" />
              <span>Humidity · 72%</span>
            </div>
            <div className="text-slate-600">Manila Bay High Tide · 11:42 AM</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">5-Day Regional Summary</h2>
          <div className="divide-y divide-slate-100 text-sm">
            {[
              { day: 'Monday', cond: 'Fair morning, isolated showers', temp: '31° / 25°' },
              { day: 'Tuesday', cond: 'Partly cloudy skies', temp: '32° / 25°' },
              { day: 'Wednesday', cond: 'Light easterly breeze', temp: '31° / 24°' },
              { day: 'Thursday', cond: 'Scattered afternoon clouds', temp: '30° / 24°' },
              { day: 'Friday', cond: 'Sunny intervals', temp: '32° / 25°' },
            ].map((row) => (
              <div key={row.day} className="py-2.5 flex items-center justify-between gap-4">
                <span className="font-medium text-slate-800 w-28">{row.day}</span>
                <span className="text-slate-600 flex-1">{row.cond}</span>
                <span className="font-mono text-slate-700 tabular-nums">{row.temp}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-right">
          <button
            type="button"
            onClick={resetFromExit}
            className="text-xs text-slate-400 hover:text-slate-600 underline cursor-pointer"
          >
            Return to previous portal
          </button>
        </div>
      </main>
    </div>
  );
}
