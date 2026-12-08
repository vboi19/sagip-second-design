export type Language = 'en' | 'fil';

export type PublicPage =
  | 'home'
  | 'urgent'
  | 'privacy'
  | 'report'
  | 'status'
  | 'notebook'
  | 'rights'
  | 'contacts'
  | 'accessibility'
  | 'staff-login';

export type VictimType = 'Woman' | 'Child' | 'Other';
export type ReportType = 'Anonymous' | 'Identified';
export type ContactMethod = 'Email' | 'Phone';
export type UrgencyLevel = 'Low' | 'Medium' | 'High';
export type AbuseTypeName = 'Physical' | 'Sexual' | 'Psychological' | 'Economic';

export type CaseStatus =
  | 'Received'
  | 'Under Assessment'
  | 'Referred'
  | 'BPO Issued'
  | 'Closed';

export type UserRole = 'DeskOfficer' | 'Administrator';
export type UserStatus = 'Pending' | 'Active' | 'Inactive';
export type MfaMethod = 'Authenticator' | 'Email';

export type AuditAction =
  | 'View'
  | 'Create'
  | 'Edit'
  | 'Delete'
  | 'StatusChange'
  | 'Login'
  | 'LoginFailed'
  | 'Logout'
  | 'PasswordReset'
  | 'ConsentWithdrawn'
  | 'SettingChange'
  | 'AccessDenied';

export interface IncidentLogEntry {
  entryId: string;
  entryDate: string;
  description: string;
  place?: string;
  createdAt: string;
}

export interface AttachedLogSnapshot {
  entryId: string;
  entryDate: string;
  description: string;
  place?: string;
}

export interface ReportRecord {
  reportId: string;
  referenceCode: string;
  submissionToken: string;
  reportType: ReportType;
  isThirdParty: boolean;
  victimType: VictimType;
  childMotherAbused?: boolean;
  isRA9262Pathway: boolean;
  incidentDate?: string;
  incidentDescription: string;
  incidentLocation?: string;
  offenderRelationship?: string;
  childrenInvolved?: 'Yes' | 'No' | 'Skip';
  reporterName?: string;
  contactType?: ContactMethod;
  contactValue?: string;
  safeContactTime?: string;
  victimName?: string;
  victimContactType?: ContactMethod;
  victimContactValue?: string;
  victimSafeContactTime?: string;
  relationshipToVictim?: string;
  attachedLogEntries?: AttachedLogSnapshot[];
  submittedAt: string;
}

export interface ConsentRecord {
  consentId: string;
  reportId: string;
  consentType: 'Contact' | 'LogAttachment' | 'VictimContact';
  granted: boolean;
  decidedAt: string;
  withdrawnAt?: string;
  wordingVersion: string;
}

export interface CaseNote {
  noteId: string;
  caseId: string;
  authorId: string;
  authorName: string;
  noteText: string;
  createdAt: string;
}

export interface CaseStatusHistoryEntry {
  historyId: string;
  caseId: string;
  fromStatus?: CaseStatus;
  toStatus: CaseStatus;
  changedBy?: string;
  changedByName?: string;
  changedAt: string;
  reason?: string;
}

export interface CaseRecord {
  caseId: string;
  caseNumber: string; // Display ID e.g., C-026-041
  reportId: string;
  assignedOfficerId?: string;
  urgency?: UrgencyLevel;
  abuseTypes: AbuseTypeName[];
  status: CaseStatus;
  closureReason?: string;
  assessmentOutcome?: string;
  eligibilityPathway?: string;
  assessmentNotes?: string;
  referralOffice?: string;
  referralDate?: string;
  referralPurpose?: string;
  referralReference?: string;
  referralNotes?: string;
  bpoReference?: string;
  bpoIssuedBy?: string;
  bpoDateIssued?: string;
  bpoEffectiveUntil?: string;
  bpoNotes?: string;
  conflictFlaggedByIds: string[];
  lastActivityAt: string;
  createdAt: string;
  closedAt?: string;
}

export interface StaffUser {
  userId: string;
  fullName: string;
  email: string;
  role: UserRole;
  mfaMethod: MfaMethod;
  status: UserStatus;
  failedLoginCount: number;
  lockoutUntil?: string;
  lastLoginAt?: string;
  createdAt: string;
  setupToken?: string;
  setupTokenExpiresAt?: string;
  requiresEnrollment?: boolean;
}

export interface AuditLogEntry {
  logId: string;
  actorType: 'User' | 'Reporter' | 'System';
  userId?: string;
  userName?: string;
  action: AuditAction;
  recordType: string;
  recordId?: string;
  oldValue?: string;
  newValue?: string;
  createdAt: string;
}

export interface SupportContact {
  contactId: string;
  officeNameEn: string;
  officeNameFil: string;
  categoryEn: string;
  categoryFil: string;
  phone: string;
  hoursEn: string;
  hoursFil: string;
  addressEn?: string;
  addressFil?: string;
  guidanceEn?: string;
  guidanceFil?: string;
  publicationStatus?: 'Published' | 'Draft';
  displayOrder: number;
  isActive: boolean;
  receivesSagipReports?: boolean;
  updatedAt: string;
}

export interface SystemSettings {
  barangayName: string;
  receivingOfficeName: string;
  dpoName: string;
  dpoContact: string;
  deskContact: string;
  deskHours: string;
  emergencyNumbers: string;
  quickExitUrl: string;
  sessionTimeoutMinutes: number;
  alertThresholdHours: number;
  retentionYears: number;
  lockoutThreshold?: number;
  lockoutDurationMinutes?: number;
  allowThirdPartyReports?: boolean;
  requireContactConsent?: boolean;
  smallCountSuppression?: boolean;
}
