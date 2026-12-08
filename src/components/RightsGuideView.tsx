import React from 'react';
import { useSagip } from '../context/SagipContext';

export function RightsGuideView() {
  const { setPage, privacyAcknowledged, settings } = useSagip();

  const handleStart = () => {
    setPage(privacyAcknowledged ? 'report' : 'privacy');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <article className="paper-sheet relative px-6 sm:px-12 py-8 sm:py-10 space-y-6">
      <header className="border-b-[1.5px] border-[#181614] pb-4 space-y-1">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C554B]">
          {settings.barangayName.toUpperCase()} · VAWC DESK
        </p>
        <h1 className="font-typewriter text-2xl sm:text-[28px] text-[#181614]">
          INFO SHEET R-1 · YOUR RIGHTS UNDER RA 9262
        </h1>
        <p className="font-mono text-xs text-[#5C554B]">Plain language · not legal advice</p>
      </header>

      <div className="relative">
        {/* Handwritten margin note matching Page 10 */}
        <div
          aria-hidden="true"
          className="hidden lg:block font-hand text-[#1E4D9B] text-base leading-tight absolute -left-24 top-0 w-16 text-right -rotate-6 select-none pointer-events-none"
        >
          you don&apos;t need a bruise
        </div>

        <p className="font-mono text-sm text-[#181614] leading-relaxed max-w-3xl pb-6 border-b border-[#7D756A]">
          Republic Act 9262 protects women and their children from violence by a partner, ex-partner, or someone they have or had a dating or sexual relationship with, including the father of their child.
        </p>
      </div>

      {/* Section 1: What counts as violence */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-4 pb-6 border-b border-[#7D756A]">
        <div className="md:col-span-2 font-mono">
          <p className="font-typewriter text-3xl text-[#181614] leading-none">1</p>
          <p className="text-[10px] text-[#5C554B] mt-1">cf. Sec. 3</p>
        </div>
        <div className="md:col-span-10 space-y-4">
          <h2 className="font-typewriter text-2xl text-[#181614]">What counts as violence</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                title: 'PHYSICAL',
                desc: 'Hitting, pushing, choking, or harm to your body.',
              },
              {
                title: 'SEXUAL',
                desc: 'Any sexual act you did not freely agree to.',
              },
              {
                title: 'PSYCHOLOGICAL',
                desc: 'Threats, stalking, humiliation, controlling who you see.',
              },
              {
                title: 'ECONOMIC',
                desc: 'Taking your money, stopping you from working, withholding support.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="border border-[#181614] p-3.5 bg-[#FBF9F2] space-y-1.5 font-mono"
              >
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#181614]">
                  {item.title}
                </h3>
                <p className="text-xs text-[#4D473F] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 2: Barangay Protection Order */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-4 pb-6 border-b border-[#7D756A]">
        <div className="md:col-span-2 font-mono">
          <p className="font-typewriter text-3xl text-[#181614] leading-none">2</p>
          <p className="text-[10px] text-[#5C554B] mt-1">cf. Sec. 14</p>
        </div>
        <div className="md:col-span-10 space-y-2">
          <h2 className="font-typewriter text-2xl text-[#181614]">
            Barangay Protection Order (BPO)
          </h2>
          <p className="font-mono text-xs sm:text-sm text-[#181614] leading-relaxed">
            Issued by the Punong Barangay (or acting Barangay Kagawad). It orders the offender to stop the violence and threats, and it lasts 15 days.{' '}
            <button
              type="button"
              onClick={() => setPage('contacts')}
              className="underline underline-offset-4 font-bold hover:text-[#1E4D9B] cursor-pointer"
            >
              How to ask for one
            </button>
          </p>
        </div>
      </section>

      {/* Section 3: Court orders */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-4 pb-6 border-b border-[#7D756A]">
        <div className="md:col-span-2 font-mono">
          <p className="font-typewriter text-3xl text-[#181614] leading-none">3</p>
          <p className="text-[10px] text-[#5C554B] mt-1">cf. Secs. 15–16</p>
        </div>
        <div className="md:col-span-10 space-y-2">
          <h2 className="font-typewriter text-2xl text-[#181614]">Court orders: TPO and PPO</h2>
          <p className="font-mono text-xs sm:text-sm text-[#181614] leading-relaxed">
            A court can issue a <strong>Temporary Protection Order</strong> (30 days) and a{' '}
            <strong>Permanent Protection Order</strong>. These can also cover custody, support, and staying away from your home or work.
          </p>
        </div>
      </section>

      {/* Section 4: You can report anonymously */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-4 pb-4 border-b-[1.5px] border-[#181614]">
        <div className="md:col-span-2 font-mono">
          <p className="font-typewriter text-3xl text-[#181614] leading-none">4</p>
        </div>
        <div className="md:col-span-10 space-y-2">
          <h2 className="font-typewriter text-2xl text-[#181614]">
            You can report anonymously
          </h2>
          <p className="font-mono text-xs sm:text-sm text-[#181614] leading-relaxed">
            Your report goes to your barangay desk. You don&apos;t need to give your name. Note that direct follow-up and BPOs require an identified report.{' '}
            <button
              type="button"
              onClick={handleStart}
              className="underline underline-offset-4 font-bold hover:text-[#1E4D9B] cursor-pointer"
            >
              Begin a report
            </button>
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4 font-mono text-xs">
        <button
          type="button"
          onClick={() => setPage('home')}
          className="underline underline-offset-4 text-[#4D473F] hover:text-[#181614] cursor-pointer"
        >
          ← Back to Form S-1
        </button>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setPage('status')}
            className="px-4 py-2 border border-[#181614] font-bold uppercase tracking-wider hover:bg-[#F4EFE1] cursor-pointer"
          >
            Check status
          </button>
          <button
            type="button"
            onClick={handleStart}
            className="px-5 py-2 bg-[#181614] hover:bg-[#332E28] text-[#FBF9F2] font-bold uppercase tracking-wider cursor-pointer"
          >
            Begin Form S-2 →
          </button>
        </div>
      </div>
    </article>
  );
}
