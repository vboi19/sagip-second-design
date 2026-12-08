import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  AbuseTypeName,
  AttachedLogSnapshot,
  AuditAction,
  AuditLogEntry,
  CaseNote,
  CaseRecord,
  CaseStatus,
  CaseStatusHistoryEntry,
  ConsentRecord,
  ContactMethod,
  Language,
  MfaMethod,
  PublicPage,
  ReportRecord,
  ReportType,
  StaffUser,
  SupportContact,
  SystemSettings,
  UrgencyLevel,
  UserRole,
  VictimType,
} from '../types/sagip';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_CASES,
  INITIAL_CONSENTS,
  INITIAL_NOTES,
  INITIAL_REPORTS,
  INITIAL_STAFF_USERS,
  INITIAL_STATUS_HISTORY,
  INITIAL_SUPPORT_CONTACTS,
  INITIAL_SETTINGS,
} from '../data/seedData';
import { generateReferenceCode, generateUuid, wipeEncryptedNotebook } from '../utils/crypto';

export interface SubmitReportPayload {
  submissionToken: string;
  honeypot?: string;
  victimType: VictimType;
  childMotherAbused?: boolean;
  withinBarangay: boolean;
  isThirdParty: boolean;
  relationshipToVictim?: string;
  reportType: ReportType;
  reporterName?: string;
  contactType?: ContactMethod;
  contactValue?: string;
  safeContactTime?: string;
  contactConsent: boolean;
  victimContactConsent?: boolean;
  victimName?: string;
  victimContactType?: ContactMethod;
  victimContactValue?: string;
  victimSafeContactTime?: string;
  attachedLogEntries?: AttachedLogSnapshot[];
  logAttachmentConsent?: boolean;
  incidentDate?: string;
  incidentLocation?: string;
  incidentDescription: string;
  offenderRelationship?: string;
  childrenInvolved?: 'Yes' | 'No' | 'Skip';
}

export interface SubmitReportResult {
  ok: boolean;
  error?: string;
  referenceCode?: string;
  isRA9262Pathway?: boolean;
  receivingOffice?: string;
  emailSentNeutral?: boolean;
}

export interface CaseAlert {
  caseId: string;
  caseNumber: string;
  reason: string;
}

interface StatusLookupResult {
  found: boolean;
  throttled?: boolean;
  delaySeconds?: number;
  status?: CaseStatus;
  receivingOffice?: string;
  canWithdrawConsent?: boolean;
  consentWithdrawnAt?: string;
  isIdentified?: boolean;
  contactType?: ContactMethod;
}

interface SagipContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  page: PublicPage;
  setPage: (page: PublicPage) => void;
  privacyAcknowledged: boolean;
  acknowledgePrivacy: () => void;
  safetyTipDismissed: boolean;
  dismissSafetyTip: () => void;
  isExited: boolean;
  triggerQuickExit: (alsoDeleteLog: boolean) => void;
  resetFromExit: () => void;

  // Data
  settings: SystemSettings;
  supportContacts: SupportContact[];
  staffUsers: StaffUser[];
  reports: ReportRecord[];
  cases: CaseRecord[];
  consents: ConsentRecord[];
  notes: CaseNote[];
  statusHistory: CaseStatusHistoryEntry[];
  auditLogs: AuditLogEntry[];
  alerts: CaseAlert[];

  // Staff Session
  currentUser: StaffUser | null;
  pendingMfaUser: StaffUser | null;
  sessionExpiredReason: string | null;
  clearSessionExpired: () => void;
  simulateSessionTimeout: () => void;
  staffAuthStep1: (email: string, password: string) => { ok: boolean; error?: string };
  staffAuthStep2: (code: string) => { ok: boolean; error?: string };
  enrollPendingAuthenticator: (code: string) => { ok: boolean; error?: string };
  requestPasswordReset: (email: string) => { ok: boolean };
  resetPasswordWithToken: (token: string, newPassword: string) => { ok: boolean; error?: string };
  quickDemoStaffLogin: (email: string) => void;
  cancelPendingMfa: () => void;
  logoutStaff: (reason?: string) => void;

  // Reporter Actions
  submitReport: (payload: SubmitReportPayload) => SubmitReportResult;
  lookupStatus: (code: string) => StatusLookupResult;
  withdrawContactConsent: (code: string) => { ok: boolean; withdrawnAt?: string; error?: string };

  // Desk Officer Actions
  recordCaseView: (caseId: string) => void;
  updateCaseTriage: (
    caseId: string,
    urgency: UrgencyLevel,
    abuseTypes: AbuseTypeName[]
  ) => { ok: boolean; error?: string };
  saveCaseAssessment: (
    caseId: string,
    payload: {
      outcome: string;
      pathway: string;
      urgency: UrgencyLevel;
      abuseTypes: AbuseTypeName[];
      notes: string;
    }
  ) => { ok: boolean; error?: string };
  recordCaseReferral: (
    caseId: string,
    payload: {
      outsideOffice: string;
      referralDate: string;
      purpose: string;
      referenceOrOfficer?: string;
      notes?: string;
    }
  ) => { ok: boolean; error?: string };
  recordCaseBpo: (
    caseId: string,
    payload: {
      bpoReference: string;
      issuedBy: string;
      dateIssued: string;
      effectiveUntil?: string;
      notes?: string;
    }
  ) => { ok: boolean; error?: string };
  updateCaseStatus: (
    caseId: string,
    newStatus: CaseStatus,
    reason?: string,
    assignOfficerId?: string
  ) => { ok: boolean; error?: string };
  assignCase: (caseId: string, officerId: string | undefined) => { ok: boolean; error?: string };
  addCaseNote: (caseId: string, noteText: string) => { ok: boolean; error?: string };
  flagConflictOfInterest: (caseId: string) => { ok: boolean; error?: string };

  // Admin Actions
  createStaffAccount: (
    fullName: string,
    email: string,
    role: UserRole,
    mfaMethod: MfaMethod
  ) => { ok: boolean; setupLink?: string; error?: string };
  completeStaffSetup: (token: string) => { ok: boolean; error?: string };
  revokeStaffInvite: (userId: string) => { ok: boolean; error?: string };
  toggleStaffActive: (userId: string) => { ok: boolean; error?: string };
  sendStaffResetLink: (userId: string) => { ok: boolean; setupLink?: string; error?: string };
  saveSupportContact: (contact: Omit<SupportContact, 'updatedAt' | 'contactId'> & { contactId?: string }) => void;
  updateSystemSettings: (newSettings: SystemSettings) => void;
  attemptAdminCaseAccess: (caseNumber: string) => { ok: false; error: string };
}

const SagipContext = createContext<SagipContextValue | null>(null);

