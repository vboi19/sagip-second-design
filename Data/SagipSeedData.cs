using Sagip.Models;

namespace Sagip.Data;

public static class SagipSeedData
{
    private static DateTime HoursAgo(double hours) => DateTime.UtcNow.AddHours(-hours);

    public static SystemSettings CreateInitialSettings() => new()
    {
        BarangayName = string.Empty,
        ReceivingOfficeName = "Barangay VAWC Desk",
        DpoName = "Atty. Clarissa Mendoza, Data Protection Officer",
        DpoContact = "dpo@barangay-vawc.gov.ph · (02) 8555-0140",
        DeskContact = "(02) 8555-0100",
        DeskHours = "Mon–Fri, 8:00 AM – 5:00 PM",
        EmergencyNumbers = "911 · PNP WCPD (02) 8555-0101 · DSWD 1343",
        QuickExitUrl = "https://www.pagasa.dost.gov.ph",
        SessionTimeoutMinutes = 15,
        AlertThresholdHours = 24,
        RetentionYears = 5,
        LockoutThreshold = 5,
        LockoutDurationMinutes = 15,
        AllowThirdPartyReports = true,
        RequireContactConsent = true,
        SmallCountSuppression = true,
    };

    public static List<SupportContact> CreateInitialSupportContacts() =>
    [
        new SupportContact
        {
            ContactId = "sc-1",
            OfficeNameEn = "Barangay VAWC Desk",
            OfficeNameFil = "Tanggapan ng VAWC ng Barangay",
            CategoryEn = "Receives SAGIP reports",
            CategoryFil = "Tumatanggap ng ulat ng SAGIP",
            Phone = "(02) 8555-0100",
            HoursEn = "Mon–Fri, 8:00 AM – 5:00 PM",
            HoursFil = "Lun–Biy, 8:00 AM – 5:00 PM",
            AddressEn = "2/F Barangay Hall",
            AddressFil = "2/F Barangay Hall",
            GuidanceEn = "Walk-ins welcome during office hours. Bring a valid ID if applying for a Barangay Protection Order.",
            GuidanceFil = "Maaaring pumunta sa oras ng opisina. Magdala ng valid ID kung hihingi ng Barangay Protection Order.",
            PublicationStatus = "Published",
            DisplayOrder = 1,
            IsActive = true,
            ReceivesSagipReports = true,
            UpdatedAt = new DateTime(2026, 10, 30, 8, 0, 0, DateTimeKind.Utc),
        },
        new SupportContact
        {
            ContactId = "sc-2",
            OfficeNameEn = "Women and Children Protection Desk",
            OfficeNameFil = "Himpilan ng Pulisya · Women and Children Protection Desk",
            CategoryEn = "Support office · Police assistance",
            CategoryFil = "Katuwang na tanggapan · Pulisya",
            Phone = "(02) 8555-0101",
            HoursEn = "Open 24 hours",
            HoursFil = "Bukas 24 oras",
            AddressEn = "Municipal Police Station, Rizal Ave.",
            AddressFil = "Himpilan ng Pulisya, Rizal Ave.",
            GuidanceEn = "Call 911 or visit the WCPD room for immediate police blotter, rescue, or criminal complaint intake.",
            GuidanceFil = "Tumawag sa 911 o magtungo sa WCPD para sa agarang tulong ng pulisya.",
            PublicationStatus = "Published",
            DisplayOrder = 2,
            IsActive = true,
            UpdatedAt = new DateTime(2026, 10, 30, 8, 0, 0, DateTimeKind.Utc),
        },
        new SupportContact
        {
            ContactId = "sc-3",
            OfficeNameEn = "Social Welfare Office (C/MSWDO)",
            OfficeNameFil = "Tanggapan ng Kagalingang Panlipunan",
            CategoryEn = "Support office · Shelter & counseling",
            CategoryFil = "Katuwang na tanggapan · Kanlungan at payo",
            Phone = "(02) 8555-0102",
            HoursEn = "Mon–Fri, 8:00 AM – 5:00 PM",
            HoursFil = "Lun–Biy, 8:00 AM – 5:00 PM",
            AddressEn = "Ground Floor, Municipal Annex Building",
            AddressFil = "Ground Floor, Municipal Annex Building",
            GuidanceEn = "Provides psychosocial counseling, temporary shelter referral, and emergency financial assistance.",
            GuidanceFil = "Nagbibigay ng pagpapayo, pansamantalang kanlungan, at tulong pinansyal.",
            PublicationStatus = "Published",
            DisplayOrder = 3,
            IsActive = true,
            UpdatedAt = new DateTime(2026, 10, 30, 8, 0, 0, DateTimeKind.Utc),
        },
        new SupportContact
        {
            ContactId = "sc-4",
            OfficeNameEn = "Health Services · Rural Health Unit",
            OfficeNameFil = "Serbisyong Pangkalusugan · Rural Health Unit",
            CategoryEn = "Support office · Medical care",
            CategoryFil = "Katuwang na tanggapan · Medikal na tulong",
            Phone = "(02) 8555-0103",
            HoursEn = "Mon–Sat, 8:00 AM – 4:00 PM",
            HoursFil = "Lun–Sab, 8:00 AM – 4:00 PM",
            AddressEn = "Barangay Health Center",
            AddressFil = "Barangay Health Center",
            GuidanceEn = "Confidential physical examination, medico-legal documentation, and primary medical care.",
            GuidanceFil = "Kumpidensyal na pagsusuring medikal at dokumentasyong medico-legal.",
            PublicationStatus = "Published",
            DisplayOrder = 4,
            IsActive = true,
            UpdatedAt = new DateTime(2026, 10, 30, 8, 0, 0, DateTimeKind.Utc),
        },
    ];

