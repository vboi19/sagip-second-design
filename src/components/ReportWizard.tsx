import React, { useEffect, useRef, useState } from 'react';
import { useSagip } from '../context/SagipContext';
import {
  AttachedLogSnapshot,
  ContactMethod,
  IncidentLogEntry,
  ReportType,
  VictimType,
} from '../types/sagip';
import {
  generateUuid,
  hasEncryptedNotebook,
  unlockEncryptedNotebook,
} from '../utils/crypto';
import { CircularStamp, PaperCheckboxBox } from './PaperUi';

export function ReportWizard() {
  const { settings, supportContacts, submitReport, setPage } = useSagip();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const submissionTokenRef = useRef<string>(generateUuid());

  // Step 1: Items 2.1, 2.2, 2.3
  const [withinBarangay, setWithinBarangay] = useState<'yes' | 'no' | 'unsure'>('yes');
  const [isThirdParty, setIsThirdParty] = useState<boolean>(false);
  const [relationshipToVictim, setRelationshipToVictim] = useState<string>('');
  const [victimType, setVictimType] = useState<VictimType>('Woman');
  const [childMotherAbused, setChildMotherAbused] = useState<'yes' | 'no' | 'unsure' | null>(null);

  // Step 2: Item 2.4
  const [reportType, setReportType] = useState<ReportType>('Anonymous');
  const [anonUnderstood, setAnonUnderstood] = useState<boolean>(true);
  const [reporterName, setReporterName] = useState<string>('');
  const [contactType, setContactType] = useState<ContactMethod>('Phone');
  const [contactValue, setContactValue] = useState<string>('');
  const [safeContactTime, setSafeContactTime] = useState<string>('');
  const [coverPhrase, setCoverPhrase] = useState<string>('');
  const [contactConsent, setContactConsent] = useState<boolean>(false);

  // Third-party optional victim contact
  const [victimContactConsent, setVictimContactConsent] = useState<boolean>(false);
  const [victimName, setVictimName] = useState<string>('');
  const [victimContactType, setVictimContactType] = useState<ContactMethod>('Phone');
  const [victimContactValue, setVictimContactValue] = useState<string>('');
  const [victimSafeContactTime, setVictimSafeContactTime] = useState<string>('');

  // Step 3: Items 2.5 - 2.9 + Notebook attach
  const [incidentDescription, setIncidentDescription] = useState<string>('');
  const [incidentDate, setIncidentDate] = useState<string>('');
  const [incidentLocation, setIncidentLocation] = useState<string>('');
  const [offenderRelationship, setOffenderRelationship] = useState<string>('');
  const [childrenInvolved, setChildrenInvolved] = useState<'Yes' | 'No' | 'Skip'>('Skip');
  const [honeypot, setHoneypot] = useState<string>('');

  // Private Log Attachment (Identified only)
  const [showAttachDrawer, setShowAttachDrawer] = useState<boolean>(false);
  const [notebookPassphrase, setNotebookPassphrase] = useState<string>('');
  const [unlockedLogEntries, setUnlockedLogEntries] = useState<IncidentLogEntry[] | null>(null);
  const [logUnlockError, setLogUnlockError] = useState<string>('');
  const [selectedLogIds, setSelectedLogIds] = useState<string[]>([]);
  const [logAttachmentConsent, setLogAttachmentConsent] = useState<boolean>(false);

  // Validation & Result
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [submittedResult, setSubmittedResult] = useState<{
    referenceCode: string;
    isRA9262Pathway: boolean;
    receivingOffice: string;
    emailSentNeutral: boolean;
    submittedAt: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem('sagip_prefill_third_party') === '1') {
        setIsThirdParty(true);
        sessionStorage.removeItem('sagip_prefill_third_party');
      }
    } catch {
      // ignore
    }
  }, []);

  const notebookExists = hasEncryptedNotebook();

  const wordCount = incidentDescription.trim()
    ? incidentDescription.trim().split(/\s+/).length
    : 0;

  const validateStep1 = (): boolean => {
    setErrorMsg('');
    if (withinBarangay !== 'yes') {
      setErrorMsg(
        `SAGIP currently accepts reports within ${settings.barangayName} only. See the referral contacts below.`
      );
      return false;
    }
    if (isThirdParty && !relationshipToVictim) {
      setErrorMsg('Please select how you know the person.');
      return false;
    }
    if (victimType === 'Child' && childMotherAbused === null) {
      setErrorMsg('Please answer whether the child’s mother or guardian is the abused woman.');
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    setErrorMsg('');
    if (reportType === 'Anonymous') {
      if (!anonUnderstood) {
        setErrorMsg('Please confirm that you understand what staying anonymous means.');
        return false;
      }
      return true;
    }
    if (!reporterName.trim() || !contactValue.trim() || !safeContactTime.trim()) {
      setErrorMsg('Please fill in your name or nickname, safe number/email, and safe time.');
      return false;
    }
    if (contactType === 'Email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactValue.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return false;
    }
    if (contactType === 'Phone' && !/^[\d\s+\-()]{7,}$/.test(contactValue.trim())) {
      setErrorMsg('Please enter a valid phone number.');
      return false;
    }
    if (!contactConsent) {
      setErrorMsg('Please grant permission for the VAWC desk to contact you.');
      return false;
    }
    return true;
  };

  const validateStep3 = (): boolean => {
    setErrorMsg('');
    if (!incidentDescription.trim()) {
      setErrorMsg('Please share a brief note about what happened so the desk can review it.');
      return false;
    }
    if (reportType === 'Identified' && selectedLogIds.length > 0 && !logAttachmentConsent) {
      setErrorMsg('Please confirm consent to attach your selected notebook entries.');
      return false;
    }
    return true;
  };

  const handleUnlockNotebookForAttach = async () => {
    setLogUnlockError('');
    try {
      const entries = await unlockEncryptedNotebook(notebookPassphrase);
      setUnlockedLogEntries(entries);
    } catch {
      setLogUnlockError('Incorrect passphrase. Private notebook could not be unlocked.');
    }
  };

  const handleSubmit = () => {
    setErrorMsg('');
    if (!validateStep1() || !validateStep2() || !validateStep3()) return;

    const attachedSnapshots: AttachedLogSnapshot[] =
      reportType === 'Identified' && unlockedLogEntries && logAttachmentConsent
        ? unlockedLogEntries
            .filter((e) => selectedLogIds.includes(e.entryId))
            .map(({ entryId, entryDate, description, place }) => ({
              entryId,
              entryDate,
              description,
              place,
            }))
        : [];

    const combinedSafeTime = coverPhrase.trim()
      ? `${safeContactTime.trim()} (If someone else answers, say: "${coverPhrase.trim()}")`
      : safeContactTime.trim();

    const res = submitReport({
      submissionToken: submissionTokenRef.current,
      honeypot,
      victimType,
      childMotherAbused: victimType === 'Child' ? childMotherAbused === 'yes' : undefined,
      withinBarangay: true,
      isThirdParty,
      relationshipToVictim: isThirdParty ? relationshipToVictim : undefined,
      reportType,
      reporterName: reportType === 'Identified' ? reporterName : undefined,
      contactType: reportType === 'Identified' ? contactType : undefined,
      contactValue: reportType === 'Identified' ? contactValue : undefined,
      safeContactTime: reportType === 'Identified' ? combinedSafeTime : undefined,
      contactConsent: reportType === 'Identified' ? contactConsent : false,
      victimContactConsent:
        isThirdParty && reportType === 'Identified' ? victimContactConsent : false,
      victimName: victimContactConsent ? victimName : undefined,
      victimContactType: victimContactConsent ? victimContactType : undefined,
      victimContactValue: victimContactConsent ? victimContactValue : undefined,
      victimSafeContactTime: victimContactConsent ? victimSafeContactTime : undefined,
      attachedLogEntries: attachedSnapshots,
      logAttachmentConsent,
      incidentDate: incidentDate || undefined,
      incidentLocation: incidentLocation || undefined,
      incidentDescription,
      offenderRelationship: offenderRelationship || undefined,
      childrenInvolved,
    });

    if (!res.ok || !res.referenceCode) {
      setErrorMsg(res.error || 'We could not save your report. Please try again.');
      return;
    }

    setSubmittedResult({
      referenceCode: res.referenceCode,
      isRA9262Pathway: Boolean(res.isRA9262Pathway),
      receivingOffice: res.receivingOffice || settings.receivingOfficeName,
      emailSentNeutral: Boolean(res.emailSentNeutral),
      submittedAt: new Date().toLocaleString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyCode = () => {
    if (!submittedResult) return;
    navigator.clipboard?.writeText(submittedResult.referenceCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleSaveCodeFile = () => {
    if (!submittedResult) return;
    const blob = new Blob(
      [
        `Reference Code: ${submittedResult.referenceCode}\nReceiving Office: ${submittedResult.receivingOffice}\nNote: Keep this code somewhere private. Lost codes cannot be recovered.\n`,
      ],
      { type: 'text/plain;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reference-${submittedResult.referenceCode}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // =========================================================================
  // FORM S-2 · RECEIVED (Page 8 of proposal)
  // =========================================================================
  if (submittedResult) {
    return (
      <article className="paper-sheet relative">
        <div className="px-6 sm:px-12 pt-8 pb-6">
          <header className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b-[1.5px] border-[#181614]">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C554B]">
                {settings.barangayName.toUpperCase()} · VAWC DESK
              </p>
              <h1 className="font-typewriter text-2xl sm:text-[28px] text-[#181614]">
                FORM S-2 · RECEIVED
              </h1>
            </div>
            <span className="font-mono text-xs text-[#4D473F] tabular-nums">
              Sent {submittedResult.submittedAt}
            </span>
          </header>

          <div className="relative pt-7 pb-4 flex items-start justify-between gap-4">
            <div className="space-y-3 max-w-lg">
              <h2 className="font-typewriter text-3xl sm:text-[40px] text-[#181614] leading-[1.1]">
                Your report reached the desk.
              </h2>
              <p className="font-mono text-sm text-[#181614] leading-relaxed">
                An officer will review it.{' '}
                {reportType === 'Anonymous'
                  ? 'Because you chose to stay anonymous, your reference code is the only way to follow up.'
                  : 'Use your reference code below to check updates or withdraw contact consent anytime.'}{' '}
                Keep the stub below.
              </p>
            </div>

            <CircularStamp
              mainLine="RECEIVED"
              subLines={['BARANGAY VAWC DESK', new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).toUpperCase()]}
              className="shrink-0 -mt-3"
            />
          </div>
        </div>

        {/* Perforated Reference Stub */}
        <div className="bg-[#F4EFE1] border-t border-b border-dashed border-[#7D756A] relative">
          <span
            aria-hidden="true"
            className="absolute -top-3 left-4 bg-[#FBF9F2] px-1 text-[#4D473F] text-sm select-none"
          >
            ✂
          </span>
          <div className="px-6 sm:px-12 py-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C554B]">
                REFERENCE STUB · KEEP THIS PART
              </p>
              <p className="font-typewriter text-3xl sm:text-[42px] tracking-[0.08em] text-[#181614] tabular-nums leading-none">
                {submittedResult.referenceCode}
              </p>
              <p className="font-mono text-[11px] text-[#5C554B]">
                Write it somewhere safe or memorise it. Lost codes cannot be recovered.
              </p>
            </div>

            <div className="flex flex-col gap-2 shrink-0 min-w-[165px]">
              <button
                type="button"
                onClick={handleCopyCode}
                className="w-full py-2.5 px-4 border-[1.5px] border-[#181614] bg-[#FBF9F2] hover:bg-[#181614] hover:text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                {copiedCode ? 'COPIED ✓' : 'COPY CODE'}
              </button>
              <button
                type="button"
                onClick={handleSaveCodeFile}
                className="w-full py-2 px-4 border border-[#7D756A] bg-[#FBF9F2] hover:border-[#181614] font-mono text-[11px] font-bold uppercase tracking-wider cursor-pointer"
              >
                SAVE .TXT
              </button>
              <button
                type="button"
                onClick={() => setPage('status')}
                className="w-full py-2.5 px-4 bg-[#181614] hover:bg-[#332E28] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                CHECK STATUS →
              </button>
            </div>
          </div>
        </div>

        {/* 3-Column Bottom Guidance */}
        <div className="px-6 sm:px-12 py-7 space-y-5">
          {submittedResult.emailSentNeutral && (
            <div className="border border-[#181614] bg-[#F4EFE1] p-3.5 font-mono text-xs text-[#181614]">
              <strong>Neutral email sent:</strong> Your code was sent from &ldquo;Community Notice&rdquo; with subject &ldquo;Your inquiry reference&rdquo; — without mentioning abuse or SAGIP.
            </div>
          )}

          {!submittedResult.isRA9262Pathway && (
            <div className="border border-dashed border-[#7D756A] p-3.5 font-mono text-xs text-[#181614]">
              <strong>Non-RA 9262 guidance:</strong> The barangay desk recorded your report. You may also contact the Social Welfare Office (C/MSWDO), PNP Women &amp; Children Protection Desk, or Barangay Lupong Tagapamayapa.
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono text-xs text-[#181614] leading-relaxed">
            <p>
              <strong>What happens next.</strong> A desk officer reviews it. Staff are alerted if a report waits more than 24 hours.
            </p>
            <p>
              <strong>If you are in danger.</strong> Don&apos;t wait for the desk. Call 911.
            </p>
            <p>
              <strong>Leave no trace.</strong> Close this tab, or press Esc to leave right away.
            </p>
          </div>
        </div>
      </article>
    );
  }

  // =========================================================================
  // FORM S-2 · CONFIDENTIAL REPORT (Pages 1–4)
  // =========================================================================
  return (
    <article className="paper-sheet relative px-6 sm:px-12 py-8 sm:py-10">
      {/* Hidden Honeypot */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="sagip-hp">Leave empty</label>
        <input
          id="sagip-hp"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      {/* Form Header + Page X of 4 Blocks */}
      <header className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b-[1.5px] border-[#181614]">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C554B]">
            {settings.barangayName.toUpperCase()} · VAWC DESK
          </p>
          <h1 className="font-typewriter text-2xl sm:text-[28px] text-[#181614] leading-tight">
            FORM S-2 · CONFIDENTIAL REPORT
          </h1>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs text-[#181614]">
          <span className="tabular-nums">Page {step} of 4</span>
          <div className="flex items-center gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => (
              <span
                key={n}
                className={`w-6 h-3 border border-[#181614] ${
                  n <= step ? 'bg-[#181614]' : 'bg-transparent'
                }`}
              />
            ))}
          </div>
        </div>
      </header>

      {errorMsg && (
        <div
          role="alert"
          className="mt-5 border-[1.5px] border-[#C4251C] bg-[#F9E4E1] px-4 py-3 font-mono text-xs font-bold text-[#C4251C]"
        >
          {errorMsg}
        </div>
      )}

      {/* PAGE 1 OF 4: ITEMS 2.1, 2.2, 2.3 */}
      {step === 1 && (
        <div className="pt-6 space-y-7 relative">
          <div
            aria-hidden="true"
            className="hidden lg:block font-hand text-[#1E4D9B] text-base leading-tight absolute -left-24 top-4 w-14 text-right -rotate-6 select-none pointer-events-none"
          >
            you can skip any item
          </div>

          {/* Item 2.1 */}
          <section className="space-y-1.5">
            <p className="font-mono text-xs text-[#5C554B]">Item 2.1.</p>
            <h2 className="font-typewriter text-2xl text-[#181614]">
              Did this happen in {settings.barangayName}?
            </h2>
            <p className="font-mono text-xs text-[#5C554B] pb-2">
              If not, we will tell you which desk can help.
            </p>

            <div className="border-t border-[#7D756A] divide-y divide-[#7D756A]">
              {[
                { val: 'yes' as const, label: 'Yes, within this barangay', hint: '' },
                { val: 'no' as const, label: 'No, somewhere else', hint: '→ we refer you' },
                { val: 'unsure' as const, label: 'Not sure', hint: '' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => {
                    setWithinBarangay(opt.val);
                    setErrorMsg('');
                  }}
                  className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-[#F4EFE1]/70 cursor-pointer"
                >
                  <span className="flex items-center gap-3.5">
                    <PaperCheckboxBox checked={withinBarangay === opt.val} />
                    <span className="font-mono text-sm font-bold text-[#181614]">{opt.label}</span>
                  </span>
                  {opt.hint && (
                    <span className="font-mono text-xs text-[#5C554B]">{opt.hint}</span>
                  )}
                </button>
              ))}
            </div>

            {withinBarangay !== 'yes' && (
              <div className="mt-3 border-[1.5px] border-[#C4251C] bg-[#F9E4E1]/50 p-4 space-y-2 font-mono text-xs">
                <p className="font-bold text-[#C4251C]">
                  SAGIP currently serves {settings.barangayName} only.
                </p>
                <p className="text-[#181614]">
                  You can still call <strong>911</strong> or reach these nearby offices directly:
                </p>
                <ul className="space-y-1 text-[#181614]">
                  {supportContacts.slice(0, 3).map((sc) => (
                    <li key={sc.contactId}>
                      <strong>{sc.officeNameEn}:</strong> {sc.phone} ({sc.hoursEn})
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => setPage('contacts')}
                  className="underline underline-offset-4 font-bold text-[#181614] cursor-pointer"
                >
                  Open Directory D-1 →
                </button>
              </div>
            )}
          </section>

          {/* Item 2.2 */}
          <section className="space-y-1.5">
            <p className="font-mono text-xs text-[#5C554B]">Item 2.2.</p>
            <h2 className="font-typewriter text-2xl text-[#181614]">Who did it happen to?</h2>
            <div className="border-t border-[#7D756A] divide-y divide-[#7D756A] pt-1">
              <button
                type="button"
                onClick={() => setIsThirdParty(false)}
                className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-[#F4EFE1]/70 cursor-pointer"
              >
                <span className="flex items-center gap-3.5">
                  <PaperCheckboxBox checked={!isThirdParty} />
                  <span className="font-mono text-sm font-bold text-[#181614]">Me</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setIsThirdParty(true)}
                className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-[#F4EFE1]/70 cursor-pointer"
              >
                <span className="flex items-center gap-3.5">
                  <PaperCheckboxBox checked={isThirdParty} />
                  <span className="font-mono text-sm font-bold text-[#181614]">Someone else</span>
                </span>
                <span className="font-mono text-xs text-[#5C554B]">· third-party report</span>
              </button>
            </div>

            {isThirdParty && (
              <div className="pt-2">
                <label
                  htmlFor="rel-victim"
                  className="block font-mono text-[10px] uppercase tracking-wider text-[#5C554B] mb-1"
                >
                  YOUR RELATIONSHIP TO THE PERSON *
                </label>
                <select
                  id="rel-victim"
                  value={relationshipToVictim}
                  onChange={(e) => setRelationshipToVictim(e.target.value)}
                  className="w-full max-w-sm border-b border-[#181614] bg-transparent py-1.5 font-mono text-sm text-[#181614]"
                >
                  <option value="">Select relationship...</option>
                  <option value="Friend or neighbor">Friend or neighbor</option>
                  <option value="Family member">Family member</option>
                  <option value="Barangay health worker">Barangay health worker</option>
                  <option value="Teacher or school staff">Teacher or school staff</option>
                  <option value="Coworker">Coworker</option>
                  <option value="Other trusted person">Other trusted person</option>
                </select>
              </div>
            )}
          </section>

          {/* Item 2.3 */}
          <section className="space-y-1.5">
            <p className="font-mono text-xs text-[#5C554B]">Item 2.3.</p>
            <h2 className="font-typewriter text-2xl text-[#181614]">
              The person it happened to is...
            </h2>
            <p className="font-mono text-xs text-[#5C554B] pb-1">
              This decides which law and office applies.
            </p>
            <div className="border-t border-[#7D756A] divide-y divide-[#7D756A]">
              {[
                { val: 'Woman' as VictimType, label: 'A woman', hint: 'RA 9262' },
                { val: 'Child' as VictimType, label: 'A child, under 18', hint: 'RA 9262 · RA 7610' },
                { val: 'Other' as VictimType, label: 'Someone else', hint: '→ referral' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => {
                    setVictimType(opt.val);
                    if (opt.val !== 'Child') setChildMotherAbused(null);
                  }}
                  className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-[#F4EFE1]/70 cursor-pointer"
                >
                  <span className="flex items-center gap-3.5">
                    <PaperCheckboxBox checked={victimType === opt.val} />
                    <span className="font-mono text-sm font-bold text-[#181614]">{opt.label}</span>
                  </span>
                  <span className="font-mono text-xs text-[#5C554B]">{opt.hint}</span>
                </button>
              ))}
            </div>

            {victimType === 'Child' && (
              <div className="mt-3 border border-dashed border-[#7D756A] p-4 space-y-2.5 bg-[#F4EFE1]/60">
                <p className="font-mono text-xs font-bold text-[#181614]">
                  Is the child’s mother or female guardian also experiencing abuse? *
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    { val: 'yes' as const, label: 'Yes (RA 9262)' },
                    { val: 'no' as const, label: 'No (Non-RA 9262)' },
                    { val: 'unsure' as const, label: 'Not sure' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setChildMotherAbused(opt.val)}
                      className={`px-3 py-1.5 border font-mono text-xs font-bold cursor-pointer ${
                        childMotherAbused === opt.val
                          ? 'bg-[#181614] border-[#181614] text-[#FBF9F2]'
                          : 'bg-[#FBF9F2] border-[#181614] text-[#181614]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          <footer className="pt-5 border-t-[1.5px] border-[#181614] flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setPage('home')}
              className="font-mono text-xs underline underline-offset-4 text-[#4D473F] hover:text-[#181614] cursor-pointer"
            >
              ← Back to Form S-1
            </button>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => {
                  setWithinBarangay('yes');
                  setErrorMsg('');
                  setStep(2);
                }}
                className="font-mono text-xs underline underline-offset-4 text-[#4D473F] hover:text-[#181614] cursor-pointer"
              >
                Skip this page
              </button>
              <button
                type="button"
                onClick={() => {
                  if (validateStep1()) setStep(2);
                }}
                className="px-6 py-3 bg-[#181614] hover:bg-[#332E28] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                NEXT PAGE →
              </button>
            </div>
          </footer>
        </div>
      )}

      {/* PAGE 2 OF 4: ITEM 2.4 CONTACT & PRIVACY */}
      {step === 2 && (
        <div className="pt-6 space-y-6">
          <div className="relative flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="font-mono text-xs text-[#5C554B]">Item 2.4.</p>
              <h2 className="font-typewriter text-2xl sm:text-3xl text-[#181614]">
                How may the desk reach you?
              </h2>
              <p className="font-mono text-xs text-[#5C554B]">
                You can change this before you send, and withdraw it later under RA 10173.
              </p>
            </div>

            <CircularStamp
              mainLine="ANONYMOUS OK"
              subLines={['HINDI KAILANGAN', 'NG PANGALAN']}
              className="shrink-0 -mt-2 hidden sm:flex"
            />
          </div>

          <div className="border-t border-[#7D756A] divide-y divide-[#7D756A]">
            <button
              type="button"
              onClick={() => {
                setReportType('Anonymous');
                setErrorMsg('');
              }}
              className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#F4EFE1]/70 cursor-pointer"
            >
              <span className="flex items-center gap-3.5">
                <PaperCheckboxBox checked={reportType === 'Anonymous'} />
                <span className="font-mono text-sm font-bold text-[#181614]">
                  Do not contact me. Stay anonymous.
                </span>
              </span>
              <span className="font-mono text-xs text-[#5C554B] whitespace-nowrap">code only</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setReportType('Identified');
                setErrorMsg('');
              }}
              className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#F4EFE1]/70 cursor-pointer"
            >
              <span className="flex items-center gap-3.5">
                <PaperCheckboxBox checked={reportType === 'Identified'} />
                <span className="font-mono text-sm font-bold text-[#181614]">
                  You may contact me, safely
                </span>
              </span>
              <span className="font-mono text-xs text-[#5C554B] whitespace-nowrap">
                fill in below
              </span>
            </button>
          </div>

          {reportType === 'Anonymous' && (
            <div className="border border-dashed border-[#7D756A] bg-[#F4EFE1]/60 p-4 space-y-2.5 font-mono text-xs text-[#4D473F]">
              <p>
                No name or contact details will be collected. Direct follow-up and Barangay Protection Orders require an identified report, and private notebook entries cannot be attached anonymously.
              </p>
              <button
                type="button"
                onClick={() => setAnonUnderstood((v) => !v)}
                className="flex items-center gap-3 text-left text-[#181614] font-bold cursor-pointer"
              >
                <PaperCheckboxBox checked={anonUnderstood} />
                <span>I understand what staying anonymous means.</span>
              </button>
            </div>
          )}

          {/* Dashed Contact Box — always visible like Page 5 of proposal, active when Identified */}
          <div
            className={`border border-dashed p-5 space-y-5 transition-opacity ${
              reportType === 'Identified'
                ? 'border-[#181614] bg-[#FBF9F2] opacity-100'
                : 'border-[#BDB4A3] bg-[#FBF9F2]/50 opacity-55'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C554B]">
                ONLY IF YOU CHOSE &ldquo;YOU MAY CONTACT ME&rdquo;
              </p>
              {reportType === 'Identified' && (
                <div className="inline-flex border border-[#181614] text-[11px] font-mono">
                  {(['Phone', 'Email'] as ContactMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setContactType(m)}
                      className={`px-3 py-1 font-bold cursor-pointer ${
                        contactType === m
                          ? 'bg-[#181614] text-[#FBF9F2]'
                          : 'bg-transparent text-[#181614]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
              <div>
                <label
                  htmlFor="rep-name"
                  className="block font-mono text-[10px] uppercase tracking-wider text-[#5C554B]"
                >
                  NAME OR NICKNAME
                </label>
                <input
                  id="rep-name"
                  type="text"
                  disabled={reportType !== 'Identified'}
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="optional or full name"
                  className="w-full border-b border-[#7D756A] focus:border-[#181614] bg-transparent py-1.5 font-mono text-sm text-[#181614] placeholder:text-[#A39A8C] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rep-contact"
                  className="block font-mono text-[10px] uppercase tracking-wider text-[#5C554B]"
                >
                  SAFE {contactType === 'Email' ? 'EMAIL' : 'NUMBER'}
                </label>
                <input
                  id="rep-contact"
                  type={contactType === 'Email' ? 'email' : 'tel'}
                  disabled={reportType !== 'Identified'}
                  value={contactValue}
                  onChange={(e) => setContactValue(e.target.value)}
                  placeholder={
                    contactType === 'Email'
                      ? 'one that the other person cannot see'
                      : '09XX XXX XXXX (private phone)'
                  }
                  className="w-full border-b border-[#7D756A] focus:border-[#181614] bg-transparent py-1.5 font-mono text-sm text-[#181614] placeholder:text-[#A39A8C] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rep-safetime"
                  className="block font-mono text-[10px] uppercase tracking-wider text-[#5C554B]"
                >
                  SAFE TIME TO CALL
                </label>
                <input
                  id="rep-safetime"
                  type="text"
                  disabled={reportType !== 'Identified'}
                  value={safeContactTime}
                  onChange={(e) => setSafeContactTime(e.target.value)}
                  placeholder="e.g. weekdays after 6 PM"
                  className="w-full border-b border-[#7D756A] focus:border-[#181614] bg-transparent py-1.5 font-mono text-sm text-[#181614] placeholder:text-[#A39A8C] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rep-cover"
                  className="block font-mono text-[10px] uppercase tracking-wider text-[#5C554B]"
                >
                  IF SOMEONE ELSE ANSWERS, SAY
                </label>
                <input
                  id="rep-cover"
                  type="text"
                  disabled={reportType !== 'Identified'}
                  value={coverPhrase}
                  onChange={(e) => setCoverPhrase(e.target.value)}
                  placeholder='e.g. "a survey about the barangay"'
                  className="w-full border-b border-[#7D756A] focus:border-[#181614] bg-transparent py-1.5 font-mono text-sm text-[#181614] placeholder:text-[#A39A8C] focus:outline-none"
                />
              </div>
            </div>

            {reportType === 'Identified' && (
              <div className="pt-2 space-y-3 border-t border-[#DCD4C3]">
                <button
                  type="button"
                  onClick={() => setContactConsent((v) => !v)}
                  className="flex items-start gap-3 text-left font-mono text-xs text-[#181614] cursor-pointer"
                >
                  <PaperCheckboxBox checked={contactConsent} />
                  <span className="leading-relaxed">
                    I give permission for the VAWC desk to contact me safely. I can withdraw this consent anytime using my reference code (RA 10173).
                  </span>
                </button>

                {isThirdParty && (
                  <div className="pt-2 space-y-3">
                    <button
                      type="button"
                      onClick={() => setVictimContactConsent((v) => !v)}
                      className="flex items-start gap-3 text-left font-mono text-xs text-[#4D473F] cursor-pointer"
                    >
                      <PaperCheckboxBox checked={victimContactConsent} />
                      <span>
                        Optional: The victim also agreed to be contacted separately by the VAWC desk.
                      </span>
                    </button>

                    {victimContactConsent && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pl-9">
                        <input
                          type="text"
                          value={victimName}
                          onChange={(e) => setVictimName(e.target.value)}
                          placeholder="Victim name"
                          className="border-b border-[#7D756A] bg-transparent py-1 font-mono text-xs"
                        />
                        <div className="flex gap-2">
                          <select
                            value={victimContactType}
                            onChange={(e) => setVictimContactType(e.target.value as ContactMethod)}
                            className="border-b border-[#7D756A] bg-transparent py-1 font-mono text-xs"
                          >
                            <option value="Phone">Phone</option>
                            <option value="Email">Email</option>
                          </select>
                          <input
                            type="text"
                            value={victimContactValue}
                            onChange={(e) => setVictimContactValue(e.target.value)}
                            placeholder="Contact number / email"
                            className="flex-1 border-b border-[#7D756A] bg-transparent py-1 font-mono text-xs"
                          />
                        </div>
                        <input
                          type="text"
                          value={victimSafeContactTime}
                          onChange={(e) => setVictimSafeContactTime(e.target.value)}
                          placeholder="Victim safe time to call"
                          className="sm:col-span-2 border-b border-[#7D756A] bg-transparent py-1 font-mono text-xs"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <footer className="pt-5 border-t-[1.5px] border-[#181614] flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="font-mono text-xs underline underline-offset-4 text-[#181614] cursor-pointer"
            >
              ← Previous page
            </button>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => {
                  setReportType('Anonymous');
                  setAnonUnderstood(true);
                  setErrorMsg('');
                  setStep(3);
                }}
                className="font-mono text-xs underline underline-offset-4 text-[#4D473F] hover:text-[#181614] cursor-pointer"
              >
                Skip this page
              </button>
              <button
                type="button"
                onClick={() => {
                  if (validateStep2()) setStep(3);
                }}
                className="px-6 py-3 bg-[#181614] hover:bg-[#332E28] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                NEXT PAGE →
              </button>
            </div>
          </footer>
        </div>
      )}

      {/* PAGE 3 OF 4: ITEMS 2.5 - 2.9 RULED NOTEBOOK NARRATIVE */}
      {step === 3 && (
        <div className="pt-6 space-y-6">
          <section className="space-y-2">
            <p className="font-mono text-xs text-[#5C554B]">Item 2.5.</p>
            <h2 className="font-typewriter text-2xl sm:text-3xl text-[#181614]">
              In your own words, what happened?
            </h2>
            <p className="font-mono text-xs text-[#5C554B]">
              Share only what you are comfortable with. There is no wrong way to say it.
            </p>

            <div className="pt-1">
              <textarea
                rows={7}
                value={incidentDescription}
                onChange={(e) => setIncidentDescription(e.target.value)}
                placeholder="Write what happened in your own words..."
                className="w-full ruled-notebook border border-[#BDB4A3] pl-10 pr-4 pt-1 pb-2 font-hand text-[22px] text-[#1E4D9B] placeholder:text-[#989286] placeholder:font-mono placeholder:text-xs focus:outline-none focus:border-[#181614]"
              />
              <div className="flex items-center justify-between pt-1.5 font-mono text-[11px] text-[#5C554B]">
                <span>Draft kept only in this browser</span>
                <span className="tabular-nums">{wordCount} words</span>
              </div>
            </div>
          </section>

          {/* Items 2.6, 2.7, 2.8 underlined row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-1">
            <div>
              <label
                htmlFor="inc-when"
                className="block font-mono text-[10px] uppercase tracking-wider text-[#5C554B]"
              >
                ITEM 2.6 · WHEN (ROUGHLY)
              </label>
              <input
                id="inc-when"
                type="text"
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                placeholder="e.g. last night / it keeps happening"
                className="w-full border-b border-[#7D756A] focus:border-[#181614] bg-transparent py-1.5 font-hand text-xl text-[#1E4D9B] placeholder:font-mono placeholder:text-xs placeholder:text-[#989286] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="inc-where"
                className="block font-mono text-[10px] uppercase tracking-wider text-[#5C554B]"
              >
                ITEM 2.7 · WHERE (PUROK / LANDMARK)
              </label>
              <input
                id="inc-where"
                type="text"
                value={incidentLocation}
                onChange={(e) => setIncidentLocation(e.target.value)}
                placeholder="optional"
                className="w-full border-b border-[#7D756A] focus:border-[#181614] bg-transparent py-1.5 font-mono text-sm text-[#181614] placeholder:text-[#989286] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="inc-who"
                className="block font-mono text-[10px] uppercase tracking-wider text-[#5C554B]"
              >
                ITEM 2.8 · WHO DID IT
              </label>
              <input
                id="inc-who"
                type="text"
                value={offenderRelationship}
                onChange={(e) => setOffenderRelationship(e.target.value)}
                placeholder="e.g. partner, relative"
                className="w-full border-b border-[#7D756A] focus:border-[#181614] bg-transparent py-1.5 font-mono text-sm text-[#181614] placeholder:text-[#989286] focus:outline-none"
              />
            </div>
          </div>

          {/* Item 2.9 */}
          <section className="space-y-1.5 pt-2">
            <p className="font-mono text-xs text-[#5C554B]">Item 2.9.</p>
            <h2 className="font-typewriter text-2xl text-[#181614]">
              Are there children in the household?
            </h2>
            <div className="border-t border-[#7D756A] divide-y divide-[#7D756A]">
              {[
                { val: 'Yes' as const, label: 'Yes' },
                { val: 'No' as const, label: 'No' },
                { val: 'Skip' as const, label: 'I would rather not say' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setChildrenInvolved(opt.val)}
                  className="w-full py-3 flex items-center gap-3.5 text-left hover:bg-[#F4EFE1]/70 cursor-pointer"
                >
                  <PaperCheckboxBox checked={childrenInvolved === opt.val} />
                  <span className="font-mono text-sm font-bold text-[#181614]">{opt.label}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Optional Attach Notebook Entries Drawer */}
          {showAttachDrawer && (
            <div className="border border-dashed border-[#181614] bg-[#F4EFE1] p-4 space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between">
                <p className="font-bold uppercase">Attach private notebook entries</p>
                <button
                  type="button"
                  onClick={() => setShowAttachDrawer(false)}
                  className="underline cursor-pointer"
                >
                  Close
                </button>
              </div>
              {reportType === 'Anonymous' ? (
                <p className="text-[#5C554B]">
                  Notebook entries can only be attached to an identified report (Page 2).
                </p>
              ) : !notebookExists ? (
                <p className="text-[#5C554B]">
                  No encrypted notebook found on this device. You can create one in Notebook N-1.
                </p>
              ) : !unlockedLogEntries ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="password"
                    value={notebookPassphrase}
                    onChange={(e) => setNotebookPassphrase(e.target.value)}
                    placeholder="Notebook passphrase"
                    className="border-b border-[#181614] bg-transparent py-1 px-1 flex-1 min-w-[180px]"
                  />
                  <button
                    type="button"
                    onClick={handleUnlockNotebookForAttach}
                    className="px-3 py-1.5 bg-[#181614] text-[#FBF9F2] font-bold uppercase cursor-pointer"
                  >
                    Unlock
                  </button>
                  {logUnlockError && (
                    <p className="w-full text-[#C4251C] font-bold">{logUnlockError}</p>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {unlockedLogEntries.map((entry) => {
                    const checked = selectedLogIds.includes(entry.entryId);
                    return (
                      <button
                        key={entry.entryId}
                        type="button"
                        onClick={() =>
                          setSelectedLogIds((prev) =>
                            checked
                              ? prev.filter((id) => id !== entry.entryId)
                              : [...prev, entry.entryId]
                          )
                        }
                        className="w-full flex items-start gap-3 p-2 bg-[#FBF9F2] border border-[#BDB4A3] text-left cursor-pointer"
                      >
                        <PaperCheckboxBox checked={checked} />
                        <div>
                          <p className="font-bold">
                            {entry.entryDate}
                            {entry.place ? ` · ${entry.place}` : ''}
                          </p>
                          <p className="font-hand text-base text-[#1E4D9B]">{entry.description}</p>
                        </div>
                      </button>
                    );
                  })}
                  {selectedLogIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setLogAttachmentConsent((v) => !v)}
                      className="flex items-center gap-3 pt-2 text-left font-bold cursor-pointer"
                    >
                      <PaperCheckboxBox checked={logAttachmentConsent} />
                      <span>I consent to attach {selectedLogIds.length} selected notebook entries.</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <footer className="pt-5 border-t-[1.5px] border-[#181614] flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="font-mono text-xs underline underline-offset-4 text-[#181614] cursor-pointer"
            >
              ← Previous page
            </button>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => setShowAttachDrawer((v) => !v)}
                className="font-mono text-xs underline underline-offset-4 text-[#181614] cursor-pointer"
              >
                Attach notebook entries
                {selectedLogIds.length > 0 ? ` (${selectedLogIds.length})` : ''}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (validateStep3()) setStep(4);
                }}
                className="px-6 py-3 bg-[#181614] hover:bg-[#332E28] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                NEXT PAGE →
              </button>
            </div>
          </footer>
        </div>
      )}

      {/* PAGE 4 OF 4: ITEM 2.10 REVIEW & SEND */}
      {step === 4 && (
        <div className="pt-6 space-y-6">
          <div className="space-y-1">
            <p className="font-mono text-xs text-[#5C554B]">Item 2.10.</p>
            <h2 className="font-typewriter text-2xl sm:text-3xl text-[#181614]">
              Please check your report before you send it.
            </h2>
            <p className="font-mono text-xs text-[#5C554B]">Nothing has been sent yet.</p>
          </div>

          <div className="border-t border-[#181614] divide-y divide-[#7D756A] font-mono text-xs sm:text-sm">
            {[
              {
                label: 'WHERE',
                value: `Within ${settings.barangayName}`,
                editStep: 1 as const,
              },
              {
                label: 'ABOUT',
                value: `${victimType === 'Woman' ? 'A woman' : victimType === 'Child' ? 'A child, under 18' : 'Someone else'} (${isThirdParty ? `third-party · ${relationshipToVictim || 'concerned person'}` : 'me'})`,
                editStep: 1 as const,
              },
              {
                label: 'CONTACT',
                value:
                  reportType === 'Anonymous'
                    ? 'Anonymous · no contact'
                    : `${reporterName} · ${contactType}: ${contactValue} (Safe time: ${safeContactTime})`,
                editStep: 2 as const,
              },
              {
                label: 'WHAT HAPPENED',
                value: `“${incidentDescription.trim()}”`,
                editStep: 3 as const,
              },
              {
                label: 'WHEN',
                value: incidentDate.trim() || 'Not specified',
                editStep: 3 as const,
              },
              {
                label: 'CHILDREN AT HOME',
                value: childrenInvolved === 'Skip' ? 'Would rather not say' : childrenInvolved,
                editStep: 3 as const,
              },
            ].map((row) => (
              <div
                key={row.label}
                className="py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-baseline"
              >
                <span className="sm:col-span-3 text-[10px] uppercase tracking-wider text-[#5C554B]">
                  {row.label}
                </span>
                <span className="sm:col-span-8 font-bold text-[#181614] break-words">
                  {row.value}
                </span>
                <div className="sm:col-span-1 sm:text-right">
                  <button
                    type="button"
                    onClick={() => setStep(row.editStep)}
                    className="text-xs underline underline-offset-4 text-[#4D473F] hover:text-[#181614] cursor-pointer"
                  >
                    change
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Signature / Readiness Line */}
          <div className="pt-4 grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
            <p className="md:col-span-7 font-mono text-xs text-[#181614] leading-relaxed">
              By sending, you ask the {settings.receivingOfficeName} to review this report. Your information is protected under <strong>RA 10173</strong>, the Data Privacy Act.
            </p>
            <div className="md:col-span-5 space-y-1">
              <p className="font-hand text-2xl text-[#1E4D9B] border-b border-[#181614] pb-0.5 pl-1">
                – handa na ako
              </p>
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#5C554B]">
                NO SIGNATURE NEEDED · &ldquo;I&apos;M READY&rdquo;
              </p>
            </div>
          </div>

          <footer className="pt-5 border-t-[1.5px] border-[#181614] flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="font-mono text-xs underline underline-offset-4 text-[#181614] cursor-pointer"
            >
              ← Previous page
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="px-7 py-3.5 bg-[#181614] hover:bg-[#332E28] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              SEND TO THE DESK →
            </button>
          </footer>
        </div>
      )}
    </article>
  );
}
