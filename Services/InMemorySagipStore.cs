using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Sagip.Data;
using Sagip.Models;

namespace Sagip.Services;

public class InMemorySagipStore : ISagipStore
{
    private const string CodeAlphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

    private static readonly Dictionary<string, string[]> AllowedStatusTransitions = new()
    {
        [SagipConstants.StatusReceived] = [SagipConstants.StatusUnderAssessment],
        [SagipConstants.StatusUnderAssessment] = [SagipConstants.StatusReferred, SagipConstants.StatusBpoIssued, SagipConstants.StatusClosed],
        [SagipConstants.StatusReferred] = [SagipConstants.StatusBpoIssued, SagipConstants.StatusClosed],
        [SagipConstants.StatusBpoIssued] = [SagipConstants.StatusReferred, SagipConstants.StatusClosed],
        [SagipConstants.StatusClosed] = [SagipConstants.StatusUnderAssessment],
    };

    private readonly object _lock = new();
    private SystemSettings _settings;
    private readonly List<SupportContact> _supportContacts;
    private readonly List<StaffUser> _staffUsers;
    private readonly List<ReportRecord> _reports;
    private readonly List<CaseRecord> _cases;
    private readonly List<ConsentRecord> _consents;
    private readonly List<CaseNote> _notes;
    private readonly List<CaseStatusHistoryEntry> _statusHistory;
    private readonly List<AuditLogEntry> _auditLogs;

    public InMemorySagipStore()
    {
        _settings = SagipSeedData.CreateInitialSettings();
        _supportContacts = SagipSeedData.CreateInitialSupportContacts();
        _staffUsers = SagipSeedData.CreateInitialStaffUsers();
        _reports = SagipSeedData.CreateInitialReports();
        _cases = SagipSeedData.CreateInitialCases();
        _consents = SagipSeedData.CreateInitialConsents();
        _notes = SagipSeedData.CreateInitialNotes();
        _statusHistory = SagipSeedData.CreateInitialStatusHistory();
        _auditLogs = SagipSeedData.CreateInitialAuditLogs();
    }

    private static string GenerateReferenceCode()
    {
        Span<byte> randomBytes = stackalloc byte[12];
        RandomNumberGenerator.Fill(randomBytes);
        Span<char> chars = stackalloc char[12];
        for (var i = 0; i < 12; i++)
        {
            chars[i] = CodeAlphabet[randomBytes[i] % CodeAlphabet.Length];
        }
        return $"{new string(chars[..4])}-{new string(chars[4..8])}-{new string(chars[8..12])}";
    }

    private void AppendAuditUnsafe(
        string actorType,
        string action,
        string recordType,
        string? recordId = null,
        string? userId = null,
        string? userName = null,
        string? oldValue = null,
        string? newValue = null)
    {
        _auditLogs.Insert(0, new AuditLogEntry
        {
            LogId = Guid.NewGuid().ToString(),
            ActorType = actorType,
            UserId = userId,
            UserName = userName,
            Action = action,
            RecordType = recordType,
            RecordId = recordId,
            OldValue = oldValue,
            NewValue = newValue,
            CreatedAt = DateTime.UtcNow,
        });
    }

    public SystemSettings GetSettings()
    {
        lock (_lock)
        {
            return new SystemSettings
            {
                BarangayName = _settings.BarangayName,
                ReceivingOfficeName = _settings.ReceivingOfficeName,
                DpoName = _settings.DpoName,
                DpoContact = _settings.DpoContact,
                DeskContact = _settings.DeskContact,
                DeskHours = _settings.DeskHours,
                EmergencyNumbers = _settings.EmergencyNumbers,
                QuickExitUrl = _settings.QuickExitUrl,
                SessionTimeoutMinutes = _settings.SessionTimeoutMinutes,
                AlertThresholdHours = _settings.AlertThresholdHours,
                RetentionYears = _settings.RetentionYears,
                LockoutThreshold = _settings.LockoutThreshold,
                LockoutDurationMinutes = _settings.LockoutDurationMinutes,
                AllowThirdPartyReports = _settings.AllowThirdPartyReports,
                RequireContactConsent = _settings.RequireContactConsent,
                SmallCountSuppression = _settings.SmallCountSuppression,
            };
        }
    }

    public List<SupportContact> GetSupportContacts()
    {
        lock (_lock) return [.. _supportContacts];
    }

    public List<StaffUser> GetStaffUsers()
    {
        lock (_lock) return [.. _staffUsers];
    }

    public StaffUser? GetStaffUserById(string userId)
    {
        lock (_lock) return _staffUsers.FirstOrDefault(u => u.UserId == userId);
    }

    public List<ReportRecord> GetReports()
    {
        lock (_lock) return [.. _reports];
    }

    public List<CaseRecord> GetCases()
    {
        lock (_lock) return [.. _cases];
    }

    public List<ConsentRecord> GetConsents()
    {
        lock (_lock) return [.. _consents];
    }

    public List<CaseNote> GetNotesForCase(string caseId)
    {
        lock (_lock) return _notes.Where(n => n.CaseId == caseId).ToList();
    }

    public List<CaseStatusHistoryEntry> GetStatusHistoryForCase(string caseId)
    {
        lock (_lock) return _statusHistory.Where(h => h.CaseId == caseId).ToList();
    }

    public List<AuditLogEntry> GetAuditLogs()
    {
        lock (_lock) return [.. _auditLogs];
    }

    public List<CaseAlert> ComputeAlerts()
    {
        lock (_lock)
        {
            var threshold = TimeSpan.FromHours(Math.Max(1, _settings.AlertThresholdHours));
            var now = DateTime.UtcNow;
            var list = new List<CaseAlert>();

            foreach (var c in _cases)
            {
                if (c.Status == SagipConstants.StatusClosed) continue;
                var age = now - c.CreatedAt;
                var inactive = now - c.LastActivityAt;

                if (c.Urgency == "High" && (string.IsNullOrEmpty(c.AssignedOfficerId) || inactive >= threshold))
                {
                    list.Add(new CaseAlert
                    {
                        CaseId = c.CaseId,
                        CaseNumber = c.CaseNumber,
                        Reason = string.IsNullOrEmpty(c.AssignedOfficerId)
                            ? "High urgency case is unassigned"
                            : $"High urgency case inactive for {_settings.AlertThresholdHours}h+",
                    });
                }
                else if (string.IsNullOrEmpty(c.Urgency) && age >= threshold)
                {
                    list.Add(new CaseAlert
                    {
                        CaseId = c.CaseId,
                        CaseNumber = c.CaseNumber,
                        Reason = $"No urgency assigned after {_settings.AlertThresholdHours} hours",
                    });
                }
            }

            return list;
        }
    }