    public static List<StaffUser> CreateInitialStaffUsers() =>
    [
        new StaffUser
        {
            UserId = "u-maria",
            FullName = "Maria Santos",
            Email = "maria.santos@barangay.gov.ph",
            Role = SagipConstants.RoleDeskOfficer,
            MfaMethod = SagipConstants.MfaAuthenticator,
            Status = SagipConstants.UserStatusActive,
            FailedLoginCount = 0,
            LastLoginAt = HoursAgo(1.5),
            CreatedAt = new DateTime(2026, 10, 30, 8, 0, 0, DateTimeKind.Utc),
        },
        new StaffUser
        {
            UserId = "u-ana",
            FullName = "Ana Reyes",
            Email = "ana.reyes@barangay.gov.ph",
            Role = SagipConstants.RoleDeskOfficer,
            MfaMethod = SagipConstants.MfaEmail,
            Status = SagipConstants.UserStatusActive,
            FailedLoginCount = 0,
            LastLoginAt = HoursAgo(16),
            CreatedAt = new DateTime(2026, 10, 30, 8, 0, 0, DateTimeKind.Utc),
        },
        new StaffUser
        {
            UserId = "u-elena",
            FullName = "Elena Cruz",
            Email = "elena.cruz@barangay.gov.ph",
            Role = SagipConstants.RoleAdministrator,
            MfaMethod = SagipConstants.MfaAuthenticator,
            Status = SagipConstants.UserStatusActive,
            FailedLoginCount = 0,
            LastLoginAt = HoursAgo(0.8),
            CreatedAt = new DateTime(2026, 10, 30, 8, 0, 0, DateTimeKind.Utc),
        },
        new StaffUser
        {
            UserId = "u-josefa",
            FullName = "Josefa Lim",
            Email = "josefa.lim@barangay.gov.ph",
            Role = SagipConstants.RoleDeskOfficer,
            MfaMethod = SagipConstants.MfaAuthenticator,
            Status = SagipConstants.UserStatusPending,
            FailedLoginCount = 0,
            SetupToken = "SAGIP-INVITE-0912",
            SetupTokenExpiresAt = DateTime.UtcNow.AddDays(30),
            RequiresEnrollment = true,
            CreatedAt = HoursAgo(22),
        },
    ];