const ALLOWED_STATUS_TRANSITIONS: Record<CaseStatus, CaseStatus[]> = {
  Received: ['Under Assessment'],
  'Under Assessment': ['Referred', 'BPO Issued', 'Closed'],
  Referred: ['BPO Issued', 'Closed'],
  'BPO Issued': ['Referred', 'Closed'],
  Closed: ['Under Assessment'], // Reopen requires recorded reason
};

export function SagipProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>('en');
  const [page, setPage] = useState<PublicPage>('home');
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState<boolean>(false);
  const [safetyTipDismissed, setSafetyTipDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sagip_safety_tip_seen') === '1';
    } catch {
      return false;
    }
  });
  const [isExited, setIsExited] = useState<boolean>(false);

  const [settings, setSettings] = useState<SystemSettings>(INITIAL_SETTINGS);
  const [supportContacts, setSupportContacts] = useState<SupportContact[]>(INITIAL_SUPPORT_CONTACTS);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>(INITIAL_STAFF_USERS);
  const [reports, setReports] = useState<ReportRecord[]>(INITIAL_REPORTS);
  const [cases, setCases] = useState<CaseRecord[]>(INITIAL_CASES);
  const [consents, setConsents] = useState<ConsentRecord[]>(INITIAL_CONSENTS);
  const [notes, setNotes] = useState<CaseNote[]>(INITIAL_NOTES);
  const [statusHistory, setStatusHistory] = useState<CaseStatusHistoryEntry[]>(INITIAL_STATUS_HISTORY);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);

  const [currentUser, setCurrentUser] = useState<StaffUser | null>(null);
  const [pendingMfaUser, setPendingMfaUser] = useState<StaffUser | null>(null);
  const [sessionExpiredReason, setSessionExpiredReason] = useState<string | null>(null);
  const [failedLookupCount, setFailedLookupCount] = useState<number>(0);

  const appendAudit = useCallback(
    (entry: Omit<AuditLogEntry, 'logId' | 'createdAt'>) => {
      setAuditLogs((prev) => [
        {
          ...entry,
          logId: generateUuid(),
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    },
    []
  );

  // Staff 15-minute inactivity timeout (SA-010, AC-030)
  useEffect(() => {
    if (!currentUser) return;
    let timeoutId: ReturnType<typeof setTimeout>;
    const timeoutMs = (settings.sessionTimeoutMinutes || 15) * 60 * 1000;

    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        appendAudit({
          actorType: 'User',
          userId: currentUser.userId,
          userName: currentUser.fullName,
          action: 'Logout',
          recordType: 'Session',
          recordId: currentUser.userId,
          newValue: 'Inactivity timeout',
        });
        setCurrentUser(null);
        setSessionExpiredReason('Your session ended after inactivity to protect case privacy.');
        setPage('staff-login');
      }, timeoutMs);
    };

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      clearTimeout(timeoutId);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [currentUser, settings.sessionTimeoutMinutes, appendAudit]);

  const clearSessionExpired = useCallback(() => {
    setSessionExpiredReason(null);
  }, []);

  const simulateSessionTimeout = useCallback(() => {
    if (currentUser) {
      appendAudit({
        actorType: 'User',
        userId: currentUser.userId,
        userName: currentUser.fullName,
        action: 'Logout',
        recordType: 'Session',
        recordId: currentUser.userId,
        newValue: 'Inactivity timeout',
      });
    }
    setCurrentUser(null);
    setPendingMfaUser(null);
    setSessionExpiredReason('Your session ended after inactivity to protect case privacy.');
    setPage('staff-login');
  }, [currentUser, appendAudit]);

  // Keep currentUser synced with deactivation (CM-009, Fallback behavior)
  useEffect(() => {
    if (!currentUser) return;
    const latest = staffUsers.find((u) => u.userId === currentUser.userId);
    if (!latest || latest.status !== 'Active') {
      setCurrentUser(null);
      setPage('staff-login');
    }
  }, [staffUsers, currentUser]);

  const dismissSafetyTip = useCallback(() => {
    setSafetyTipDismissed(true);
    try {
      localStorage.setItem('sagip_safety_tip_seen', '1');
    } catch {
      // ignore
    }
  }, []);

  const acknowledgePrivacy = useCallback(() => {
    setPrivacyAcknowledged(true);
  }, []);

  const triggerQuickExit = useCallback((alsoDeleteLog: boolean) => {
    try {
      sessionStorage.clear();
    } catch {
      // ignore
    }
    if (alsoDeleteLog) {
      wipeEncryptedNotebook();
    }
    setCurrentUser(null);
    setPendingMfaUser(null);
    setPrivacyAcknowledged(false);
    setIsExited(true);
    try {
      window.history.replaceState(null, 'Weather & Community Almanac', '#bulletin');
    } catch {
      // ignore
    }
  }, []);

  const resetFromExit = useCallback(() => {
    setIsExited(false);
    setPage('home');
  }, []);

  // Compute hourly dashboard alerts (CM-005)
  const alerts: CaseAlert[] = React.useMemo(() => {
    const thresholdMs = (settings.alertThresholdHours || 24) * 60 * 60 * 1000;
    const now = Date.now();
    const list: CaseAlert[] = [];

    for (const c of cases) {
      if (c.status === 'Closed') continue;
      const ageMs = now - new Date(c.createdAt).getTime();
      const inactiveMs = now - new Date(c.lastActivityAt).getTime();

      if (c.urgency === 'High' && (!c.assignedOfficerId || inactiveMs >= thresholdMs)) {
        list.push({
          caseId: c.caseId,
          caseNumber: c.caseNumber,
          reason: !c.assignedOfficerId
            ? 'High urgency case is unassigned'
            : `High urgency case inactive for ${settings.alertThresholdHours}h+`,
        });
      } else if (!c.urgency && ageMs >= thresholdMs) {
        list.push({
          caseId: c.caseId,
          caseNumber: c.caseNumber,
          reason: `No urgency assigned after ${settings.alertThresholdHours} hours`,
        });
      }
    }
    return list;
  }, [cases, settings.alertThresholdHours]);

  // Reporter submission (RR-001 to RR-014)
  const submitReport = useCallback(
    (payload: SubmitReportPayload): SubmitReportResult => {
      if (payload.honeypot && payload.honeypot.trim().length > 0) {
        return { ok: false, error: 'Please wait and try again.' };
      }

      // Duplicate SubmissionToken guard (AC-032)
      const existing = reports.find((r) => r.submissionToken === payload.submissionToken);
      if (existing) {
        return {
          ok: true,
          referenceCode: existing.referenceCode,
          isRA9262Pathway: existing.isRA9262Pathway,
          receivingOffice: settings.receivingOfficeName,
          emailSentNeutral:
            existing.reportType === 'Identified' && existing.contactType === 'Email',
        };
      }

      if (!payload.withinBarangay) {
        return {
          ok: false,
          error: 'SAGIP currently serves one barangay only.',
        };
      }

      if (!payload.incidentDescription.trim()) {
        return { ok: false, error: 'Please fill in all required fields.' };
      }

      if (payload.isThirdParty && !payload.relationshipToVictim) {
        return { ok: false, error: 'Please tell us how you know the victim.' };
      }

      if (payload.reportType === 'Identified') {
        if (!payload.contactConsent) {
          return { ok: false, error: 'We need your permission to contact you.' };
        }
        if (!payload.reporterName?.trim() || !payload.contactType || !payload.contactValue?.trim() || !payload.safeContactTime?.trim()) {
          return { ok: false, error: 'Please fill in all required fields.' };
        }
      }

      const isRA9262Pathway =
        payload.victimType === 'Woman' ||
        (payload.victimType === 'Child' && payload.childMotherAbused === true);

      const now = new Date().toISOString();
      const reportId = generateUuid();
      const caseId = generateUuid();
      const referenceCode = generateReferenceCode();
      const nextNum = 41 + cases.length;
      const caseNumber = `C-026-${String(nextNum).padStart(3, '0')}`;

      const isAnon = payload.reportType === 'Anonymous';

      const newReport: ReportRecord = {
        reportId,
        referenceCode,
        submissionToken: payload.submissionToken,
        reportType: payload.reportType,
        isThirdParty: payload.isThirdParty,
        victimType: payload.victimType,
        childMotherAbused: payload.childMotherAbused,
        isRA9262Pathway,
        incidentDate: payload.incidentDate || undefined,
        incidentDescription: payload.incidentDescription.trim(),
        incidentLocation: payload.incidentLocation?.trim() || undefined,
        offenderRelationship: payload.offenderRelationship || undefined,
        childrenInvolved: payload.childrenInvolved || 'Skip',
        // Business rule: Anonymous reports strip all identity/contact/log fields
        reporterName: isAnon ? undefined : payload.reporterName?.trim(),
        contactType: isAnon ? undefined : payload.contactType,
        contactValue: isAnon ? undefined : payload.contactValue?.trim(),
        safeContactTime: isAnon ? undefined : payload.safeContactTime?.trim(),
        relationshipToVictim: payload.isThirdParty ? payload.relationshipToVictim : undefined,
        victimName: !isAnon && payload.isThirdParty && payload.victimContactConsent ? payload.victimName?.trim() : undefined,
        victimContactType: !isAnon && payload.isThirdParty && payload.victimContactConsent ? payload.victimContactType : undefined,
        victimContactValue: !isAnon && payload.isThirdParty && payload.victimContactConsent ? payload.victimContactValue?.trim() : undefined,
        victimSafeContactTime: !isAnon && payload.isThirdParty && payload.victimContactConsent ? payload.victimSafeContactTime?.trim() : undefined,
        attachedLogEntries:
          !isAnon && payload.logAttachmentConsent && payload.attachedLogEntries?.length
            ? payload.attachedLogEntries
            : undefined,
        submittedAt: now,
      };

      const newConsents: ConsentRecord[] = [];
      if (!isAnon) {
        newConsents.push({
          consentId: generateUuid(),
          reportId,
          consentType: 'Contact',
          granted: true,
          decidedAt: now,
          wordingVersion: 'v1.0',
        });
        if (payload.isThirdParty && payload.victimContactConsent) {
          newConsents.push({
            consentId: generateUuid(),
            reportId,
            consentType: 'VictimContact',
            granted: true,
            decidedAt: now,
            wordingVersion: 'v1.0',
          });
        }
        if (payload.logAttachmentConsent && payload.attachedLogEntries?.length) {
          newConsents.push({
            consentId: generateUuid(),
            reportId,
            consentType: 'LogAttachment',
            granted: true,
            decidedAt: now,
            wordingVersion: 'v1.0',
          });
        }
      }

      const newCase: CaseRecord = {
        caseId,
        caseNumber,
        reportId,
        assignedOfficerId: undefined,
        urgency: undefined, // Never auto-assigned (CM-002)
        abuseTypes: [],
        status: 'Received',
        conflictFlaggedByIds: [],
        lastActivityAt: now,
        createdAt: now,
      };

      const initialHist: CaseStatusHistoryEntry = {
        historyId: generateUuid(),
        caseId,
        toStatus: 'Received',
        changedAt: now,
      };

      setReports((prev) => [newReport, ...prev]);
      if (newConsents.length) {
        setConsents((prev) => [...newConsents, ...prev]);
      }
      setCases((prev) => [newCase, ...prev]);
      setStatusHistory((prev) => [initialHist, ...prev]);
      appendAudit({
        actorType: 'Reporter',
        action: 'Create',
        recordType: 'Report',
        recordId: caseNumber,
      });

      return {
        ok: true,
        referenceCode,
        isRA9262Pathway,
        receivingOffice: settings.receivingOfficeName,
        emailSentNeutral: !isAnon && payload.contactType === 'Email',
      };
    },
    [reports, cases.length, settings.receivingOfficeName, appendAudit]
  );

  const lookupStatus = useCallback(
    (code: string): StatusLookupResult => {
      const normalized = code.trim().toUpperCase();
      const foundReport = reports.find((r) => r.referenceCode.toUpperCase() === normalized);
      if (!foundReport) {
        const nextCount = failedLookupCount + 1;
        setFailedLookupCount(nextCount);
        if (nextCount >= 5) {
          return {
            found: false,
            throttled: true,
            delaySeconds: Math.min(30, (nextCount - 4) * 5),
          };
        }
        return { found: false };
      }

      setFailedLookupCount(0);
      const linkedCase = cases.find((c) => c.reportId === foundReport.reportId);
      const contactConsent = consents.find(
        (cn) => cn.reportId === foundReport.reportId && cn.consentType === 'Contact'
      );

      return {
        found: true,
        status: linkedCase?.status || 'Received',
        receivingOffice: settings.receivingOfficeName,
        isIdentified: foundReport.reportType === 'Identified',
        contactType: foundReport.contactType,
        canWithdrawConsent: Boolean(contactConsent && contactConsent.granted && !contactConsent.withdrawnAt),
        consentWithdrawnAt: contactConsent?.withdrawnAt,
      };
    },
    [reports, cases, consents, failedLookupCount, settings.receivingOfficeName]
  );

  const withdrawContactConsent = useCallback(
    (code: string) => {
      const normalized = code.trim().toUpperCase();
      const foundReport = reports.find((r) => r.referenceCode.toUpperCase() === normalized);
      if (!foundReport) {
        return { ok: false, error: 'Code not found.' };
      }
      const linkedCase = cases.find((c) => c.reportId === foundReport.reportId);
      const now = new Date().toISOString();

      setConsents((prev) =>
        prev.map((cn) =>
          cn.reportId === foundReport.reportId &&
          (cn.consentType === 'Contact' || cn.consentType === 'VictimContact')
            ? { ...cn, withdrawnAt: now }
            : cn
        )
      );

      appendAudit({
        actorType: 'Reporter',
        action: 'ConsentWithdrawn',
        recordType: 'ConsentRecord',
        recordId: linkedCase?.caseNumber || foundReport.reportId,
        oldValue: 'Granted',
        newValue: 'Withdrawn',
      });

      return { ok: true, withdrawnAt: now };
    },
    [reports, cases, appendAudit]
  );

  // Staff Authentication (2-step mandatory)
  const staffAuthStep1 = useCallback(
    (email: string, _password: string) => {
      const normalized = email.trim().toLowerCase();
      const user = staffUsers.find((u) => u.email.toLowerCase() === normalized);

      if (!user) {
        appendAudit({
          actorType: 'System',
          action: 'LoginFailed',
          recordType: 'User',
          recordId: normalized,
        });
        return { ok: false, error: 'Invalid credentials. Please check your email and password.' };
      }

      if (user.status !== 'Active') {
        return {
          ok: false,
          error:
            user.status === 'Pending'
              ? 'This account is pending setup via its one-time link.'
              : 'This account has been deactivated. Contact your administrator.',
        };
      }

      if (user.lockoutUntil && new Date(user.lockoutUntil).getTime() > Date.now()) {
        return {
          ok: false,
          error: 'Account temporarily locked. Please try again later.',
        };
      }

      if (_password.trim().length < 6) {
        const nextFails = user.failedLoginCount + 1;
        const lockedUntil =
          nextFails >= 5 ? new Date(Date.now() + 5 * 60 * 1000).toISOString() : undefined;

        setStaffUsers((prev) =>
          prev.map((u) =>
            u.userId === user.userId
              ? { ...u, failedLoginCount: nextFails, lockoutUntil: lockedUntil }
              : u
          )
        );
        appendAudit({
          actorType: 'User',
          userId: user.userId,
          userName: user.fullName,
          action: 'LoginFailed',
          recordType: 'User',
          recordId: user.userId,
          newValue: lockedUntil ? 'Locked' : `Attempt ${nextFails}`,
        });

        return {
          ok: false,
          error: lockedUntil
            ? 'Account temporarily locked. Please try again later.'
            : 'Invalid credentials. Please try again.',
        };
      }

      setPendingMfaUser(user);
      return { ok: true };
    },
    [staffUsers, appendAudit]
  );

  const staffAuthStep2 = useCallback(
    (code: string) => {
      if (!pendingMfaUser) {
        return { ok: false, error: 'Sign-in session expired. Start again.' };
      }
      if (!/^\d{6}$/.test(code.trim())) {
        return { ok: false, error: 'Please enter the 6-digit verification code.' };
      }

      const now = new Date().toISOString();
      const updatedUser: StaffUser = {
        ...pendingMfaUser,
        failedLoginCount: 0,
        lockoutUntil: undefined,
        lastLoginAt: now,
      };
      setStaffUsers((prev) =>
        prev.map((u) => (u.userId === pendingMfaUser.userId ? updatedUser : u))
      );
      setCurrentUser(updatedUser);
      setPendingMfaUser(null);

      appendAudit({
        actorType: 'User',
        userId: updatedUser.userId,
        userName: updatedUser.fullName,
        action: 'Login',
        recordType: 'Session',
        recordId: updatedUser.userId,
      });

      return { ok: true };
    },
    [pendingMfaUser, appendAudit]
  );

  const cancelPendingMfa = useCallback(() => {
    setPendingMfaUser(null);
  }, []);

  const enrollPendingAuthenticator = useCallback(
    (code: string) => {
      if (!/^\d{6}$/.test(code.trim())) {
        return { ok: false, error: 'Please enter the 6-digit code from your authenticator app.' };
      }
      if (pendingMfaUser) {
        const now = new Date().toISOString();
        const updated: StaffUser = {
          ...pendingMfaUser,
          mfaMethod: 'Authenticator',
          status: 'Active',
          requiresEnrollment: false,
          lastLoginAt: now,
        };
        setStaffUsers((prev) =>
          prev.map((u) => (u.userId === pendingMfaUser.userId ? updated : u))
        );
        setCurrentUser(updated);
        setPendingMfaUser(null);
        appendAudit({
          actorType: 'User',
          userId: updated.userId,
          userName: updated.fullName,
          action: 'Login',
          recordType: 'Session',
          recordId: updated.userId,
          newValue: 'Authenticator enrolled',
        });
      }
      return { ok: true };
    },
    [pendingMfaUser, appendAudit]
  );

  const requestPasswordReset = useCallback(
    (email: string) => {
      const normalized = email.trim().toLowerCase();
      const matched = staffUsers.find((u) => u.email.toLowerCase() === normalized);
      if (matched) {
        const token = generateReferenceCode();
        setStaffUsers((prev) =>
          prev.map((u) =>
            u.userId === matched.userId
              ? {
                  ...u,
                  setupToken: token,
                  setupTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
                }
              : u
          )
        );
        appendAudit({
          actorType: 'System',
          userId: matched.userId,
          userName: matched.fullName,
          action: 'PasswordReset',
          recordType: 'StaffAccount',
          recordId: matched.userId,
          newValue: 'Self-service reset link requested',
        });
      }
      return { ok: true };
    },
    [staffUsers, appendAudit]
  );

  const resetPasswordWithToken = useCallback(
    (token: string, newPassword: string) => {
      const cleaned = token.trim();
      if (!cleaned || cleaned.toUpperCase() === 'EXPIRED') {
        return {
          ok: false,
          error: 'This single-use reset link has expired or has already been used.',
        };
      }
      if (newPassword.trim().length < 8) {
        return {
          ok: false,
          error: 'Please choose a password of at least 8 characters.',
        };
      }
      const matched = staffUsers.find((u) => u.setupToken === cleaned);
      if (matched) {
        if (
          matched.setupTokenExpiresAt &&
          new Date(matched.setupTokenExpiresAt).getTime() < Date.now()
        ) {
          return {
            ok: false,
            error: 'This single-use reset link has expired or has already been used.',
          };
        }
        setStaffUsers((prev) =>
          prev.map((u) =>
            u.userId === matched.userId
              ? {
                  ...u,
                  status: 'Active',
                  failedLoginCount: 0,
                  lockoutUntil: undefined,
                  setupToken: undefined,
                  setupTokenExpiresAt: undefined,
                }
              : u
          )
        );
        appendAudit({
          actorType: 'User',
          userId: matched.userId,
          userName: matched.fullName,
          action: 'PasswordReset',
          recordType: 'StaffAccount',
          recordId: matched.userId,
          newValue: 'Password updated',
        });
      }
      return { ok: true };
    },
    [staffUsers, appendAudit]
  );

  const quickDemoStaffLogin = useCallback(
    (email: string) => {
      const normalized = email.trim().toLowerCase();
      const user = staffUsers.find((u) => u.email.toLowerCase() === normalized);
      if (!user || user.status !== 'Active') {
        return;
      }

      const now = new Date().toISOString();
      const updatedUser: StaffUser = {
        ...user,
        failedLoginCount: 0,
        lockoutUntil: undefined,
        lastLoginAt: now,
      };
      setStaffUsers((prev) =>
        prev.map((u) => (u.userId === user.userId ? updatedUser : u))
      );
      setSessionExpiredReason(null);
      setCurrentUser(updatedUser);
      setPendingMfaUser(null);

      appendAudit({
        actorType: 'User',
        userId: updatedUser.userId,
        userName: updatedUser.fullName,
        action: 'Login',
        recordType: 'Session',
        recordId: updatedUser.userId,
        newValue: 'Demo Quick Sign-In',
      });
    },
    [staffUsers, appendAudit]
  );

  const logoutStaff = useCallback(
    (reason?: string) => {
      if (currentUser) {
        appendAudit({
          actorType: 'User',
          userId: currentUser.userId,
          userName: currentUser.fullName,
          action: 'Logout',
          recordType: 'Session',
          recordId: currentUser.userId,
          newValue: reason,
        });
      }
      setCurrentUser(null);
      setPendingMfaUser(null);
      setSessionExpiredReason(null);
      setPage('home');
    },
    [currentUser, appendAudit]
  );

  // Desk Officer Actions
  const recordCaseView = useCallback(
    (caseId: string) => {
      if (!currentUser || currentUser.role !== 'DeskOfficer') return;
      const target = cases.find((c) => c.caseId === caseId);
      if (!target) return;
      appendAudit({
        actorType: 'User',
        userId: currentUser.userId,
        userName: currentUser.fullName,
        action: 'View',
        recordType: 'Case',
        recordId: target.caseNumber,
      });
    },
    [currentUser, cases, appendAudit]
  );

  const updateCaseTriage = useCallback(
    (caseId: string, urgency: UrgencyLevel, abuseTypes: AbuseTypeName[]) => {
      if (!currentUser || currentUser.role !== 'DeskOfficer') {
        return { ok: false, error: 'Unauthorized action.' };
      }
      const target = cases.find((c) => c.caseId === caseId);
      if (!target) return { ok: false, error: 'Case not found.' };

      const now = new Date().toISOString();
      const oldUrgency = target.urgency || 'Not set';
      const oldTypes = target.abuseTypes.length ? target.abuseTypes.join(', ') : 'None';
      const newTypes = abuseTypes.length ? abuseTypes.join(', ') : 'None';

      setCases((prev) =>
        prev.map((c) =>
          c.caseId === caseId
            ? { ...c, urgency, abuseTypes, lastActivityAt: now }
            : c
        )
      );

      if (oldUrgency !== urgency) {
        appendAudit({
          actorType: 'User',
          userId: currentUser.userId,
          userName: currentUser.fullName,
          action: 'Edit',
          recordType: 'CaseUrgency',
          recordId: target.caseNumber,
          oldValue: oldUrgency,
          newValue: urgency,
        });
      }

      if (oldTypes !== newTypes) {
        appendAudit({
          actorType: 'User',
          userId: currentUser.userId,
          userName: currentUser.fullName,
          action: 'Edit',
          recordType: 'CaseAbuseTypes',
          recordId: target.caseNumber,
          oldValue: oldTypes,
          newValue: newTypes,
        });
      }

      return { ok: true };
    },
    [currentUser, cases, appendAudit]
  );

  const saveCaseAssessment = useCallback(
    (
      caseId: string,
      payload: {
        outcome: string;
        pathway: string;
        urgency: UrgencyLevel;
        abuseTypes: AbuseTypeName[];
        notes: string;
      }
    ) => {
      if (!currentUser || currentUser.role !== 'DeskOfficer') {
        return { ok: false, error: 'Unauthorized action.' };
      }
      const target = cases.find((c) => c.caseId === caseId);
      if (!target) return { ok: false, error: 'Case not found.' };

      const now = new Date().toISOString();
      const nextStatus: CaseStatus =
        target.status === 'Received' ? 'Under Assessment' : target.status;

      setCases((prev) =>
        prev.map((c) =>
          c.caseId === caseId
            ? {
                ...c,
                status: nextStatus,
                urgency: payload.urgency,
                abuseTypes: payload.abuseTypes,
                assessmentOutcome: payload.outcome,
                eligibilityPathway: payload.pathway,
                assessmentNotes: payload.notes.trim(),
                lastActivityAt: now,
              }
            : c
        )
      );

      if (target.status !== nextStatus) {
        setStatusHistory((prev) => [
          {
            historyId: generateUuid(),
            caseId,
            fromStatus: target.status,
            toStatus: nextStatus,
            changedBy: currentUser.userId,
            changedByName: currentUser.fullName,
            changedAt: now,
            reason: payload.outcome,
          },
          ...prev,
        ]);
        appendAudit({
          actorType: 'User',
          userId: currentUser.userId,
          userName: currentUser.fullName,
          action: 'StatusChange',
          recordType: 'Case',
          recordId: target.caseNumber,
          oldValue: target.status,
          newValue: nextStatus,
        });
      }

      if (payload.notes.trim()) {
        setNotes((prev) => [
          {
            noteId: generateUuid(),
            caseId,
            authorId: currentUser.userId,
            authorName: currentUser.fullName,
            noteText: `[Assessment · ${payload.outcome} · ${payload.pathway}] ${payload.notes.trim()}`,
            createdAt: now,
          },
          ...prev,
        ]);
      }

      appendAudit({
        actorType: 'User',
        userId: currentUser.userId,
        userName: currentUser.fullName,
        action: 'Edit',
        recordType: 'CaseAssessment',
        recordId: target.caseNumber,
        newValue: `${payload.urgency} · ${payload.outcome}`,
      });

      return { ok: true };
    },
    [currentUser, cases, appendAudit]
  );

  const recordCaseReferral = useCallback(
    (
      caseId: string,
      payload: {
        outsideOffice: string;
        referralDate: string;
        purpose: string;
        referenceOrOfficer?: string;
        notes?: string;
      }
    ) => {
      if (!currentUser || currentUser.role !== 'DeskOfficer') {
        return { ok: false, error: 'Unauthorized action.' };
      }
      const target = cases.find((c) => c.caseId === caseId);
      if (!target) return { ok: false, error: 'Case not found.' };
      if (!['Under Assessment', 'Referred', 'BPO Issued'].includes(target.status)) {
        return { ok: false, error: 'Case must be under assessment before recording a referral.' };
      }

      const now = new Date().toISOString();
      setCases((prev) =>
        prev.map((c) =>
          c.caseId === caseId
            ? {
                ...c,
                status: 'Referred',
                referralOffice: payload.outsideOffice,
                referralDate: payload.referralDate,
                referralPurpose: payload.purpose,
                referralReference: payload.referenceOrOfficer?.trim() || undefined,
                referralNotes: payload.notes?.trim() || undefined,
                lastActivityAt: now,
              }
            : c
        )
      );

      setStatusHistory((prev) => [
        {
          historyId: generateUuid(),
          caseId,
          fromStatus: target.status,
          toStatus: 'Referred',
          changedBy: currentUser.userId,
          changedByName: currentUser.fullName,
          changedAt: now,
          reason: `${payload.outsideOffice} · ${payload.purpose}`,
        },
        ...prev,
      ]);

      setNotes((prev) => [
        {
          noteId: generateUuid(),
          caseId,
          authorId: currentUser.userId,
          authorName: currentUser.fullName,
          noteText: `[Outside referral recorded — no case data sent] Referred to ${payload.outsideOffice} on ${payload.referralDate} (${payload.purpose}).${payload.referenceOrOfficer ? ` Ref/Officer: ${payload.referenceOrOfficer}.` : ''}${payload.notes ? ` ${payload.notes}` : ''}`,
          createdAt: now,
        },
        ...prev,
      ]);

      appendAudit({
        actorType: 'User',
        userId: currentUser.userId,
        userName: currentUser.fullName,
        action: 'StatusChange',
        recordType: 'Case',
        recordId: target.caseNumber,
        oldValue: target.status,
        newValue: 'Referred',
      });

      return { ok: true };
    },
    [currentUser, cases, appendAudit]
  );

  const recordCaseBpo = useCallback(
    (
      caseId: string,
      payload: {
        bpoReference: string;
        issuedBy: string;
        dateIssued: string;
        effectiveUntil?: string;
        notes?: string;
      }
    ) => {
      if (!currentUser || currentUser.role !== 'DeskOfficer') {
        return { ok: false, error: 'Unauthorized action.' };
      }
      const target = cases.find((c) => c.caseId === caseId);
      if (!target) return { ok: false, error: 'Case not found.' };
      if (!['Under Assessment', 'Referred', 'BPO Issued'].includes(target.status)) {
        return { ok: false, error: 'Case must be under assessment before recording a BPO.' };
      }

      const now = new Date().toISOString();
      setCases((prev) =>
        prev.map((c) =>
          c.caseId === caseId
            ? {
                ...c,
                status: 'BPO Issued',
                bpoReference: payload.bpoReference.trim(),
                bpoIssuedBy: payload.issuedBy,
                bpoDateIssued: payload.dateIssued,
                bpoEffectiveUntil: payload.effectiveUntil || undefined,
                bpoNotes: payload.notes?.trim() || undefined,
                lastActivityAt: now,
              }
            : c
        )
      );

      setStatusHistory((prev) => [
        {
          historyId: generateUuid(),
          caseId,
          fromStatus: target.status,
          toStatus: 'BPO Issued',
          changedBy: currentUser.userId,
          changedByName: currentUser.fullName,
          changedAt: now,
          reason: `${payload.bpoReference.trim()} · Issued by ${payload.issuedBy}`,
        },
        ...prev,
      ]);

      setNotes((prev) => [
        {
          noteId: generateUuid(),
          caseId,
          authorId: currentUser.userId,
          authorName: currentUser.fullName,
          noteText: `[BPO Issuance Recorded] ${payload.bpoReference.trim()} issued by ${payload.issuedBy} on ${payload.dateIssued}${payload.effectiveUntil ? ` (effective until ${payload.effectiveUntil})` : ''}.${payload.notes ? ` ${payload.notes}` : ''}`,
          createdAt: now,
        },
        ...prev,
      ]);

      appendAudit({
        actorType: 'User',
        userId: currentUser.userId,
        userName: currentUser.fullName,
        action: 'StatusChange',
        recordType: 'Case',
        recordId: target.caseNumber,
        oldValue: target.status,
        newValue: 'BPO Issued',
      });

      return { ok: true };
    },
    [currentUser, cases, appendAudit]
  );

  const updateCaseStatus = useCallback(
    (caseId: string, newStatus: CaseStatus, reason?: string, assignOfficerId?: string) => {
      if (!currentUser) return { ok: false, error: 'Not signed in.' };
      const target = cases.find((c) => c.caseId === caseId);
      if (!target) return { ok: false, error: 'Case not found.' };

      if (currentUser.role !== 'DeskOfficer') {
        appendAudit({
          actorType: 'User',
          userId: currentUser.userId,
          userName: currentUser.fullName,
          action: 'AccessDenied',
          recordType: 'CaseStatus',
          recordId: target.caseNumber,
        });
        return { ok: false, error: 'Access denied' };
      }

      if (target.status === newStatus) return { ok: true };

      const allowed = ALLOWED_STATUS_TRANSITIONS[target.status] || [];
      if (!allowed.includes(newStatus)) {
        return { ok: false, error: 'Status must follow the set order.' };
      }

      if (target.status === 'Closed' && newStatus === 'Under Assessment' && !reason?.trim()) {
        return { ok: false, error: 'Please give a reason for reopening this case.' };
      }

      if (newStatus === 'Closed' && !reason?.trim()) {
        return { ok: false, error: 'Please select or enter a closure reason.' };
      }

      const now = new Date().toISOString();
      setCases((prev) =>
        prev.map((c) =>
          c.caseId === caseId
            ? {
                ...c,
                status: newStatus,
                assignedOfficerId:
                  assignOfficerId !== undefined ? assignOfficerId || undefined : c.assignedOfficerId,
                closureReason:
                  newStatus === 'Closed'
                    ? reason?.trim()
                    : target.status === 'Closed'
                      ? c.closureReason
                      : c.closureReason,
                closedAt: newStatus === 'Closed' ? now : undefined,
                lastActivityAt: now,
              }
            : c
        )
      );

      setStatusHistory((prev) => [
        {
          historyId: generateUuid(),
          caseId,
          fromStatus: target.status,
          toStatus: newStatus,
          changedBy: currentUser.userId,
          changedByName: currentUser.fullName,
          changedAt: now,
          reason: reason?.trim() || undefined,
        },
        ...prev,
      ]);

      appendAudit({
        actorType: 'User',
        userId: currentUser.userId,
        userName: currentUser.fullName,
        action: 'StatusChange',
        recordType: 'Case',
        recordId: target.caseNumber,
        oldValue: target.status,
        newValue: newStatus,
      });

      return { ok: true };
    },
    [currentUser, cases, appendAudit]
  );

  const assignCase = useCallback(
    (caseId: string, officerId: string | undefined) => {
      if (!currentUser || currentUser.role !== 'DeskOfficer') {
        return { ok: false, error: 'Unauthorized action.' };
      }
      const target = cases.find((c) => c.caseId === caseId);
      if (!target) return { ok: false, error: 'Case not found.' };

      const prevOfficer =
        staffUsers.find((u) => u.userId === target.assignedOfficerId)?.fullName || 'Unassigned';
      const nextOfficer =
        staffUsers.find((u) => u.userId === officerId)?.fullName || 'Unassigned';
      const now = new Date().toISOString();

      setCases((prev) =>
        prev.map((c) =>
          c.caseId === caseId ? { ...c, assignedOfficerId: officerId, lastActivityAt: now } : c
        )
      );

      appendAudit({
        actorType: 'User',
        userId: currentUser.userId,
        userName: currentUser.fullName,
        action: 'Edit',
        recordType: 'CaseAssignment',
        recordId: target.caseNumber,
        oldValue: prevOfficer,
        newValue: nextOfficer,
      });

      return { ok: true };
    },
    [currentUser, cases, staffUsers, appendAudit]
  );

  const addCaseNote = useCallback(
    (caseId: string, noteText: string) => {
      if (!currentUser || currentUser.role !== 'DeskOfficer') {
        return { ok: false, error: 'Unauthorized action.' };
      }
      if (!noteText.trim()) return { ok: false, error: 'Note text cannot be empty.' };
      const target = cases.find((c) => c.caseId === caseId);
      if (!target) return { ok: false, error: 'Case not found.' };

      const now = new Date().toISOString();
      setNotes((prev) => [
        {
          noteId: generateUuid(),
          caseId,
          authorId: currentUser.userId,
          authorName: currentUser.fullName,
          noteText: noteText.trim(),
          createdAt: now,
        },
        ...prev,
      ]);

      setCases((prev) =>
        prev.map((c) => (c.caseId === caseId ? { ...c, lastActivityAt: now } : c))
      );

      appendAudit({
        actorType: 'User',
        userId: currentUser.userId,
        userName: currentUser.fullName,
        action: 'Create',
        recordType: 'CaseNote',
        recordId: target.caseNumber,
      });

      return { ok: true };
    },
    [currentUser, cases, appendAudit]
  );

  const flagConflictOfInterest = useCallback(
    (caseId: string) => {
      if (!currentUser || currentUser.role !== 'DeskOfficer') {
        return { ok: false, error: 'Unauthorized action.' };
      }
      const target = cases.find((c) => c.caseId === caseId);
      if (!target) return { ok: false, error: 'Case not found.' };
      const now = new Date().toISOString();

      setCases((prev) =>
        prev.map((c) =>
          c.caseId === caseId
            ? {
                ...c,
                assignedOfficerId: undefined,
                conflictFlaggedByIds: [...c.conflictFlaggedByIds, currentUser.userId],
                lastActivityAt: now,
              }
            : c
        )
      );

      appendAudit({
        actorType: 'User',
        userId: currentUser.userId,
        userName: currentUser.fullName,
        action: 'Edit',
        recordType: 'ConflictOfInterest',
        recordId: target.caseNumber,
        newValue: 'Officer access removed · Unassigned',
      });

      return { ok: true };
    },
    [currentUser, cases, appendAudit]
  );

  // Administrator Actions
  const createStaffAccount = useCallback(
    (fullName: string, email: string, role: UserRole, mfaMethod: MfaMethod) => {
      if (!currentUser || currentUser.role !== 'Administrator') {
        return { ok: false, error: 'Unauthorized action.' };
      }
      if (!fullName.trim() || !email.trim()) {
        return { ok: false, error: 'Please fill in all required fields.' };
      }
      if (staffUsers.some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) {
        return { ok: false, error: 'An account with this email already exists.' };
      }

      const token = generateReferenceCode();
      const effectiveMfa: MfaMethod = role === 'Administrator' ? 'Authenticator' : mfaMethod;
      const newUser: StaffUser = {
        userId: generateUuid(),
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        role,
        mfaMethod: effectiveMfa,
        status: 'Pending',
        failedLoginCount: 0,
        createdAt: new Date().toISOString(),
        setupToken: token,
        setupTokenExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      };

      setStaffUsers((prev) => [...prev, newUser]);
      appendAudit({
        actorType: 'User',
        userId: currentUser.userId,
        userName: currentUser.fullName,
        action: 'Create',
        recordType: 'StaffAccount',
        recordId: newUser.userId,
        newValue: `${role} · Pending`,
      });

      return { ok: true, setupLink: `?setup=${token}` };
    },
    [currentUser, staffUsers, appendAudit]
  );

  const revokeStaffInvite = useCallback(
    (userId: string) => {
      if (!currentUser || currentUser.role !== 'Administrator') {
        return { ok: false, error: 'Unauthorized action.' };
      }
      const target = staffUsers.find((u) => u.userId === userId);
      if (!target || target.status !== 'Pending') {
        return { ok: false, error: 'Pending invitation not found.' };
      }
      setStaffUsers((prev) => prev.filter((u) => u.userId !== userId));
      appendAudit({
        actorType: 'User',
        userId: currentUser.userId,
        userName: currentUser.fullName,
        action: 'Delete',
        recordType: 'StaffInvite',
        recordId: target.email,
        oldValue: 'Pending',
        newValue: 'Revoked',
      });
      return { ok: true };
    },
    [currentUser, staffUsers, appendAudit]
  );

  const completeStaffSetup = useCallback(
    (token: string) => {
      const target = staffUsers.find((u) => u.setupToken === token);
      if (!target) {
        return { ok: false, error: 'This link has expired. Please ask your administrator for a new one.' };
      }
      if (target.setupTokenExpiresAt && new Date(target.setupTokenExpiresAt).getTime() < Date.now()) {
        return { ok: false, error: 'This link has expired. Please ask your administrator for a new one.' };
      }
      setStaffUsers((prev) =>
        prev.map((u) =>
          u.userId === target.userId
            ? {
                ...u,
                status: 'Active',
                requiresEnrollment: false,
                setupToken: undefined,
                setupTokenExpiresAt: undefined,
              }
            : u
        )
      );
      appendAudit({
        actorType: 'User',
        userId: target.userId,
        userName: target.fullName,
        action: 'PasswordReset',
        recordType: 'StaffAccount',
        recordId: target.userId,
        newValue: 'Active (MFA enrolled)',
      });
      return { ok: true };
    },
    [staffUsers, appendAudit]
  );

  const toggleStaffActive = useCallback(
    (userId: string) => {
      if (!currentUser || currentUser.role !== 'Administrator') {
        return { ok: false, error: 'Unauthorized action.' };
      }
      const target = staffUsers.find((u) => u.userId === userId);
      if (!target) return { ok: false, error: 'Account not found.' };

      const nextStatus = target.status === 'Active' ? 'Inactive' : 'Active';

      // Must always keep at least one active administrator (SA-002)
      if (target.role === 'Administrator' && nextStatus === 'Inactive') {
        const activeAdmins = staffUsers.filter(
          (u) => u.role === 'Administrator' && u.status === 'Active'
        );
        if (activeAdmins.length <= 1) {
          return {
            ok: false,
            error: 'The system must always keep at least one active administrator.',
          };
        }
      }

      setStaffUsers((prev) =>
        prev.map((u) => (u.userId === userId ? { ...u, status: nextStatus } : u))
      );

      // CM-009: When a desk officer account is deactivated, open cases become unassigned
      if (target.role === 'DeskOfficer' && nextStatus === 'Inactive') {
        const now = new Date().toISOString();
        setCases((prev) =>
          prev.map((c) =>
            c.assignedOfficerId === userId && c.status !== 'Closed'
              ? { ...c, assignedOfficerId: undefined, lastActivityAt: now }
              : c
          )
        );
      }

      appendAudit({
        actorType: 'User',
        userId: currentUser.userId,
        userName: currentUser.fullName,
        action: 'Edit',
        recordType: 'StaffAccount',
        recordId: userId,
        oldValue: target.status,
        newValue: nextStatus,
      });

      return { ok: true };
    },
    [currentUser, staffUsers, appendAudit]
  );

  const sendStaffResetLink = useCallback(
    (userId: string) => {
      if (!currentUser || currentUser.role !== 'Administrator') {
        return { ok: false, error: 'Unauthorized action.' };
      }
      const target = staffUsers.find((u) => u.userId === userId);
      if (!target) return { ok: false, error: 'Account not found.' };
      const token = generateReferenceCode();
      setStaffUsers((prev) =>
        prev.map((u) =>
          u.userId === userId
            ? {
                ...u,
                setupToken: token,
                setupTokenExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
              }
            : u
        )
      );
      appendAudit({
        actorType: 'User',
        userId: currentUser.userId,
        userName: currentUser.fullName,
        action: 'PasswordReset',
        recordType: 'StaffAccount',
        recordId: userId,
        newValue: 'One-time reset link issued',
      });
      return { ok: true, setupLink: `?setup=${token}` };
    },
    [currentUser, staffUsers, appendAudit]
  );

  const saveSupportContact = useCallback(
    (contact: Omit<SupportContact, 'updatedAt' | 'contactId'> & { contactId?: string }) => {
      if (!currentUser || currentUser.role !== 'Administrator') return;
      const now = new Date().toISOString();
      if (contact.contactId) {
        setSupportContacts((prev) =>
          prev.map((sc) =>
            sc.contactId === contact.contactId
              ? { ...sc, ...contact, updatedAt: now }
              : sc
          )
        );
        appendAudit({
          actorType: 'User',
          userId: currentUser.userId,
          userName: currentUser.fullName,
          action: 'SettingChange',
          recordType: 'SupportContact',
          recordId: contact.contactId,
          newValue: contact.officeNameEn,
        });
      } else {
        const id = generateUuid();
        setSupportContacts((prev) => [
          ...prev,
          { ...contact, contactId: id, updatedAt: now },
        ]);
        appendAudit({
          actorType: 'User',
          userId: currentUser.userId,
          userName: currentUser.fullName,
          action: 'Create',
          recordType: 'SupportContact',
          recordId: id,
          newValue: contact.officeNameEn,
        });
      }
    },
    [currentUser, appendAudit]
  );

  const updateSystemSettings = useCallback(
    (newSettings: SystemSettings) => {
      if (!currentUser || currentUser.role !== 'Administrator') return;
      setSettings(newSettings);
      appendAudit({
        actorType: 'User',
        userId: currentUser.userId,
        userName: currentUser.fullName,
        action: 'SettingChange',
        recordType: 'SystemSettings',
        recordId: 'barangay_config',
        newValue: newSettings.barangayName,
      });
    },
    [currentUser, appendAudit]
  );

  const attemptAdminCaseAccess = useCallback(
    (caseNumber: string): { ok: false; error: string } => {
      if (currentUser) {
        appendAudit({
          actorType: 'User',
          userId: currentUser.userId,
          userName: currentUser.fullName,
          action: 'AccessDenied',
          recordType: 'CaseNarrative',
          recordId: caseNumber,
        });
      }
      return { ok: false, error: 'Access denied' };
    },
    [currentUser, appendAudit]
  );

  return (
    <SagipContext.Provider
      value={{
        language,
        setLanguage,
        page,
        setPage,
        privacyAcknowledged,
        acknowledgePrivacy,
        safetyTipDismissed,
        dismissSafetyTip,
        isExited,
        triggerQuickExit,
        resetFromExit,
        settings,
        supportContacts,
        staffUsers,
        reports,
        cases,
        consents,
        notes,
        statusHistory,
        auditLogs,
        alerts,
        currentUser,
        pendingMfaUser,
        sessionExpiredReason,
        clearSessionExpired,
        simulateSessionTimeout,
        staffAuthStep1,
        staffAuthStep2,
        enrollPendingAuthenticator,
        requestPasswordReset,
        resetPasswordWithToken,
        quickDemoStaffLogin,
        cancelPendingMfa,
        logoutStaff,
        submitReport,
        lookupStatus,
        withdrawContactConsent,
        recordCaseView,
        updateCaseTriage,
        saveCaseAssessment,
        recordCaseReferral,
        recordCaseBpo,
        updateCaseStatus,
        assignCase,
        addCaseNote,
        flagConflictOfInterest,
        createStaffAccount,
        completeStaffSetup,
        revokeStaffInvite,
        toggleStaffActive,
        sendStaffResetLink,
        saveSupportContact,
        updateSystemSettings,
        attemptAdminCaseAccess,
      }}
    >
      {children}
    </SagipContext.Provider>
  );
}

export function useSagip() {
  const ctx = useContext(SagipContext);
  if (!ctx) throw new Error('useSagip must be used inside SagipProvider');
  return ctx;
}