    public SupportContactsViewModel BuildDirectoryViewModel(
        string language,
        string category,
        string query,
        bool embedded,
        string formAction)
    {
        lock (_lock)
        {
            var isEn = language != SagipConstants.LanguageFil;
            var published = _supportContacts
                .Where(c => c.IsActive && !string.Equals(c.PublicationStatus, "Draft", StringComparison.OrdinalIgnoreCase))
                .OrderBy(c => c.DisplayOrder)
                .ToList();

            var cards = new List<SupportDirectoryCard>
            {
                new()
                {
                    Id = "emergency-911",
                    Tag = "EMERGENCY",
                    FilterGroup = "Police",
                    Title = isEn ? "Police · Fire · Ambulance" : "Pulis · Bumbero · Ambulansya",
                    Phone = "911",
                    Hours = "24 hours",
                    Address = string.Empty,
                    Guidance = isEn
                        ? "Call immediately if you or someone else is in danger right now."
                        : "Tumawag agad kung ikaw o ang ibang tao ay nasa panganib.",
                },
            };

            foreach (var sc in published)
            {
                var lower = $"{sc.CategoryEn} {sc.OfficeNameEn}".ToLowerInvariant();
                var filterGroup = "Barangay";
                var tag = "BARANGAY";
                if (lower.Contains("pnp") || lower.Contains("police") || lower.Contains("wcpd"))
                {
                    filterGroup = "Police";
                    tag = "POLICE";
                }
                else if (lower.Contains("social") || lower.Contains("mswdo") || lower.Contains("welfare"))
                {
                    filterGroup = "Social welfare";
                    tag = "SOCIAL WELFARE";
                }
                else if (lower.Contains("health") || lower.Contains("rhu") || lower.Contains("hospital"))
                {
                    filterGroup = "Health";
                    tag = "HEALTH";
                }
                else if (lower.Contains("legal") || lower.Contains("attorney") || lower.Contains("pao"))
                {
                    filterGroup = "Legal";
                    tag = "LEGAL";
                }

                cards.Add(new SupportDirectoryCard
                {
                    Id = sc.ContactId,
                    Tag = tag,
                    FilterGroup = filterGroup,
                    Title = isEn ? sc.OfficeNameEn : (string.IsNullOrWhiteSpace(sc.OfficeNameFil) ? sc.OfficeNameEn : sc.OfficeNameFil),
                    Phone = sc.Phone,
                    Hours = isEn ? sc.HoursEn : (string.IsNullOrWhiteSpace(sc.HoursFil) ? sc.HoursEn : sc.HoursFil),
                    Address = isEn ? (sc.AddressEn ?? string.Empty) : (sc.AddressFil ?? sc.AddressEn ?? string.Empty),
                    Guidance = isEn ? (sc.GuidanceEn ?? string.Empty) : (sc.GuidanceFil ?? sc.GuidanceEn ?? string.Empty),
                });
            }

            var normalizedCategory = string.IsNullOrWhiteSpace(category) ? "All" : category.Trim();
            var q = (query ?? string.Empty).Trim().ToLowerInvariant();

            var filtered = cards.Where(card =>
            {
                if (!string.Equals(normalizedCategory, "All", StringComparison.OrdinalIgnoreCase)
                    && !string.Equals(card.FilterGroup, normalizedCategory, StringComparison.OrdinalIgnoreCase))
                {
                    return false;
                }
                if (!string.IsNullOrEmpty(q))
                {
                    return card.Title.ToLowerInvariant().Contains(q)
                        || card.Tag.ToLowerInvariant().Contains(q)
                        || card.Phone.ToLowerInvariant().Contains(q)
                        || card.Guidance.ToLowerInvariant().Contains(q);
                }
                return true;
            }).ToList();

            return new SupportContactsViewModel
            {
                Language = language,
                Settings = GetSettings(),
                Category = normalizedCategory,
                Query = query ?? string.Empty,
                Cards = filtered,
                Embedded = embedded,
                FormAction = formAction,
            };
        }
    }

    private static List<StatDisplayRow> SuppressSmallCells(List<(string Label, int Count)> rows, bool enforceSuppression)
    {
        if (!enforceSuppression)
        {
            return rows.Select(r => new StatDisplayRow
            {
                Label = r.Label,
                Display = r.Count.ToString(CultureInfo.InvariantCulture),
                Suppressed = false,
            }).ToList();
        }

        var underThree = rows.Where(r => r.Count is > 0 and < 3).ToList();
        var nonZero = rows.Where(r => r.Count > 0).ToList();

        string? complementaryLabel = null;
        if (underThree.Count == 1 && nonZero.Count > 1)
        {
            var candidate = nonZero
                .Where(r => r.Count >= 3)
                .OrderBy(r => r.Count)
                .FirstOrDefault();
            if (!string.IsNullOrEmpty(candidate.Label))
            {
                complementaryLabel = candidate.Label;
            }
        }

        return rows.Select(r =>
        {
            if (r.Count is > 0 and < 3)
            {
                return new StatDisplayRow { Label = r.Label, Display = "< 3 (hidden)", Suppressed = true };
            }
            if (complementaryLabel != null && r.Label == complementaryLabel)
            {
                return new StatDisplayRow { Label = r.Label, Display = "Suppressed", Suppressed = true };
            }
            return new StatDisplayRow
            {
                Label = r.Label,
                Display = r.Count.ToString(CultureInfo.InvariantCulture),
                Suppressed = false,
            };
        }).ToList();
    }

    public AnonymizedStatsViewModel BuildStatsViewModel(string period, string baseUrl, string exportUrl)
    {
        lock (_lock)
        {
            var now = DateTime.UtcNow;
            var currentMonthId = now.ToString("yyyy-MM", CultureInfo.InvariantCulture);
            var prevMonthDate = now.AddMonths(-1);
            var prevMonthId = prevMonthDate.ToString("yyyy-MM", CultureInfo.InvariantCulture);

            var periodOptions = new List<PeriodOption>
            {
                new() { Id = "all", Label = "All periods" },
                new() { Id = currentMonthId, Label = now.ToString("MMM yyyy", CultureInfo.InvariantCulture) },
                new() { Id = prevMonthId, Label = prevMonthDate.ToString("MMM yyyy", CultureInfo.InvariantCulture) },
            };

            var normalizedPeriod = periodOptions.Any(p => p.Id == period) ? period : "all";

            var filteredCases = _cases.Where(c =>
                normalizedPeriod == "all"
                || c.CreatedAt.ToString("yyyy-MM", CultureInfo.InvariantCulture) == normalizedPeriod
            ).ToList();

            var filteredReportIds = filteredCases.Select(c => c.ReportId).ToHashSet();
            var filteredReports = _reports.Where(r => filteredReportIds.Contains(r.ReportId)).ToList();

            var enforce = _settings.SmallCountSuppression;

            var reportTypeRows = SuppressSmallCells(
                [
                    ("Anonymous", filteredReports.Count(r => r.ReportType == "Anonymous")),
                    ("Identified", filteredReports.Count(r => r.ReportType == "Identified")),
                ],
                enforce);

            var victimTypeRows = SuppressSmallCells(
                [
                    ("Woman", filteredReports.Count(r => r.VictimType == "Woman")),
                    ("Child", filteredReports.Count(r => r.VictimType == "Child")),
                    ("Other", filteredReports.Count(r => r.VictimType == "Other")),
                ],
                enforce);

            var statusRows = SuppressSmallCells(
                SagipConstants.AllStatuses.Select(st => (st, filteredCases.Count(c => c.Status == st))).ToList(),
                enforce);

            var urgencyRows = SuppressSmallCells(
                [
                    ("High", filteredCases.Count(c => c.Urgency == "High")),
                    ("Medium", filteredCases.Count(c => c.Urgency == "Medium")),
                    ("Low", filteredCases.Count(c => c.Urgency == "Low")),
                    ("Not yet set", filteredCases.Count(c => string.IsNullOrEmpty(c.Urgency))),
                ],
                enforce);

            var abuseRows = SuppressSmallCells(
                SagipConstants.AllAbuseTypes.Select(ab => (ab, filteredCases.Count(c => c.AbuseTypes.Contains(ab)))).ToList(),
                enforce);

            var anySuppressed = enforce && (
                (filteredCases.Count is > 0 and < 3)
                || reportTypeRows.Any(r => r.Suppressed)
                || victimTypeRows.Any(r => r.Suppressed)
                || statusRows.Any(r => r.Suppressed)
                || urgencyRows.Any(r => r.Suppressed)
                || abuseRows.Any(r => r.Suppressed)
            );

            return new AnonymizedStatsViewModel
            {
                Period = normalizedPeriod,
                PeriodOptions = periodOptions,
                BaseUrl = baseUrl,
                ExportUrl = exportUrl,
                EnforceSuppression = enforce,
                AnySuppressed = anySuppressed,
                TotalCount = filteredCases.Count,
                ReportTypeRows = reportTypeRows,
                VictimTypeRows = victimTypeRows,
                StatusRows = statusRows,
                UrgencyRows = urgencyRows,
                AbuseRows = abuseRows,
            };
        }
    }