    public static List<ReportRecord> CreateInitialReports() =>
    [
        new ReportRecord
        {
            ReportId = "rep-041",
            ReferenceCode = "A9BC-71KL-22MN",
            SubmissionToken = "tok-041",
            ReportType = "Anonymous",
            IsThirdParty = false,
            VictimType = "Woman",
            IsRA9262Pathway = true,
            IncidentDate = "2026-11-13",
            IncidentLocation = "Purok 3, Sampaguita St.",
            IncidentDescription = "Physical confrontation and threats made inside the residence after an argument regarding household expenses. Reporter sought temporary shelter with a relative.",
            OffenderRelationship = "Current spouse or partner",
            ChildrenInvolved = "Yes",
            SubmittedAt = HoursAgo(26),
        },
        new ReportRecord
        {
            ReportId = "rep-042",
            ReferenceCode = "M4PQ-88ZT-51VX",
            SubmissionToken = "tok-042",
            ReportType = "Identified",
            IsThirdParty = false,
            VictimType = "Woman",
            IsRA9262Pathway = true,
            IncidentDate = "2026-11-14",
            IncidentLocation = "Sitio Maligaya",
            IncidentDescription = "Repeated verbal threats and withholding of daily allowances over the past three weeks. Requesting guidance on securing a Barangay Protection Order.",
            OffenderRelationship = "Current spouse or partner",
            ChildrenInvolved = "No",
            ReporterName = "R. Villanueva",
            ContactType = "Email",
            ContactValue = "r.villanueva@example.com",
            SafeContactTime = "Weekdays 9:00 AM – 12:00 PM",
            SubmittedAt = HoursAgo(25),
        },
        new ReportRecord
        {
            ReportId = "rep-043",
            ReferenceCode = "D7TR-39WN-60HJ",
            SubmissionToken = "tok-043",
            ReportType = "Anonymous",
            IsThirdParty = false,
            VictimType = "Child",
            ChildMotherAbused = true,
            IsRA9262Pathway = true,
            IncidentDate = "2026-11-14",
            IncidentLocation = "Near Mabini Elementary",
            IncidentDescription = "Child and mother experienced escalating intimidation at home when father returned intoxicated late at night.",
            OffenderRelationship = "Former spouse or partner",
            ChildrenInvolved = "Yes",
            SubmittedAt = HoursAgo(24.5),
        },
        new ReportRecord
        {
            ReportId = "rep-044",
            ReferenceCode = "K7QM-4XD2-9WTR",
            SubmissionToken = "tok-044",
            ReportType = "Identified",
            IsThirdParty = false,
            VictimType = "Woman",
            IsRA9262Pathway = true,
            IncidentDate = "2026-11-15",
            IncidentLocation = "Block 4, Acacia Lane",
            IncidentDescription = "Sustained psychological intimidation and phone monitoring. Partner has threatened to take away access to the family home.",
            OffenderRelationship = "Current spouse or partner",
            ChildrenInvolved = "Yes",
            ReporterName = "L. Bautista",
            ContactType = "Email",
            ContactValue = "l.bautista@example.com",
            SafeContactTime = "Weekdays after 6:00 PM",
            SubmittedAt = HoursAgo(6),
        },
        new ReportRecord
        {
            ReportId = "rep-045",
            ReferenceCode = "P2YU-64KL-93BC",
            SubmissionToken = "tok-045",
            ReportType = "Identified",
            IsThirdParty = true,
            VictimType = "Other",
            IsRA9262Pathway = false,
            IncidentDate = "2026-11-14",
            IncidentLocation = "Zone 2",
            IncidentDescription = "Elderly household member experiencing financial control and neglect by an adult relative living in the same compound.",
            OffenderRelationship = "Other family member",
            ChildrenInvolved = "No",
            ReporterName = "C. Navarro",
            ContactType = "Phone",
            ContactValue = "0917 555 0144",
            SafeContactTime = "Mornings before 11:00 AM",
            RelationshipToVictim = "Neighbor",
            VictimName = "T. Navarro",
            VictimContactType = "Phone",
            VictimContactValue = "0917 555 0199",
            VictimSafeContactTime = "Weekdays 1:00 PM – 3:00 PM",
            SubmittedAt = HoursAgo(18),
        },
        new ReportRecord
        {
            ReportId = "rep-046",
            ReferenceCode = "W8NM-12FG-44RS",
            SubmissionToken = "tok-046",
            ReportType = "Anonymous",
            IsThirdParty = false,
            VictimType = "Woman",
            IsRA9262Pathway = true,
            IncidentDate = "2026-11-15",
            IncidentLocation = "Purok 1",
            IncidentDescription = "Partner forcefully took phone and withheld salary card following a dispute.",
            OffenderRelationship = "Dating or intimate partner",
            ChildrenInvolved = "No",
            SubmittedAt = HoursAgo(1),
        },
        new ReportRecord
        {
            ReportId = "rep-047",
            ReferenceCode = "H3JK-55PL-88XZ",
            SubmissionToken = "tok-047",
            ReportType = "Identified",
            IsThirdParty = false,
            VictimType = "Woman",
            IsRA9262Pathway = true,
            IncidentDate = "2026-11-08",
            IncidentLocation = "Purok 5",
            IncidentDescription = "Follow-up report regarding compliance with Barangay Protection Order issued earlier this month.",
            OffenderRelationship = "Former spouse or partner",
            ChildrenInvolved = "Yes",
            ReporterName = "J. Morales",
            ContactType = "Phone",
            ContactValue = "0918 555 0162",
            SafeContactTime = "Afternoons 2:00 PM – 4:00 PM",
            SubmittedAt = HoursAgo(140),
        },
        new ReportRecord
        {
            ReportId = "rep-048",
            ReferenceCode = "Z5VB-77NM-19QW",
            SubmissionToken = "tok-048",
            ReportType = "Identified",
            IsThirdParty = false,
            VictimType = "Woman",
            IsRA9262Pathway = true,
            IncidentDate = "2026-11-05",
            IncidentLocation = "Purok 2",
            IncidentDescription = "Resolved mediation and safety check completed; victim relocated safely with family support.",
            OffenderRelationship = "Current spouse or partner",
            ChildrenInvolved = "No",
            ReporterName = "N. Mendoza",
            ContactType = "Email",
            ContactValue = "n.mendoza@example.com",
            SafeContactTime = "Anytime weekdays",
            SubmittedAt = HoursAgo(210),
        },
    ];

