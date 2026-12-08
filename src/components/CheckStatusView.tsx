import React, { useRef, useState } from 'react';
import { useSagip } from '../context/SagipContext';
import { CaseStatus } from '../types/sagip';

export function CheckStatusView() {
  const { lookupStatus, withdrawContactConsent, settings } = useSagip();

  const [seg1, setSeg1] = useState('K7QM');
  const [seg2, setSeg2] = useState('4XD2');
  const [seg3, setSeg3] = useState('9WTR');

  const ref2 = useRef<HTMLInputElement>(null);
  const ref3 = useRef<HTMLInputElement>(null);

  const [searchedCode, setSearchedCode] = useState<string>('K7QM-4XD2-9WTR');
  const [result, setResult] = useState<ReturnType<typeof lookupStatus> | null>(() =>
    lookupStatus('K7QM-4XD2-9WTR')
  );
  const [withdrawnBanner, setWithdrawnBanner] = useState<string>('');
  const [confirmWithdraw, setConfirmWithdraw] = useState<boolean>(false);

  const runLookup = (fullCode: string) => {
    const cleaned = fullCode.trim().toUpperCase();
    if (!cleaned) return;
    setWithdrawnBanner('');
    setConfirmWithdraw(false);
    setSearchedCode(cleaned);
    setResult(lookupStatus(cleaned));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runLookup(`${seg1}-${seg2}-${seg3}`);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (text.length >= 8) {
      e.preventDefault();
      setSeg1(text.slice(0, 4));
      setSeg2(text.slice(4, 8));
      setSeg3(text.slice(8, 12));
    }
  };

  const handleWithdraw = () => {
    const res = withdrawContactConsent(searchedCode);
    if (res.ok) {
      setResult(lookupStatus(searchedCode));
      setConfirmWithdraw(false);
      setWithdrawnBanner(
        'Contact consent has been withdrawn. No further contact will happen, and your report stays open.'
      );
    }
  };

  const renderStatusBoxes = (status: CaseStatus) => {
    const stages: { key: CaseStatus; label: string; order: number }[] = [
      { key: 'Received', label: 'RECEIVED', order: 1 },
      { key: 'Under Assessment', label: 'UNDER ASSESSMENT', order: 2 },
      { key: 'Referred', label: 'REFERRED', order: 3 },
      { key: 'BPO Issued', label: 'PROTECTION ORDER', order: 4 },
      { key: 'Closed', label: 'CLOSED', order: 5 },
    ];

    const activeOrder = stages.find((s) => s.key === status)?.order || 1;

    return (
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
        {stages.map((st) => {
          const isCurrent = st.key === status;
          const isReached =
            isCurrent ||
            st.key === 'Received' ||
            (st.key === 'Under Assessment' && activeOrder >= 2) ||
            (status === 'Closed' && st.order <= 2);

          return (
            <div
              key={st.key}
              className={`relative p-3.5 min-h-[104px] flex flex-col justify-between font-mono ${
                isReached
                  ? 'border-[1.5px] border-[#181614] bg-[#FBF9F2] text-[#181614]'
                  : 'border border-dashed border-[#A69E8E] bg-transparent text-[#8B8377]'
              }`}
            >
              {isCurrent && (
                <span className="absolute -top-2.5 -right-1.5 bg-[#FBF9F2] border-[1.5px] border-[#C4251C] text-[#C4251C] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rotate-6">
                  NOW
                </span>
              )}
              <p className="text-[11px] font-bold uppercase tracking-wider leading-snug">
                {st.label}
              </p>
              <p className="text-[10px] tabular-nums text-[#5C554B]">
                {isCurrent ? 'Current stage' : isReached ? 'Completed' : ''}
              </p>
            </div>
          );
        })}
      </div>
    );
  };

  const statusHeadline = (status: CaseStatus) => {
    switch (status) {
      case 'Received':
        return {
          title: 'Your report has been received.',
          body: 'It is in the barangay VAWC desk queue waiting for an officer to review. You don’t need to do anything right now.',
        };
      case 'Under Assessment':
        return {
          title: 'Your report is being reviewed.',
          body: 'A desk officer is assessing what happened and what help fits. You don’t need to do anything right now.',
        };
      case 'Referred':
        return {
          title: 'An outside referral was recorded.',
          body: 'The desk officer noted an agency referral for additional support. No case details are transmitted online.',
        };
      case 'BPO Issued':
        return {
          title: 'A protection order was recorded.',
          body: 'The barangay desk recorded that a Barangay Protection Order was issued by the authorized barangay official.',
        };
      case 'Closed':
        return {
          title: 'This case has been closed.',
          body: 'Your record remains confidentially archived. Contact the barangay desk if a new safety concern arises.',
        };
    }
  };

  return (
    <article className="paper-sheet px-6 sm:px-12 py-8 sm:py-10 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b-[1.5px] border-[#181614]">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C554B]">
            {settings.barangayName.toUpperCase()} · VAWC DESK
          </p>
          <h1 className="font-typewriter text-2xl sm:text-[28px] text-[#181614]">
            FORM S-3 · STATUS OF YOUR REPORT
          </h1>
        </div>
        <span className="font-mono text-xs text-[#5C554B]">Subaybayan · Follow up</span>
      </header>

      {/* Item 3.1: 3-Segment Reference Code Lookup */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <p className="font-mono text-xs text-[#4D473F]">Item 3.1. Enter your reference code.</p>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <input
              aria-label="Reference code first four characters"
              type="text"
              maxLength={4}
              value={seg1}
              onPaste={handlePaste}
              onChange={(e) => {
                const v = e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
                setSeg1(v);
                if (v.length === 4) ref2.current?.focus();
              }}
              className="w-24 sm:w-28 px-2 py-2.5 border-[1.5px] border-[#181614] bg-[#FBF9F2] font-typewriter text-xl sm:text-2xl text-center uppercase tracking-[0.14em] tabular-nums"
            />
            <span className="font-mono text-lg text-[#7D756A]">-</span>
            <input
              ref={ref2}
              aria-label="Reference code middle four characters"
              type="text"
              maxLength={4}
              value={seg2}
              onPaste={handlePaste}
              onChange={(e) => {
                const v = e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
                setSeg2(v);
                if (v.length === 4) ref3.current?.focus();
              }}
              className="w-24 sm:w-28 px-2 py-2.5 border-[1.5px] border-[#181614] bg-[#FBF9F2] font-typewriter text-xl sm:text-2xl text-center uppercase tracking-[0.14em] tabular-nums"
            />
            <span className="font-mono text-lg text-[#7D756A]">-</span>
            <input
              ref={ref3}
              aria-label="Reference code last four characters"
              type="text"
              maxLength={4}
              value={seg3}
              onPaste={handlePaste}
              onChange={(e) => {
                const v = e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
                setSeg3(v);
              }}
              className="w-24 sm:w-28 px-2 py-2.5 border-[1.5px] border-[#181614] bg-[#FBF9F2] font-typewriter text-xl sm:text-2xl text-center uppercase tracking-[0.14em] tabular-nums"
            />
          </div>

          <button
            type="submit"
            className="px-6 py-3 bg-[#181614] hover:bg-[#332E28] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            LOOK UP
          </button>
        </div>

        {/* Sample codes row */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-[#5C554B]">
          <span>Sample codes:</span>
          {['K7QM-4XD2-9WTR', 'A9BC-71KL-22MN', 'Z5VB-77NM-19QW'].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                const [a, b, c] = sample.split('-');
                setSeg1(a);
                setSeg2(b);
                setSeg3(c);
                runLookup(sample);
              }}
              className="underline underline-offset-4 text-[#181614] hover:text-[#1E4D9B] cursor-pointer"
            >
              {sample}
            </button>
          ))}
        </div>
      </form>

      {/* Not Found / Throttled */}
      {result && !result.found && (
        <div
          role="alert"
          className="border-[1.5px] border-[#C4251C] bg-[#F9E4E1] p-5 font-mono text-xs text-[#C4251C] space-y-1"
        >
          <p className="font-bold">Code not found. Please check all 12 characters and try again.</p>
          <p className="text-[#181614]">
            {result.throttled
              ? `Repeated failed lookups detected. Please wait ${result.delaySeconds} seconds before trying again.`
              : 'Only the current status and receiving office are ever shown here.'}
          </p>
        </div>
      )}

      {/* Found Status Sheet */}
      {result && result.found && result.status && (
        <div className="space-y-6 pt-2">
          <div className="space-y-2">
            <h2 className="font-typewriter text-3xl sm:text-4xl text-[#181614]">
              {statusHeadline(result.status).title}
            </h2>
            <p className="font-mono text-sm text-[#4D473F] max-w-2xl leading-relaxed">
              {statusHeadline(result.status).body}
            </p>
          </div>

          {renderStatusBoxes(result.status)}

          {withdrawnBanner && (
            <div className="border border-[#181614] bg-[#F4EFE1] p-4 font-mono text-xs font-bold text-[#181614]">
              {withdrawnBanner}
            </div>
          )}

          {/* Bottom 2-Column Strip: Receiving Office + Contact Consent Box */}
          <div className="pt-5 border-t border-[#7D756A] grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-5 space-y-1 font-mono">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#5C554B]">
                RECEIVING OFFICE
              </p>
              <p className="text-sm font-bold text-[#181614]">{result.receivingOffice}</p>
              <p className="text-xs text-[#5C554B]">
                Office hours are posted at the barangay hall ({settings.deskHours}).
              </p>
            </div>

            <div className="md:col-span-7 border-[1.5px] border-[#181614] p-4 space-y-3 font-mono text-xs">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#5C554B]">
                CONTACT CONSENT · RA 10173
              </p>

              {!result.isIdentified ? (
                <p className="text-[#4D473F] leading-relaxed">
                  This report was submitted anonymously. No contact details were collected.
                </p>
              ) : result.canWithdrawConsent ? (
                <>
                  <p className="text-[#181614] leading-relaxed">
                    You allowed the desk to contact you ({result.contactType?.toLowerCase()}). You can take that back at any time, and your report stays open.
                  </p>
                  {!confirmWithdraw ? (
                    <button
                      type="button"
                      onClick={() => setConfirmWithdraw(true)}
                      className="px-4 py-2 border-[1.5px] border-[#C4251C] text-[#C4251C] hover:bg-[#F9E4E1] font-bold uppercase tracking-wider cursor-pointer"
                    >
                      WITHDRAW CONSENT
                    </button>
                  ) : (
                    <div className="border border-dashed border-[#C4251C] bg-[#F9E4E1]/60 p-3 space-y-2.5">
                      <p className="font-bold text-[#C4251C]">
                        Confirm? The desk will stop all follow-up contact immediately.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleWithdraw}
                          className="px-3.5 py-1.5 bg-[#C4251C] text-white font-bold uppercase cursor-pointer"
                        >
                          YES, WITHDRAW
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmWithdraw(false)}
                          className="px-3.5 py-1.5 border border-[#181614] bg-[#FBF9F2] font-bold uppercase cursor-pointer"
                        >
                          CANCEL
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-[#4D473F] leading-relaxed">
                  Contact consent was withdrawn. No further contact will happen for this report.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