    public string? BuildStatsCsv(string period)
    {
        var vm = BuildStatsViewModel(period, string.Empty, string.Empty);
        if (vm.AnySuppressed) return null;

        var sb = new StringBuilder();
        sb.AppendLine("Category,Metric,Count");
        static void AddGroup(StringBuilder builder, string cat, List<StatDisplayRow> rows)
        {
            foreach (var r in rows)
            {
                builder.AppendLine($"\"{cat}\",\"{r.Label}\",\"{r.Display}\"");
            }
        }
        AddGroup(sb, "Report Type", vm.ReportTypeRows);
        AddGroup(sb, "Victim Type", vm.VictimTypeRows);
        AddGroup(sb, "Status", vm.StatusRows);
        AddGroup(sb, "Urgency", vm.UrgencyRows);
        AddGroup(sb, "Abuse Type", vm.AbuseRows);
        return sb.ToString();
    }

    public SubmitReportResult SubmitReport(ReportWizardDraft draft)
    {
        lock (_lock)
        {
            if (!string.IsNullOrWhiteSpace(draft.Honeypot))
            {
                return new SubmitReportResult { Ok = false, Error = "Please wait and try again." };
            }

            // Duplicate SubmissionToken guard (AC-032)
            var existing = _reports.FirstOrDefault(r => r.SubmissionToken == draft.SubmissionToken);
            if (existing != null)
            {
                return new SubmitReportResult
                {
                    Ok = true,
                    ReferenceCode = existing.ReferenceCode,
                    IsRA9262Pathway = existing.IsRA9262Pathway,
                    ReceivingOffice = _settings.ReceivingOfficeName,
                    EmailSentNeutral = existing.ReportType == "Identified" && existing.ContactType == "Email",
                    ReportType = existing.ReportType,
                    SubmittedAt = existing.SubmittedAt,
                };
            }

            if (draft.WithinBarangay != "yes")
            {
                return new SubmitReportResult
                {
                    Ok = false,
                    Error = _settings.HasBarangayName
                        ? $"SAGIP currently serves {_settings.BarangayName} only."
                        : "SAGIP currently serves one barangay only.",
                };
            }

            if (string.IsNullOrWhiteSpace(draft.IncidentDescription))
            {
                return new SubmitReportResult { Ok = false, Error = "Please share a brief note about what happened so the desk can review it." };
            }

            var isThirdParty = _settings.AllowThirdPartyReports && draft.IsThirdParty;
            if (isThirdParty && string.IsNullOrWhiteSpace(draft.RelationshipToVictim))
            {
                return new SubmitReportResult { Ok = false, Error = "Please tell us how you know the person." };
            }

            if (draft.VictimType == "Child" && string.IsNullOrWhiteSpace(draft.ChildMotherAbused))
            {
                return new SubmitReportResult { Ok = false, Error = "Please answer whether the child’s mother or guardian is also experiencing abuse." };
            }

            var isIdentified = draft.ReportType == "Identified";
            if (isIdentified)
            {
                if (_settings.RequireContactConsent && !draft.ContactConsent)
                {
                    return new SubmitReportResult { Ok = false, Error = "We need your permission to contact you." };
                }
                if (string.IsNullOrWhiteSpace(draft.ReporterName)
                    || string.IsNullOrWhiteSpace(draft.ContactType)
                    || string.IsNullOrWhiteSpace(draft.ContactValue)
                    || string.IsNullOrWhiteSpace(draft.SafeContactTime))
                {
                    return new SubmitReportResult { Ok = false, Error = "Please fill in your name or nickname, safe number/email, and safe time." };
                }
                if (draft.ContactType == "Email" && !Regex.IsMatch(draft.ContactValue.Trim(), @"^[^\s@]+@[^\s@]+\.[^\s@]+$"))
                {
                    return new SubmitReportResult { Ok = false, Error = "Please enter a valid email address." };
                }
                if (draft.ContactType == "Phone" && !Regex.IsMatch(draft.ContactValue.Trim(), @"^[\d\s+\-()]{7,}$"))
                {
                    return new SubmitReportResult { Ok = false, Error = "Please enter a valid phone number." };
                }
            }

            var isRA9262 = draft.VictimType == "Woman"
                || (draft.VictimType == "Child" && draft.ChildMotherAbused == "yes");

            var now = DateTime.UtcNow;
            var reportId = Guid.NewGuid().ToString();
            var caseId = Guid.NewGuid().ToString();
            var referenceCode = GenerateReferenceCode();

            var maxSuffix = 40;
            foreach (var c in _cases)
            {
                var parts = c.CaseNumber.Split('-');
                if (parts.Length == 3 && int.TryParse(parts[2], out var num) && num > maxSuffix)
                {
                    maxSuffix = num;
                }
            }
            var caseNumber = $"C-026-{(maxSuffix + 1):D3}";

            var combinedSafeTime = !string.IsNullOrWhiteSpace(draft.CoverPhrase)
                ? $"{draft.SafeContactTime.Trim()} (If someone else answers, say: \"{draft.CoverPhrase.Trim()}\")"
                : draft.SafeContactTime.Trim();

            var newReport = new ReportRecord
            {
                ReportId = reportId,
                ReferenceCode = referenceCode,
                SubmissionToken = draft.SubmissionToken,
                ReportType = isIdentified ? "Identified" : "Anonymous",
                IsThirdParty = isThirdParty,
                VictimType = draft.VictimType,
                ChildMotherAbused = draft.VictimType == "Child" ? draft.ChildMotherAbused == "yes" : null,
                IsRA9262Pathway = isRA9262,
                IncidentDate = string.IsNullOrWhiteSpace(draft.IncidentDate) ? null : draft.IncidentDate.Trim(),
                IncidentDescription = draft.IncidentDescription.Trim(),
                IncidentLocation = string.IsNullOrWhiteSpace(draft.IncidentLocation) ? null : draft.IncidentLocation.Trim(),
                OffenderRelationship = string.IsNullOrWhiteSpace(draft.OffenderRelationship) ? null : draft.OffenderRelationship.Trim(),
                ChildrenInvolved = string.IsNullOrWhiteSpace(draft.ChildrenInvolved) ? "Skip" : draft.ChildrenInvolved,
                // Anonymous reports strip all identity/contact/log fields
                ReporterName = isIdentified ? draft.ReporterName.Trim() : null,
                ContactType = isIdentified ? draft.ContactType : null,
                ContactValue = isIdentified ? draft.ContactValue.Trim() : null,
                SafeContactTime = isIdentified ? combinedSafeTime : null,
                RelationshipToVictim = isThirdParty ? draft.RelationshipToVictim : null,
                VictimName = isIdentified && isThirdParty && draft.VictimContactConsent ? draft.VictimName?.Trim() : null,
                VictimContactType = isIdentified && isThirdParty && draft.VictimContactConsent ? draft.VictimContactType : null,
                VictimContactValue = isIdentified && isThirdParty && draft.VictimContactConsent ? draft.VictimContactValue?.Trim() : null,
                VictimSafeContactTime = isIdentified && isThirdParty && draft.VictimContactConsent ? draft.VictimSafeContactTime?.Trim() : null,
                AttachedLogEntries = isIdentified && draft.LogAttachmentConsent && draft.AttachedLogEntries.Count > 0
                    ? [.. draft.AttachedLogEntries]
                    : [],
                SubmittedAt = now,
            };

            if (isIdentified)
            {
                _consents.Insert(0, new ConsentRecord
                {
                    ConsentId = Guid.NewGuid().ToString(),
                    ReportId = reportId,
                    ConsentType = "Contact",
                    Granted = true,
                    DecidedAt = now,
                    WordingVersion = "v1.0",
                });

                if (isThirdParty && draft.VictimContactConsent)
                {
                    _consents.Insert(0, new ConsentRecord
                    {
                        ConsentId = Guid.NewGuid().ToString(),
                        ReportId = reportId,
                        ConsentType = "VictimContact",
                        Granted = true,
                        DecidedAt = now,
                        WordingVersion = "v1.0",
                    });
                }

                if (draft.LogAttachmentConsent && draft.AttachedLogEntries.Count > 0)
                {
                    _consents.Insert(0, new ConsentRecord
                    {
                        ConsentId = Guid.NewGuid().ToString(),
                        ReportId = reportId,
                        ConsentType = "LogAttachment",
                        Granted = true,
                        DecidedAt = now,
                        WordingVersion = "v1.0",
                    });
                }
            }

            var newCase = new CaseRecord
            {
                CaseId = caseId,
                CaseNumber = caseNumber,
                ReportId = reportId,
                AssignedOfficerId = null,
                Urgency = null, // Never auto-assigned (CM-002)
                Status = SagipConstants.StatusReceived,
                LastActivityAt = now,
                CreatedAt = now,
            };

            _reports.Insert(0, newReport);
            _cases.Insert(0, newCase);
            _statusHistory.Insert(0, new CaseStatusHistoryEntry
            {
                HistoryId = Guid.NewGuid().ToString(),
                CaseId = caseId,
                ToStatus = SagipConstants.StatusReceived,
                ChangedAt = now,
            });
            AppendAuditUnsafe("Reporter", "Create", "Report", caseNumber);

            return new SubmitReportResult
            {
                Ok = true,
                ReferenceCode = referenceCode,
                IsRA9262Pathway = isRA9262,
                ReceivingOffice = _settings.ReceivingOfficeName,
                EmailSentNeutral = isIdentified && draft.ContactType == "Email",
                ReportType = newReport.ReportType,
                SubmittedAt = now,
            };
        }
    }