    public static List<ConsentRecord> CreateInitialConsents() =>
    [
        new ConsentRecord { ConsentId = "con-042", ReportId = "rep-042", ConsentType = "Contact", Granted = true, DecidedAt = HoursAgo(25), WordingVersion = "v1.0" },
        new ConsentRecord { ConsentId = "con-044", ReportId = "rep-044", ConsentType = "Contact", Granted = true, DecidedAt = HoursAgo(6), WordingVersion = "v1.0" },
        new ConsentRecord { ConsentId = "con-045-a", ReportId = "rep-045", ConsentType = "Contact", Granted = true, DecidedAt = HoursAgo(18), WordingVersion = "v1.0" },
        new ConsentRecord { ConsentId = "con-045-b", ReportId = "rep-045", ConsentType = "VictimContact", Granted = true, DecidedAt = HoursAgo(18), WordingVersion = "v1.0" },
        new ConsentRecord { ConsentId = "con-047", ReportId = "rep-047", ConsentType = "Contact", Granted = true, DecidedAt = HoursAgo(140), WordingVersion = "v1.0" },
        new ConsentRecord { ConsentId = "con-048", ReportId = "rep-048", ConsentType = "Contact", Granted = true, DecidedAt = HoursAgo(210), WordingVersion = "v1.0" },
    ];

