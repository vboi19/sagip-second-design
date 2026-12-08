using System.Text;
using Microsoft.AspNetCore.Mvc;
using Sagip.Models;
using Sagip.Services;

namespace Sagip.Controllers;

public class DeskController(ISagipStore store) : SagipControllerBase(store)
{
    private (StaffUser? User, IActionResult? Redirect) RequireDeskOfficer()
    {
        var user = GetAuthenticatedStaff(out var timedOut);
        if (user == null)
        {
            return (null, RedirectToAction("Index", "StaffAuth", new { subView = timedOut ? "expired" : "login" }));
        }
        if (user.Role != SagipConstants.RoleDeskOfficer)
        {
            // Server-side RA 10173 role separation guard
            Store.AttemptAdminCaseAccess(user, "DeskWorkspace");
            TempData["FeedbackType"] = "err";
            TempData["FeedbackText"] = "Access denied: Administrators cannot open case files or desk logbook records.";
            return (null, RedirectToAction("Index", "Admin", new { tab = "audit" }));
        }
        return (user, null);
    }

    private static string FormatIdleHours(DateTime lastActivityUtc)
    {
        var diff = DateTime.UtcNow - lastActivityUtc;
        var hrs = Math.Max(0, (int)Math.Floor(diff.TotalHours));
        if (hrs < 1)
        {
            var mins = Math.Max(1, (int)Math.Floor(diff.TotalMinutes));
            return $"{mins}m";
        }
        if (hrs < 48) return $"{hrs}h";
        return $"{hrs / 24}d";
    }

    [HttpGet]
    public IActionResult Index(string filter = "all", string search = "", string period = "all", string category = "All", string query = "")
    {
        var (user, redirect) = RequireDeskOfficer();
        if (redirect != null || user == null) return redirect!;

        var settings = Store.GetSettings();
        var cases = Store.GetCases().Where(c => !c.ConflictFlaggedByIds.Contains(user.UserId)).ToList();
        var reports = Store.GetReports();
        var staffUsers = Store.GetStaffUsers();
        var alerts = Store.ComputeAlerts();
        var alertIds = alerts.Select(a => a.CaseId).ToHashSet();

        var openCases = cases.Where(c => c.Status != SagipConstants.StatusClosed).ToList();

        var normalizedFilter = filter is "all" or "mine" or "unassigned" or "idle" or "closed" or "stats" or "contacts"
            ? filter
            : "all";

        var filtered = cases.Where(c =>
        {
            if (normalizedFilter == "all" && c.Status == SagipConstants.StatusClosed) return false;
            if (normalizedFilter == "mine" && (c.AssignedOfficerId != user.UserId || c.Status == SagipConstants.StatusClosed)) return false;
            if (normalizedFilter == "unassigned" && (!string.IsNullOrEmpty(c.AssignedOfficerId) || c.Status == SagipConstants.StatusClosed)) return false;
            if (normalizedFilter == "idle" && (!alertIds.Contains(c.CaseId) || c.Status == SagipConstants.StatusClosed)) return false;
            if (normalizedFilter == "closed" && c.Status != SagipConstants.StatusClosed) return false;

            if (!string.IsNullOrWhiteSpace(search))
            {
                var q = search.Trim().ToLowerInvariant();
                var rep = reports.FirstOrDefault(r => r.ReportId == c.ReportId);
                return c.CaseNumber.ToLowerInvariant().Contains(q)
                    || (rep?.ReferenceCode.ToLowerInvariant().Contains(q) ?? false)
                    || c.Status.ToLowerInvariant().Contains(q);
            }
            return true;
        }).Select(c =>
        {
            var rep = reports.FirstOrDefault(r => r.ReportId == c.ReportId);
            var officer = staffUsers.FirstOrDefault(u => u.UserId == c.AssignedOfficerId);
            return new DeskQueueRowViewModel
            {
                Case = c,
                ReferenceCode = rep?.ReferenceCode ?? "—",
                AssignedOfficerName = officer?.FullName,
                IsIdleAlert = alertIds.Contains(c.CaseId) && c.Status != SagipConstants.StatusClosed,
                IdleDisplay = FormatIdleHours(c.LastActivityAt),
            };
        }).ToList();

        var vm = new DeskWorkspaceViewModel
        {
            CurrentUser = user,
            Settings = settings,
            FilterTab = normalizedFilter,
            SearchQuery = search ?? string.Empty,
            OpenCasesCount = openCases.Count,
            UnderAssessmentCount = openCases.Count(c => c.Status == SagipConstants.StatusUnderAssessment),
            BpoIssuedCount = cases.Count(c => c.Status == SagipConstants.StatusBpoIssued),
            UnassignedCount = openCases.Count(c => string.IsNullOrEmpty(c.AssignedOfficerId)),
            IdleOverThresholdCount = openCases.Count(c => alertIds.Contains(c.CaseId)),
            Queue = filtered,
            Stats = normalizedFilter == "stats"
                ? Store.BuildStatsViewModel(period, "/Desk?filter=stats", "/Desk/ExportStatsCsv")
                : null,
            Contacts = normalizedFilter == "contacts"
                ? Store.BuildDirectoryViewModel(CurrentLanguage, category, query, embedded: true, formAction: "/Desk?filter=contacts")
                : null,
            FeedbackType = TempData["FeedbackType"] as string,
            FeedbackText = TempData["FeedbackText"] as string,
        };

        ViewData["Settings"] = settings;
        ViewData["CurrentUser"] = user;
        ViewData["StaffWorkspaceTitle"] = "SAGIP · Desk logbook";
        return View(vm);
    }