    public StatusLookupResult LookupStatus(string code, ref int failedCount)
    {
        lock (_lock)
        {
            var normalized = (code ?? string.Empty).Trim().ToUpperInvariant();
            var foundReport = _reports.FirstOrDefault(r => r.ReferenceCode.Equals(normalized, StringComparison.OrdinalIgnoreCase));
            if (foundReport == null)
            {
                failedCount++;
                if (failedCount >= 5)
                {
                    return new StatusLookupResult
                    {
                        Found = false,
                        Throttled = true,
                        DelaySeconds = Math.Min(30, (failedCount - 4) * 5),
                    };
                }
                return new StatusLookupResult { Found = false };
            }

            failedCount = 0;
            var linkedCase = _cases.FirstOrDefault(c => c.ReportId == foundReport.ReportId);
            var contactConsent = _consents.FirstOrDefault(cn => cn.ReportId == foundReport.ReportId && cn.ConsentType == "Contact");

            return new StatusLookupResult
            {
                Found = true,
                Status = linkedCase?.Status ?? SagipConstants.StatusReceived,
                ReceivingOffice = _settings.ReceivingOfficeName,
                IsIdentified = foundReport.ReportType == "Identified",
                ContactType = foundReport.ContactType,
                CanWithdrawConsent = contactConsent is { Granted: true, WithdrawnAt: null },
                ConsentWithdrawnAt = contactConsent?.WithdrawnAt,
            };
        }
    }

    public ServiceResult WithdrawContactConsent(string code)
    {
        lock (_lock)
        {
            var normalized = (code ?? string.Empty).Trim().ToUpperInvariant();
            var foundReport = _reports.FirstOrDefault(r => r.ReferenceCode.Equals(normalized, StringComparison.OrdinalIgnoreCase));
            if (foundReport == null) return ServiceResult.Fail("Code not found.");

            var contactConsents = _consents
                .Where(cn => cn.ReportId == foundReport.ReportId && (cn.ConsentType == "Contact" || cn.ConsentType == "VictimContact"))
                .ToList();

            if (contactConsents.All(cn => cn.WithdrawnAt.HasValue))
            {
                return ServiceResult.Fail("Contact consent has already been withdrawn.");
            }

            var linkedCase = _cases.FirstOrDefault(c => c.ReportId == foundReport.ReportId);
            var now = DateTime.UtcNow;
            foreach (var cn in contactConsents)
            {
                cn.WithdrawnAt ??= now;
            }

            AppendAuditUnsafe(
                "Reporter",
                "ConsentWithdrawn",
                "ConsentRecord",
                linkedCase?.CaseNumber ?? foundReport.ReportId,
                oldValue: "Granted",
                newValue: "Withdrawn");

            return new ServiceResult { Ok = true, WithdrawnAt = now };
        }
    }

    public (ServiceResult Result, StaffUser? PendingUser) StaffAuthStep1(string email, string password)
    {
        lock (_lock)
        {
            var normalized = (email ?? string.Empty).Trim().ToLowerInvariant();
            var user = _staffUsers.FirstOrDefault(u => u.Email.Equals(normalized, StringComparison.OrdinalIgnoreCase));
            if (user == null)
            {
                AppendAuditUnsafe("System", "LoginFailed", "User", normalized);
                return (ServiceResult.Fail("Invalid credentials. Please check your email and password."), null);
            }

            if (user.Status != SagipConstants.UserStatusActive)
            {
                var msg = user.Status == SagipConstants.UserStatusPending
                    ? "This account is pending setup via its one-time link."
                    : "This account has been deactivated. Contact your administrator.";
                return (ServiceResult.Fail(msg), null);
            }

            if (user.LockoutUntil.HasValue && user.LockoutUntil.Value > DateTime.UtcNow)
            {
                return (ServiceResult.Fail("Account temporarily locked. Please try again later."), null);
            }

            if (string.IsNullOrWhiteSpace(password) || password.Trim().Length < 6)
            {
                user.FailedLoginCount++;
                var threshold = Math.Max(3, _settings.LockoutThreshold);
                var duration = Math.Max(5, _settings.LockoutDurationMinutes);
                if (user.FailedLoginCount >= threshold)
                {
                    user.LockoutUntil = DateTime.UtcNow.AddMinutes(duration);
                }

                AppendAuditUnsafe(
                    "User",
                    "LoginFailed",
                    "User",
                    user.UserId,
                    user.UserId,
                    user.FullName,
                    newValue: user.LockoutUntil.HasValue ? "Locked" : $"Attempt {user.FailedLoginCount}");

                return (ServiceResult.Fail(user.LockoutUntil.HasValue
                    ? "Account temporarily locked. Please try again later."
                    : "Invalid credentials. Please try again."), null);
            }

            return (ServiceResult.Success(), user);
        }
    }

    public (ServiceResult Result, StaffUser? SignedInUser) StaffAuthStep2(string pendingUserId, string code)
    {
        lock (_lock)
        {
            var user = _staffUsers.FirstOrDefault(u => u.UserId == pendingUserId);
            if (user == null || user.Status != SagipConstants.UserStatusActive)
            {
                return (ServiceResult.Fail("Sign-in session expired. Start again."), null);
            }

            if (!Regex.IsMatch((code ?? string.Empty).Trim(), @"^\d{6}$"))
            {
                return (ServiceResult.Fail("Please enter the 6-digit verification code."), null);
            }

            user.FailedLoginCount = 0;
            user.LockoutUntil = null;
            user.LastLoginAt = DateTime.UtcNow;

            AppendAuditUnsafe("User", "Login", "Session", user.UserId, user.UserId, user.FullName);
            return (ServiceResult.Success(), user);
        }
    }