    public static List<CaseRecord> CreateInitialCases() =>
    [
        new CaseRecord
        {
            CaseId = "case-041",
            CaseNumber = "C-026-041",
            ReportId = "rep-041",
            AssignedOfficerId = null,
            Urgency = "High",
            AbuseTypes = ["Physical", "Psychological"],
            Status = SagipConstants.StatusUnderAssessment,
            LastActivityAt = HoursAgo(26),
            CreatedAt = HoursAgo(26),
        },
        new CaseRecord
        {
            CaseId = "case-042",
            CaseNumber = "C-026-042",
            ReportId = "rep-042",
            AssignedOfficerId = null,
            Urgency = null,
            Status = SagipConstants.StatusReceived,
            LastActivityAt = HoursAgo(25),
            CreatedAt = HoursAgo(25),
        },
        new CaseRecord
        {
            CaseId = "case-043",
            CaseNumber = "C-026-043",
            ReportId = "rep-043",
            AssignedOfficerId = null,
            Urgency = null,
            Status = SagipConstants.StatusReceived,
            LastActivityAt = HoursAgo(24.5),
            CreatedAt = HoursAgo(24.5),
        },
        new CaseRecord
        {
            CaseId = "case-044",
            CaseNumber = "C-026-044",
            ReportId = "rep-044",
            AssignedOfficerId = "u-maria",
            Urgency = "Medium",
            AbuseTypes = ["Psychological"],
            Status = SagipConstants.StatusUnderAssessment,
            LastActivityAt = HoursAgo(2),
            CreatedAt = HoursAgo(6),
        },
        new CaseRecord
        {
            CaseId = "case-045",
            CaseNumber = "C-026-045",
            ReportId = "rep-045",
            AssignedOfficerId = "u-ana",
            Urgency = "Low",
            AbuseTypes = ["Economic"],
            Status = SagipConstants.StatusReferred,
            ReferralOffice = "Social Welfare Office (C/MSWDO)",
            ReferralDate = "2026-11-15",
            ReferralPurpose = "Elder financial protection & family mediation",
            ReferralReference = "MSWDO-2026-084",
            LastActivityAt = HoursAgo(3),
            CreatedAt = HoursAgo(18),
        },
        new CaseRecord
        {
            CaseId = "case-046",
            CaseNumber = "C-026-046",
            ReportId = "rep-046",
            AssignedOfficerId = "u-maria",
            Urgency = null,
            Status = SagipConstants.StatusReceived,
            LastActivityAt = HoursAgo(0.75),
            CreatedAt = HoursAgo(1),
        },
        new CaseRecord
        {
            CaseId = "case-047",
            CaseNumber = "C-026-047",
            ReportId = "rep-047",
            AssignedOfficerId = "u-maria",
            Urgency = "High",
            AbuseTypes = ["Physical"],
            Status = SagipConstants.StatusBpoIssued,
            BpoReference = "BPO 2026-018",
            BpoIssuedBy = "Punong Barangay",
            BpoDateIssued = "2026-11-09",
            BpoEffectiveUntil = "2026-11-24",
            LastActivityAt = HoursAgo(12),
            CreatedAt = HoursAgo(140),
        },
        new CaseRecord
        {
            CaseId = "case-048",
            CaseNumber = "C-026-048",
            ReportId = "rep-048",
            AssignedOfficerId = "u-ana",
            Urgency = "Medium",
            AbuseTypes = ["Psychological"],
            Status = SagipConstants.StatusClosed,
            ClosureReason = "Resolved & Safe",
            LastActivityAt = HoursAgo(48),
            CreatedAt = HoursAgo(210),
            ClosedAt = HoursAgo(48),
        },
    ];