    [HttpGet]
    public IActionResult ExportStatsCsv(string period = "all")
    {
        var (user, redirect) = RequireDeskOfficer();
        if (redirect != null || user == null) return redirect!;

        var csv = Store.BuildStatsCsv(period);
        if (csv == null)
        {
            TempData["FeedbackType"] = "err";
            TempData["FeedbackText"] = "Export blocked: small-cell suppression is active for this period.";
            return RedirectToAction(nameof(Index), new { filter = "stats", period });
        }

        return File(Encoding.UTF8.GetBytes(csv), "text/csv; charset=utf-8", $"sagip-anonymized-stats-{period}.csv");
    }

    [HttpGet]
    public IActionResult CaseFile(string id, string folderTab = "triage", bool skipAudit = false)
    {
        var (user, redirect) = RequireDeskOfficer();
        if (redirect != null || user == null) return redirect!;

        var c = Store.GetCases().FirstOrDefault(x => x.CaseId == id && !x.ConflictFlaggedByIds.Contains(user.UserId));
        if (c == null) return RedirectToAction(nameof(Index));

        var rep = Store.GetReports().FirstOrDefault(r => r.ReportId == c.ReportId);
        if (rep == null) return RedirectToAction(nameof(Index));

        if (!skipAudit)
        {
            Store.RecordCaseView(user, c.CaseId);
        }

        var consents = Store.GetConsents();
        var notes = Store.GetNotesForCase(c.CaseId);
        var history = Store.GetStatusHistoryForCase(c.CaseId);

        var timeline = notes.Select(n => new CaseTimelineItem
        {
            Id = n.NoteId,
            Date = n.CreatedAt,
            Actor = n.AuthorName,
            Text = n.NoteText,
            Kind = "note",
        }).Concat(history.Select(h => new CaseTimelineItem
        {
            Id = h.HistoryId,
            Date = h.ChangedAt,
            Actor = h.ChangedByName ?? "System",
            Text = $"{(string.IsNullOrEmpty(h.FromStatus) ? string.Empty : $"{h.FromStatus} → ")}{h.ToStatus}{(string.IsNullOrEmpty(h.Reason) ? string.Empty : $" — {h.Reason}")}",
            Kind = "status",
        })).OrderByDescending(x => x.Date).ToList();

        var settings = Store.GetSettings();
        ViewData["Settings"] = settings;
        ViewData["CurrentUser"] = user;
        ViewData["StaffWorkspaceTitle"] = "SAGIP · Desk logbook";

        return View(new CaseFileViewModel
        {
            CurrentUser = user,
            Settings = settings,
            Case = c,
            Report = rep,
            ContactConsent = consents.FirstOrDefault(cn => cn.ReportId == rep.ReportId && cn.ConsentType == "Contact"),
            VictimConsent = consents.FirstOrDefault(cn => cn.ReportId == rep.ReportId && cn.ConsentType == "VictimContact"),
            ActiveOfficers = Store.GetStaffUsers().Where(u => u.Role == SagipConstants.RoleDeskOfficer && u.Status == SagipConstants.UserStatusActive).ToList(),
            Timeline = timeline,
            FolderTab = folderTab is "triage" or "bpo" or "referral" or "close" ? folderTab : "triage",
            FeedbackType = TempData["FeedbackType"] as string,
            FeedbackText = TempData["FeedbackText"] as string,
        });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult UpdateStatus(string caseId, string newStatus, string folderTab = "triage")
    {
        var (user, redirect) = RequireDeskOfficer();
        if (redirect != null || user == null) return redirect!;

        var currentCase = Store.GetCases().FirstOrDefault(c => c.CaseId == caseId);
        if (currentCase == null) return RedirectToAction(nameof(Index));

        if (newStatus == SagipConstants.StatusClosed)
        {
            TempData["FeedbackType"] = "err";
            TempData["FeedbackText"] = "Use the Close folder tab on the right to record a required closure reason.";
            return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab = "close", skipAudit = true });
        }
        if (currentCase.Status == SagipConstants.StatusClosed && newStatus == SagipConstants.StatusUnderAssessment)
        {
            TempData["FeedbackType"] = "err";
            TempData["FeedbackText"] = "Use the Reopen folder tab on the right to provide a reopen reason.";
            return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab = "close", skipAudit = true });
        }

        var res = Store.UpdateCaseStatus(user, caseId, newStatus);
        TempData["FeedbackType"] = res.Ok ? "ok" : "err";
        TempData["FeedbackText"] = res.Ok ? $"Case status updated to {newStatus} and audit logged." : (res.Error ?? "Could not update status.");
        return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab, skipAudit = true });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult AssignOfficer(string caseId, string? officerId, string folderTab = "triage")
    {
        var (user, redirect) = RequireDeskOfficer();
        if (redirect != null || user == null) return redirect!;

        var res = Store.AssignCase(user, caseId, officerId);
        TempData["FeedbackType"] = res.Ok ? "ok" : "err";
        TempData["FeedbackText"] = res.Ok ? "Assigned officer updated and audit logged." : (res.Error ?? "Could not update assignment.");
        return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab, skipAudit = true });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult FlagConflict(string caseId)
    {
        var (user, redirect) = RequireDeskOfficer();
        if (redirect != null || user == null) return redirect!;

        var res = Store.FlagConflictOfInterest(user, caseId);
        if (res.Ok)
        {
            TempData["FeedbackType"] = "ok";
            TempData["FeedbackText"] = "Conflict of interest recorded. Your access to that case has been removed and it has been unassigned.";
        }
        return RedirectToAction(nameof(Index));
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult AddNote(string caseId, string noteText, string folderTab = "triage")
    {
        var (user, redirect) = RequireDeskOfficer();
        if (redirect != null || user == null) return redirect!;

        var res = Store.AddCaseNote(user, caseId, noteText);
        TempData["FeedbackType"] = res.Ok ? "ok" : "err";
        TempData["FeedbackText"] = res.Ok ? "Case note appended and audit logged." : (res.Error ?? "Could not save note.");
        return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab, skipAudit = true });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult SaveTriage(
        string caseId,
        string? urgency,
        List<string>? abuseTypes,
        string assessOutcome,
        string assessPathway,
        string? assessNotes,
        bool assessConfirm)
    {
        var (user, redirect) = RequireDeskOfficer();
        if (redirect != null || user == null) return redirect!;

        if (string.IsNullOrWhiteSpace(urgency))
        {
            TempData["FeedbackType"] = "err";
            TempData["FeedbackText"] = "Select an urgency level manually.";
            return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab = "triage", skipAudit = true });
        }

        var cleanAbuse = abuseTypes ?? [];
        if (assessConfirm)
        {
            var res = Store.SaveCaseAssessment(user, caseId, assessOutcome, assessPathway, urgency, cleanAbuse, assessNotes ?? string.Empty);
            TempData["FeedbackType"] = res.Ok ? "ok" : "err";
            TempData["FeedbackText"] = res.Ok
                ? "Triage & full assessment saved. Case moved to Under Assessment."
                : (res.Error ?? "Could not save assessment.");
        }
        else
        {
            var res = Store.UpdateCaseTriage(user, caseId, urgency, cleanAbuse);
            TempData["FeedbackType"] = res.Ok ? "ok" : "err";
            TempData["FeedbackText"] = res.Ok
                ? "Manual triage urgency & abuse types saved to audit log."
                : (res.Error ?? "Could not save triage.");
        }

        return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab = "triage", skipAudit = true });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult RecordBpo(
        string caseId,
        string bpoRef,
        string bpoIssuer,
        string bpoDate,
        string? bpoUntil,
        string? bpoNotes,
        bool bpoConfirm)
    {
        var (user, redirect) = RequireDeskOfficer();
        if (redirect != null || user == null) return redirect!;

        if (!bpoConfirm)
        {
            TempData["FeedbackType"] = "err";
            TempData["FeedbackText"] = "Confirm that you verified the issuing official and order details.";
            return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab = "bpo", skipAudit = true });
        }

        var res = Store.RecordCaseBpo(user, caseId, bpoRef, bpoIssuer, bpoDate, bpoUntil, bpoNotes);
        TempData["FeedbackType"] = res.Ok ? "ok" : "err";
        TempData["FeedbackText"] = res.Ok
            ? $"BPO ({bpoRef.Trim()}) recorded. Status updated to BPO Issued."
            : (res.Error ?? "Could not record BPO.");
        return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab = "bpo", skipAudit = true });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult RecordReferral(
        string caseId,
        string refOffice,
        string refDate,
        string refPurpose,
        string? refNumber,
        string? refNotes,
        bool refConfirm)
    {
        var (user, redirect) = RequireDeskOfficer();
        if (redirect != null || user == null) return redirect!;

        if (!refConfirm)
        {
            TempData["FeedbackType"] = "err";
            TempData["FeedbackText"] = "Confirm that you understand SAGIP records referrals without transmitting data.";
            return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab = "referral", skipAudit = true });
        }

        var res = Store.RecordCaseReferral(user, caseId, refOffice, refDate, refPurpose, refNumber, refNotes);
        TempData["FeedbackType"] = res.Ok ? "ok" : "err";
        TempData["FeedbackText"] = res.Ok
            ? $"Outside referral to {refOffice} recorded. Status updated to Referred."
            : (res.Error ?? "Could not record referral.");
        return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab = "referral", skipAudit = true });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult CloseCase(string caseId, string closeReasonType, string? closeExplanation, bool closeConfirm)
    {
        var (user, redirect) = RequireDeskOfficer();
        if (redirect != null || user == null) return redirect!;

        var c = Store.GetCases().FirstOrDefault(x => x.CaseId == caseId);
        if (c == null) return RedirectToAction(nameof(Index));

        if (c.Status == SagipConstants.StatusReceived)
        {
            TempData["FeedbackType"] = "err";
            TempData["FeedbackText"] = "Move the case to Under Assessment before closing it.";
            return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab = "close", skipAudit = true });
        }

        if (!closeConfirm)
        {
            TempData["FeedbackType"] = "err";
            TempData["FeedbackText"] = "Confirm that you reviewed outstanding actions and contact rules.";
            return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab = "close", skipAudit = true });
        }

        var fullReason = !string.IsNullOrWhiteSpace(closeExplanation)
            ? $"{closeReasonType}: {closeExplanation.Trim()}"
            : closeReasonType;

        var res = Store.UpdateCaseStatus(user, caseId, SagipConstants.StatusClosed, fullReason);
        TempData["FeedbackType"] = res.Ok ? "ok" : "err";
        TempData["FeedbackText"] = res.Ok ? "Case closed and archived per retention policy." : (res.Error ?? "Could not close case.");
        return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab = "close", skipAudit = true });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult ReopenCase(string caseId, string reopenReason, string reopenOfficerId)
    {
        var (user, redirect) = RequireDeskOfficer();
        if (redirect != null || user == null) return redirect!;

        if (string.IsNullOrWhiteSpace(reopenReason))
        {
            TempData["FeedbackType"] = "err";
            TempData["FeedbackText"] = "Provide a factual reason for reopening.";
            return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab = "close", skipAudit = true });
        }

        var res = Store.UpdateCaseStatus(user, caseId, SagipConstants.StatusUnderAssessment, reopenReason, reopenOfficerId);
        TempData["FeedbackType"] = res.Ok ? "ok" : "err";
        TempData["FeedbackText"] = res.Ok
            ? "Case reopened to Under Assessment with prior history preserved."
            : (res.Error ?? "Could not reopen case.");
        return RedirectToAction(nameof(CaseFile), new { id = caseId, folderTab = "close", skipAudit = true });
    }
}