    public (ServiceResult Result, StaffUser? SignedInUser) EnrollPendingAuthenticator(string? pendingUserId, string code)
    {
        lock (_lock)
        {
            if (!Regex.IsMatch((code ?? string.Empty).Trim(), @"^\d{6}$"))
            {
                return (ServiceResult.Fail("Please enter the 6-digit code from your authenticator app."), null);
            }

            if (!string.IsNullOrEmpty(pendingUserId))
            {
                var user = _staffUsers.FirstOrDefault(u => u.UserId == pendingUserId);
                if (user != null)
                {
                    user.MfaMethod = SagipConstants.MfaAuthenticator;
                    user.Status = SagipConstants.UserStatusActive;
                    user.RequiresEnrollment = false;
                    user.LastLoginAt = DateTime.UtcNow;

                    AppendAuditUnsafe("User", "Login", "Session", user.UserId, user.UserId, user.FullName, newValue: "Authenticator enrolled");
                    return (ServiceResult.Success(), user);
                }
            }

            return (ServiceResult.Success(), null);
        }
    }

    public (ServiceResult Result, string? IssuedToken) RequestPasswordReset(string email)
    {
        lock (_lock)
        {
            var normalized = (email ?? string.Empty).Trim().ToLowerInvariant();
            var matched = _staffUsers.FirstOrDefault(u => u.Email.Equals(normalized, StringComparison.OrdinalIgnoreCase));
            string? token = null;
            if (matched != null)
            {
                token = GenerateReferenceCode();
                matched.SetupToken = token;
                matched.SetupTokenExpiresAt = DateTime.UtcNow.AddHours(1);

                AppendAuditUnsafe("System", "PasswordReset", "StaffAccount", matched.UserId, matched.UserId, matched.FullName, newValue: "Self-service reset link requested");
            }
            return (ServiceResult.Success(), token);
        }
    }

    public ServiceResult ResetPasswordWithToken(string token, string newPassword)
    {
        lock (_lock)
        {
            var cleaned = (token ?? string.Empty).Trim();
            if (string.IsNullOrEmpty(cleaned) || cleaned.Equals("EXPIRED", StringComparison.OrdinalIgnoreCase))
            {
                return ServiceResult.Fail("This single-use reset link has expired or has already been used.");
            }
            if (string.IsNullOrWhiteSpace(newPassword) || newPassword.Trim().Length < 8)
            {
                return ServiceResult.Fail("Please choose a password of at least 8 characters.");
            }

            var matched = _staffUsers.FirstOrDefault(u => string.Equals(u.SetupToken, cleaned, StringComparison.OrdinalIgnoreCase));
            if (matched != null)
            {
                if (matched.SetupTokenExpiresAt.HasValue && matched.SetupTokenExpiresAt.Value < DateTime.UtcNow)
                {
                    return ServiceResult.Fail("This single-use reset link has expired or has already been used.");
                }
                matched.Status = SagipConstants.UserStatusActive;
                matched.FailedLoginCount = 0;
                matched.LockoutUntil = null;
                matched.SetupToken = null;
                matched.SetupTokenExpiresAt = null;

                AppendAuditUnsafe("User", "PasswordReset", "StaffAccount", matched.UserId, matched.UserId, matched.FullName, newValue: "Password updated");
                return ServiceResult.Success();
            }

            // Allow the demo reset token for walkthrough consistency
            if (cleaned.Equals("SAGIP-RESET-2026", StringComparison.OrdinalIgnoreCase))
            {
                AppendAuditUnsafe("System", "PasswordReset", "StaffAccount", "demo-reset", newValue: "Password updated");
                return ServiceResult.Success();
            }

            return ServiceResult.Fail("This single-use reset link has expired or has already been used.");
        }
    }

    public StaffUser? QuickDemoStaffLogin(string email)
    {
        lock (_lock)
        {
            var normalized = (email ?? string.Empty).Trim().ToLowerInvariant();
            var user = _staffUsers.FirstOrDefault(u => u.Email.Equals(normalized, StringComparison.OrdinalIgnoreCase));
            if (user == null || user.Status != SagipConstants.UserStatusActive) return null;

            user.FailedLoginCount = 0;
            user.LockoutUntil = null;
            user.LastLoginAt = DateTime.UtcNow;

            AppendAuditUnsafe("User", "Login", "Session", user.UserId, user.UserId, user.FullName, newValue: "Demo Quick Sign-In");
            return user;
        }
    }

    public ServiceResult CompleteStaffSetup(string token)
    {
        lock (_lock)
        {
            var cleaned = (token ?? string.Empty).Replace("?setup=", string.Empty).Trim();
            var target = _staffUsers.FirstOrDefault(u => string.Equals(u.SetupToken, cleaned, StringComparison.OrdinalIgnoreCase));
            if (target == null || (target.SetupTokenExpiresAt.HasValue && target.SetupTokenExpiresAt.Value < DateTime.UtcNow))
            {
                return ServiceResult.Fail("This link has expired. Please ask your administrator for a new one.");
            }

            target.Status = SagipConstants.UserStatusActive;
            target.RequiresEnrollment = true;
            target.SetupToken = null;
            target.SetupTokenExpiresAt = null;

            AppendAuditUnsafe("User", "PasswordReset", "StaffAccount", target.UserId, target.UserId, target.FullName, newValue: "Active (MFA enrollment pending)");
            return new ServiceResult { Ok = true, SetupLink = target.UserId };
        }
    }

    public void RecordLogout(StaffUser user, string? reason)
    {
        lock (_lock)
        {
            AppendAuditUnsafe("User", "Logout", "Session", user.UserId, user.UserId, user.FullName, newValue: reason);
        }
    }

    public void RecordCaseView(StaffUser actor, string caseId)
    {
        lock (_lock)
        {
            if (actor.Role != SagipConstants.RoleDeskOfficer) return;
            var target = _cases.FirstOrDefault(c => c.CaseId == caseId);
            if (target == null) return;
            AppendAuditUnsafe("User", "View", "Case", target.CaseNumber, actor.UserId, actor.FullName);
        }
    }

    public ServiceResult UpdateCaseTriage(StaffUser actor, string caseId, string urgency, List<string> abuseTypes)
    {
        lock (_lock)
        {
            if (actor.Role != SagipConstants.RoleDeskOfficer) return ServiceResult.Fail("Unauthorized action.");
            var target = _cases.FirstOrDefault(c => c.CaseId == caseId);
            if (target == null) return ServiceResult.Fail("Case not found.");
            if (!SagipConstants.AllUrgencies.Contains(urgency)) return ServiceResult.Fail("Select an urgency level manually.");

            var now = DateTime.UtcNow;
            var oldUrgency = target.Urgency ?? "Not set";
            var oldTypes = target.AbuseTypes.Count > 0 ? string.Join(", ", target.AbuseTypes) : "None";
            var cleanAbuse = abuseTypes.Where(a => SagipConstants.AllAbuseTypes.Contains(a)).Distinct().ToList();
            var newTypes = cleanAbuse.Count > 0 ? string.Join(", ", cleanAbuse) : "None";

            target.Urgency = urgency;
            target.AbuseTypes = cleanAbuse;
            target.LastActivityAt = now;

            if (oldUrgency != urgency)
            {
                AppendAuditUnsafe("User", "Edit", "CaseUrgency", target.CaseNumber, actor.UserId, actor.FullName, oldUrgency, urgency);
            }
            if (oldTypes != newTypes)
            {
                AppendAuditUnsafe("User", "Edit", "CaseAbuseTypes", target.CaseNumber, actor.UserId, actor.FullName, oldTypes, newTypes);
            }
            return ServiceResult.Success();
        }
    }