    public static List<CaseNote> CreateInitialNotes() =>
    [
        new CaseNote
        {
            NoteId = "note-1",
            CaseId = "case-044",
            AuthorId = "u-maria",
            AuthorName = "Maria Santos",
            NoteText = "Reviewed report narrative. Scheduled outreach call during reporter safe time (weekdays after 6:00 PM) to discuss BPO eligibility.",
            CreatedAt = HoursAgo(2),
        },
        new CaseNote
        {
            NoteId = "note-2",
            CaseId = "case-045",
            AuthorId = "u-ana",
            AuthorName = "Ana Reyes",
            NoteText = "Non-RA 9262 case recorded. Referred victim to Social Welfare Office (CSWDO) for elder assistance and family mediation outside SAGIP.",
            CreatedAt = HoursAgo(3),
        },
        new CaseNote
        {
            NoteId = "note-3",
            CaseId = "case-047",
            AuthorId = "u-maria",
            AuthorName = "Maria Santos",
            NoteText = "Punong Barangay issued Barangay Protection Order (BPO #2026-118). Status updated to BPO Issued.",
            CreatedAt = HoursAgo(12),
        },
    ];

    public static List<CaseStatusHistoryEntry> CreateInitialStatusHistory() =>
    [
        new CaseStatusHistoryEntry { HistoryId = "hist-044-1", CaseId = "case-044", ToStatus = SagipConstants.StatusReceived, ChangedAt = HoursAgo(6) },
        new CaseStatusHistoryEntry { HistoryId = "hist-044-2", CaseId = "case-044", FromStatus = SagipConstants.StatusReceived, ToStatus = SagipConstants.StatusUnderAssessment, ChangedBy = "u-maria", ChangedByName = "Maria Santos", ChangedAt = HoursAgo(2) },
        new CaseStatusHistoryEntry { HistoryId = "hist-045-1", CaseId = "case-045", ToStatus = SagipConstants.StatusReceived, ChangedAt = HoursAgo(18) },
        new CaseStatusHistoryEntry { HistoryId = "hist-045-2", CaseId = "case-045", FromStatus = SagipConstants.StatusReceived, ToStatus = SagipConstants.StatusUnderAssessment, ChangedBy = "u-ana", ChangedByName = "Ana Reyes", ChangedAt = HoursAgo(10) },
        new CaseStatusHistoryEntry { HistoryId = "hist-045-3", CaseId = "case-045", FromStatus = SagipConstants.StatusUnderAssessment, ToStatus = SagipConstants.StatusReferred, ChangedBy = "u-ana", ChangedByName = "Ana Reyes", ChangedAt = HoursAgo(3) },
    ];

    public static List<AuditLogEntry> CreateInitialAuditLogs() =>
    [
        new AuditLogEntry { LogId = "aud-1", ActorType = "Reporter", Action = "Create", RecordType = "Report", RecordId = "C-026-046", CreatedAt = HoursAgo(1) },
        new AuditLogEntry { LogId = "aud-2", ActorType = "User", UserId = "u-maria", UserName = "Maria Santos", Action = "StatusChange", RecordType = "Case", RecordId = "C-026-044", OldValue = "Received", NewValue = "Under Assessment", CreatedAt = HoursAgo(2) },
        new AuditLogEntry { LogId = "aud-3", ActorType = "User", UserId = "u-ana", UserName = "Ana Reyes", Action = "StatusChange", RecordType = "Case", RecordId = "C-026-045", OldValue = "Under Assessment", NewValue = "Referred", CreatedAt = HoursAgo(3) },
        new AuditLogEntry { LogId = "aud-4", ActorType = "User", UserId = "u-elena", UserName = "Elena Cruz", Action = "Login", RecordType = "Session", RecordId = "u-elena", CreatedAt = HoursAgo(4) },
    ];
}