    public ServiceResult SaveCaseAssessment(StaffUser actor, string caseId, string outcome, string pathway, string urgency, List<string> abuseTypes, string notes)
    {
        lock (_lock)
        {
            if (actor.Role != SagipConstants.RoleDeskOfficer) return ServiceResult.Fail("Unauthorized action.");
            var target = _cases.FirstOrDefault(c => c.CaseId == caseId);
            if (target == null) return ServiceResult.Fail("Case not found.");
            if (!SagipConstants.AllUrgencies.Contains(urgency)) return ServiceResult.Fail("Select an urgency level manually.");

            var now = DateTime.UtcNow;
            var oldStatus = target.Status;
            var nextStatus = target.Status == SagipConstants.StatusReceived ? SagipConstants.StatusUnderAssessment : target.Status;
            var cleanAbuse = abuseTypes.Where(a => SagipConstants.AllAbuseTypes.Contains(a)).Distinct().ToList();

            target.Status = nextStatus;
            target.Urgency = urgency;
            target.AbuseTypes = cleanAbuse;
            target.AssessmentOutcome = outcome;
            target.EligibilityPathway = pathway;
            target.AssessmentNotes = (notes ?? string.Empty).Trim();
            target.LastActivityAt = now;

            if (oldStatus != nextStatus)
            {
                _statusHistory.Insert(0, new CaseStatusHistoryEntry
                {
                    HistoryId = Guid.NewGuid().ToString(),
                    CaseId = caseId,
                    FromStatus = oldStatus,
                    ToStatus = nextStatus,
                    ChangedBy = actor.UserId,
                    ChangedByName = actor.FullName,
                    ChangedAt = now,
                    Reason = outcome,
                });
                AppendAuditUnsafe("User", "StatusChange", "Case", target.CaseNumber, actor.UserId, actor.FullName, oldStatus, nextStatus);
            }

            if (!string.IsNullOrWhiteSpace(notes))
            {
                _notes.Insert(0, new CaseNote
                {
                    NoteId = Guid.NewGuid().ToString(),
                    CaseId = caseId,
                    AuthorId = actor.UserId,
                    AuthorName = actor.FullName,
                    NoteText = $"[Assessment · {outcome} · {pathway}] {notes.Trim()}",
                    CreatedAt = now,
                });
            }

            AppendAuditUnsafe("User", "Edit", "CaseAssessment", target.CaseNumber, actor.UserId, actor.FullName, newValue: $"{urgency} · {outcome}");
            return ServiceResult.Success();
        }
    }

    public ServiceResult RecordCaseReferral(StaffUser actor, string caseId, string outsideOffice, string referralDate, string purpose, string? referenceOrOfficer, string? notes)
    {
        lock (_lock)
        {
            if (actor.Role != SagipConstants.RoleDeskOfficer) return ServiceResult.Fail("Unauthorized action.");
            var target = _cases.FirstOrDefault(c => c.CaseId == caseId);
            if (target == null) return ServiceResult.Fail("Case not found.");
            if (target.Status is not (SagipConstants.StatusUnderAssessment or SagipConstants.StatusReferred or SagipConstants.StatusBpoIssued))
            {
                return ServiceResult.Fail("Case must be under assessment before recording a referral.");
            }

            var now = DateTime.UtcNow;
            var oldStatus = target.Status;
            target.Status = SagipConstants.StatusReferred;
            target.ReferralOffice = outsideOffice;
            target.ReferralDate = referralDate;
            target.ReferralPurpose = purpose;
            target.ReferralReference = string.IsNullOrWhiteSpace(referenceOrOfficer) ? null : referenceOrOfficer.Trim();
            target.ReferralNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
            target.LastActivityAt = now;

            _statusHistory.Insert(0, new CaseStatusHistoryEntry
            {
                HistoryId = Guid.NewGuid().ToString(),
                CaseId = caseId,
                FromStatus = oldStatus,
                ToStatus = SagipConstants.StatusReferred,
                ChangedBy = actor.UserId,
                ChangedByName = actor.FullName,
                ChangedAt = now,
                Reason = $"{outsideOffice} · {purpose}",
            });

            var refSuffix = !string.IsNullOrWhiteSpace(referenceOrOfficer) ? $" Ref/Officer: {referenceOrOfficer.Trim()}." : string.Empty;
            var notesSuffix = !string.IsNullOrWhiteSpace(notes) ? $" {notes.Trim()}" : string.Empty;
            _notes.Insert(0, new CaseNote
            {
                NoteId = Guid.NewGuid().ToString(),
                CaseId = caseId,
                AuthorId = actor.UserId,
                AuthorName = actor.FullName,
                NoteText = $"[Outside referral recorded — no case data sent] Referred to {outsideOffice} on {referralDate} ({purpose}).{refSuffix}{notesSuffix}",
                CreatedAt = now,
            });

            AppendAuditUnsafe("User", "StatusChange", "Case", target.CaseNumber, actor.UserId, actor.FullName, oldStatus, SagipConstants.StatusReferred);
            return ServiceResult.Success();
        }
    }

    public ServiceResult RecordCaseBpo(StaffUser actor, string caseId, string bpoReference, string issuedBy, string dateIssued, string? effectiveUntil, string? notes)
    {
        lock (_lock)
        {
            if (actor.Role != SagipConstants.RoleDeskOfficer) return ServiceResult.Fail("Unauthorized action.");
            var target = _cases.FirstOrDefault(c => c.CaseId == caseId);
            if (target == null) return ServiceResult.Fail("Case not found.");
            if (target.Status is not (SagipConstants.StatusUnderAssessment or SagipConstants.StatusReferred or SagipConstants.StatusBpoIssued))
            {
                return ServiceResult.Fail("Case must be under assessment before recording a BPO.");
            }
            if (string.IsNullOrWhiteSpace(bpoReference))
            {
                return ServiceResult.Fail("Enter the signed BPO reference number.");
            }

            var now = DateTime.UtcNow;
            var oldStatus = target.Status;
            target.Status = SagipConstants.StatusBpoIssued;
            target.BpoReference = bpoReference.Trim();
            target.BpoIssuedBy = issuedBy;
            target.BpoDateIssued = dateIssued;
            target.BpoEffectiveUntil = string.IsNullOrWhiteSpace(effectiveUntil) ? null : effectiveUntil.Trim();
            target.BpoNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
            target.LastActivityAt = now;

            _statusHistory.Insert(0, new CaseStatusHistoryEntry
            {
                HistoryId = Guid.NewGuid().ToString(),
                CaseId = caseId,
                FromStatus = oldStatus,
                ToStatus = SagipConstants.StatusBpoIssued,
                ChangedBy = actor.UserId,
                ChangedByName = actor.FullName,
                ChangedAt = now,
                Reason = $"{bpoReference.Trim()} · Issued by {issuedBy}",
            });

            var untilPart = !string.IsNullOrWhiteSpace(effectiveUntil) ? $" (effective until {effectiveUntil.Trim()})" : string.Empty;
            var notesPart = !string.IsNullOrWhiteSpace(notes) ? $" {notes.Trim()}" : string.Empty;
            _notes.Insert(0, new CaseNote
            {
                NoteId = Guid.NewGuid().ToString(),
                CaseId = caseId,
                AuthorId = actor.UserId,
                AuthorName = actor.FullName,
                NoteText = $"[BPO Issuance Recorded] {bpoReference.Trim()} issued by {issuedBy} on {dateIssued}{untilPart}.{notesPart}",
                CreatedAt = now,
            });

            AppendAuditUnsafe("User", "StatusChange", "Case", target.CaseNumber, actor.UserId, actor.FullName, oldStatus, SagipConstants.StatusBpoIssued);
            return ServiceResult.Success();
        }
    }

    public ServiceResult UpdateCaseStatus(StaffUser actor, string caseId, string newStatus, string? reason = null, string? assignOfficerId = null)
    {
        lock (_lock)
        {
            var target = _cases.FirstOrDefault(c => c.CaseId == caseId);
            if (target == null) return ServiceResult.Fail("Case not found.");

            if (actor.Role != SagipConstants.RoleDeskOfficer)
            {
                AppendAuditUnsafe("User", "AccessDenied", "CaseStatus", target.CaseNumber, actor.UserId, actor.FullName);
                return ServiceResult.Fail("Access denied");
            }

            if (target.Status == newStatus) return ServiceResult.Success();

            if (!AllowedStatusTransitions.TryGetValue(target.Status, out var allowed) || !allowed.Contains(newStatus))
            {
                return ServiceResult.Fail("Status must follow the set order.");
            }

            if (target.Status == SagipConstants.StatusClosed && newStatus == SagipConstants.StatusUnderAssessment && string.IsNullOrWhiteSpace(reason))
            {
                return ServiceResult.Fail("Please give a reason for reopening this case.");
            }

            if (newStatus == SagipConstants.StatusClosed && string.IsNullOrWhiteSpace(reason))
            {
                return ServiceResult.Fail("Please select or enter a closure reason.");
            }

            var now = DateTime.UtcNow;
            var oldStatus = target.Status;
            target.Status = newStatus;
            if (assignOfficerId != null)
            {
                target.AssignedOfficerId = string.IsNullOrWhiteSpace(assignOfficerId) ? null : assignOfficerId;
            }
            if (newStatus == SagipConstants.StatusClosed)
            {
                target.ClosureReason = reason!.Trim();
                target.ClosedAt = now;
            }
            else
            {
                target.ClosedAt = null;
            }
            target.LastActivityAt = now;

            _statusHistory.Insert(0, new CaseStatusHistoryEntry
            {
                HistoryId = Guid.NewGuid().ToString(),
                CaseId = caseId,
                FromStatus = oldStatus,
                ToStatus = newStatus,
                ChangedBy = actor.UserId,
                ChangedByName = actor.FullName,
                ChangedAt = now,
                Reason = string.IsNullOrWhiteSpace(reason) ? null : reason.Trim(),
            });

            AppendAuditUnsafe("User", "StatusChange", "Case", target.CaseNumber, actor.UserId, actor.FullName, oldStatus, newStatus);
            return ServiceResult.Success();
        }
    }

    public ServiceResult AssignCase(StaffUser actor, string caseId, string? officerId)
    {
        lock (_lock)
        {
            if (actor.Role != SagipConstants.RoleDeskOfficer) return ServiceResult.Fail("Unauthorized action.");
            var target = _cases.FirstOrDefault(c => c.CaseId == caseId);
            if (target == null) return ServiceResult.Fail("Case not found.");

            var prevName = _staffUsers.FirstOrDefault(u => u.UserId == target.AssignedOfficerId)?.FullName ?? "Unassigned";
            var cleanOfficerId = string.IsNullOrWhiteSpace(officerId) ? null : officerId;
            var nextName = _staffUsers.FirstOrDefault(u => u.UserId == cleanOfficerId)?.FullName ?? "Unassigned";

            target.AssignedOfficerId = cleanOfficerId;
            target.LastActivityAt = DateTime.UtcNow;

            AppendAuditUnsafe("User", "Edit", "CaseAssignment", target.CaseNumber, actor.UserId, actor.FullName, prevName, nextName);
            return ServiceResult.Success();
        }
    }

    public ServiceResult AddCaseNote(StaffUser actor, string caseId, string noteText)
    {
        lock (_lock)
        {
            if (actor.Role != SagipConstants.RoleDeskOfficer) return ServiceResult.Fail("Unauthorized action.");
            if (string.IsNullOrWhiteSpace(noteText)) return ServiceResult.Fail("Note text cannot be empty.");
            var target = _cases.FirstOrDefault(c => c.CaseId == caseId);
            if (target == null) return ServiceResult.Fail("Case not found.");

            var now = DateTime.UtcNow;
            _notes.Insert(0, new CaseNote
            {
                NoteId = Guid.NewGuid().ToString(),
                CaseId = caseId,
                AuthorId = actor.UserId,
                AuthorName = actor.FullName,
                NoteText = noteText.Trim(),
                CreatedAt = now,
            });
            target.LastActivityAt = now;

            AppendAuditUnsafe("User", "Create", "CaseNote", target.CaseNumber, actor.UserId, actor.FullName);
            return ServiceResult.Success();
        }
    }

    public ServiceResult FlagConflictOfInterest(StaffUser actor, string caseId)
    {
        lock (_lock)
        {
            if (actor.Role != SagipConstants.RoleDeskOfficer) return ServiceResult.Fail("Unauthorized action.");
            var target = _cases.FirstOrDefault(c => c.CaseId == caseId);
            if (target == null) return ServiceResult.Fail("Case not found.");

            target.AssignedOfficerId = null;
            if (!target.ConflictFlaggedByIds.Contains(actor.UserId))
            {
                target.ConflictFlaggedByIds.Add(actor.UserId);
            }
            target.LastActivityAt = DateTime.UtcNow;

            AppendAuditUnsafe("User", "Edit", "ConflictOfInterest", target.CaseNumber, actor.UserId, actor.FullName, newValue: "Officer access removed · Unassigned");
            return ServiceResult.Success();
        }
    }

    public ServiceResult CreateStaffAccount(StaffUser actor, string fullName, string email, string role, string mfaMethod)
    {
        lock (_lock)
        {
            if (actor.Role != SagipConstants.RoleAdministrator) return ServiceResult.Fail("Unauthorized action.");
            if (string.IsNullOrWhiteSpace(fullName) || string.IsNullOrWhiteSpace(email))
            {
                return ServiceResult.Fail("Please fill in all required fields.");
            }
            var cleanEmail = email.Trim().ToLowerInvariant();
            if (_staffUsers.Any(u => u.Email.Equals(cleanEmail, StringComparison.OrdinalIgnoreCase)))
            {
                return ServiceResult.Fail("An account with this email already exists.");
            }

            var token = GenerateReferenceCode();
            var effectiveRole = role == SagipConstants.RoleAdministrator ? SagipConstants.RoleAdministrator : SagipConstants.RoleDeskOfficer;
            var effectiveMfa = effectiveRole == SagipConstants.RoleAdministrator ? SagipConstants.MfaAuthenticator : mfaMethod;

            var newUser = new StaffUser
            {
                UserId = Guid.NewGuid().ToString(),
                FullName = fullName.Trim(),
                Email = cleanEmail,
                Role = effectiveRole,
                MfaMethod = effectiveMfa,
                Status = SagipConstants.UserStatusPending,
                FailedLoginCount = 0,
                CreatedAt = DateTime.UtcNow,
                SetupToken = token,
                SetupTokenExpiresAt = DateTime.UtcNow.AddHours(24),
                RequiresEnrollment = true,
            };

            _staffUsers.Add(newUser);
            AppendAuditUnsafe("User", "Create", "StaffAccount", newUser.UserId, actor.UserId, actor.FullName, newValue: $"{effectiveRole} · Pending");

            return new ServiceResult { Ok = true, SetupLink = token };
        }
    }

    public ServiceResult RevokeStaffInvite(StaffUser actor, string userId)
    {
        lock (_lock)
        {
            if (actor.Role != SagipConstants.RoleAdministrator) return ServiceResult.Fail("Unauthorized action.");
            var target = _staffUsers.FirstOrDefault(u => u.UserId == userId && u.Status == SagipConstants.UserStatusPending);
            if (target == null) return ServiceResult.Fail("Pending invitation not found.");

            _staffUsers.Remove(target);
            AppendAuditUnsafe("User", "Delete", "StaffInvite", target.Email, actor.UserId, actor.FullName, "Pending", "Revoked");
            return ServiceResult.Success();
        }
    }

    public ServiceResult ToggleStaffActive(StaffUser actor, string userId)
    {
        lock (_lock)
        {
            if (actor.Role != SagipConstants.RoleAdministrator) return ServiceResult.Fail("Unauthorized action.");
            var target = _staffUsers.FirstOrDefault(u => u.UserId == userId);
            if (target == null) return ServiceResult.Fail("Account not found.");

            var prevStatus = target.Status;
            var nextStatus = target.Status == SagipConstants.UserStatusActive
                ? SagipConstants.UserStatusInactive
                : SagipConstants.UserStatusActive;

            if (target.Role == SagipConstants.RoleAdministrator && nextStatus == SagipConstants.UserStatusInactive)
            {
                var activeAdmins = _staffUsers.Count(u => u.Role == SagipConstants.RoleAdministrator && u.Status == SagipConstants.UserStatusActive);
                if (activeAdmins <= 1)
                {
                    return ServiceResult.Fail("The system must always keep at least one active administrator.");
                }
            }

            target.Status = nextStatus;

            if (target.Role == SagipConstants.RoleDeskOfficer && nextStatus == SagipConstants.UserStatusInactive)
            {
                var now = DateTime.UtcNow;
                foreach (var c in _cases.Where(c => c.AssignedOfficerId == userId && c.Status != SagipConstants.StatusClosed))
                {
                    c.AssignedOfficerId = null;
                    c.LastActivityAt = now;
                }
            }

            AppendAuditUnsafe("User", "Edit", "StaffAccount", userId, actor.UserId, actor.FullName, prevStatus, nextStatus);
            return ServiceResult.Success();
        }
    }

    public ServiceResult SendStaffResetLink(StaffUser actor, string userId)
    {
        lock (_lock)
        {
            if (actor.Role != SagipConstants.RoleAdministrator) return ServiceResult.Fail("Unauthorized action.");
            var target = _staffUsers.FirstOrDefault(u => u.UserId == userId);
            if (target == null) return ServiceResult.Fail("Account not found.");

            var token = GenerateReferenceCode();
            target.SetupToken = token;
            target.SetupTokenExpiresAt = DateTime.UtcNow.AddHours(24);

            AppendAuditUnsafe("User", "PasswordReset", "StaffAccount", userId, actor.UserId, actor.FullName, newValue: "One-time reset link issued");
            return new ServiceResult { Ok = true, SetupLink = token };
        }
    }

    public ServiceResult SaveSupportContact(StaffUser actor, SupportContact contact)
    {
        lock (_lock)
        {
            if (actor.Role != SagipConstants.RoleAdministrator) return ServiceResult.Fail("Unauthorized action.");
            if (string.IsNullOrWhiteSpace(contact.OfficeNameEn)) return ServiceResult.Fail("Office name (EN) is required.");

            var now = DateTime.UtcNow;
            var existing = !string.IsNullOrWhiteSpace(contact.ContactId)
                ? _supportContacts.FirstOrDefault(sc => sc.ContactId == contact.ContactId)
                : null;

            if (existing != null)
            {
                existing.OfficeNameEn = contact.OfficeNameEn.Trim();
                existing.OfficeNameFil = string.IsNullOrWhiteSpace(contact.OfficeNameFil) ? contact.OfficeNameEn.Trim() : contact.OfficeNameFil.Trim();
                existing.CategoryEn = string.IsNullOrWhiteSpace(contact.CategoryEn) ? existing.CategoryEn : contact.CategoryEn.Trim();
                existing.CategoryFil = string.IsNullOrWhiteSpace(contact.CategoryFil) ? existing.CategoryFil : contact.CategoryFil.Trim();
                existing.Phone = contact.Phone.Trim();
                existing.HoursEn = contact.HoursEn.Trim();
                existing.HoursFil = string.IsNullOrWhiteSpace(contact.HoursFil) ? contact.HoursEn.Trim() : contact.HoursFil.Trim();
                existing.AddressEn = contact.AddressEn?.Trim();
                existing.AddressFil = string.IsNullOrWhiteSpace(contact.AddressFil) ? contact.AddressEn?.Trim() : contact.AddressFil.Trim();
                existing.GuidanceEn = contact.GuidanceEn?.Trim();
                existing.GuidanceFil = string.IsNullOrWhiteSpace(contact.GuidanceFil) ? contact.GuidanceEn?.Trim() : contact.GuidanceFil.Trim();
                existing.PublicationStatus = contact.PublicationStatus == "Draft" ? "Draft" : "Published";
                existing.UpdatedAt = now;

                AppendAuditUnsafe("User", "SettingChange", "SupportContact", existing.ContactId, actor.UserId, actor.FullName, newValue: existing.OfficeNameEn);
            }
            else
            {
                var id = Guid.NewGuid().ToString();
                var created = new SupportContact
                {
                    ContactId = id,
                    OfficeNameEn = contact.OfficeNameEn.Trim(),
                    OfficeNameFil = string.IsNullOrWhiteSpace(contact.OfficeNameFil) ? contact.OfficeNameEn.Trim() : contact.OfficeNameFil.Trim(),
                    CategoryEn = string.IsNullOrWhiteSpace(contact.CategoryEn) ? "Support Office" : contact.CategoryEn.Trim(),
                    CategoryFil = string.IsNullOrWhiteSpace(contact.CategoryFil) ? "Tanggapan ng Suporta" : contact.CategoryFil.Trim(),
                    Phone = contact.Phone.Trim(),
                    HoursEn = contact.HoursEn.Trim(),
                    HoursFil = string.IsNullOrWhiteSpace(contact.HoursFil) ? contact.HoursEn.Trim() : contact.HoursFil.Trim(),
                    AddressEn = contact.AddressEn?.Trim(),
                    AddressFil = string.IsNullOrWhiteSpace(contact.AddressFil) ? contact.AddressEn?.Trim() : contact.AddressFil.Trim(),
                    GuidanceEn = contact.GuidanceEn?.Trim(),
                    GuidanceFil = string.IsNullOrWhiteSpace(contact.GuidanceFil) ? contact.GuidanceEn?.Trim() : contact.GuidanceFil.Trim(),
                    PublicationStatus = contact.PublicationStatus == "Draft" ? "Draft" : "Published",
                    DisplayOrder = _supportContacts.Count + 1,
                    IsActive = true,
                    UpdatedAt = now,
                };
                _supportContacts.Add(created);
                AppendAuditUnsafe("User", "Create", "SupportContact", id, actor.UserId, actor.FullName, newValue: created.OfficeNameEn);
            }

            return ServiceResult.Success();
        }
    }

    public ServiceResult UpdateSystemSettings(StaffUser actor, SystemSettings newSettings)
    {
        lock (_lock)
        {
            if (actor.Role != SagipConstants.RoleAdministrator) return ServiceResult.Fail("Unauthorized action.");

            _settings.BarangayName = newSettings.BarangayName?.Trim() ?? string.Empty;
            _settings.ReceivingOfficeName = string.IsNullOrWhiteSpace(newSettings.ReceivingOfficeName) ? _settings.ReceivingOfficeName : newSettings.ReceivingOfficeName.Trim();
            _settings.DpoName = string.IsNullOrWhiteSpace(newSettings.DpoName) ? _settings.DpoName : newSettings.DpoName.Trim();
            _settings.RetentionYears = Math.Max(1, newSettings.RetentionYears);
            _settings.SessionTimeoutMinutes = Math.Clamp(newSettings.SessionTimeoutMinutes, 5, 60);
            _settings.AlertThresholdHours = Math.Max(1, newSettings.AlertThresholdHours);
            _settings.LockoutThreshold = Math.Clamp(newSettings.LockoutThreshold, 3, 10);
            _settings.LockoutDurationMinutes = Math.Clamp(newSettings.LockoutDurationMinutes, 5, 60);
            _settings.AllowThirdPartyReports = newSettings.AllowThirdPartyReports;
            _settings.RequireContactConsent = newSettings.RequireContactConsent;
            _settings.SmallCountSuppression = newSettings.SmallCountSuppression;

            AppendAuditUnsafe("User", "SettingChange", "SystemSettings", "barangay_config", actor.UserId, actor.FullName, newValue: string.IsNullOrEmpty(_settings.BarangayName) ? "System settings updated" : _settings.BarangayName);
            return ServiceResult.Success();
        }
    }

    public ServiceResult AttemptAdminCaseAccess(StaffUser actor, string caseNumber)
    {
        lock (_lock)
        {
            AppendAuditUnsafe("User", "AccessDenied", "CaseNarrative", caseNumber, actor.UserId, actor.FullName);
            return ServiceResult.Fail("Access denied");
        }
    }
}
