using System.Text;
using Microsoft.AspNetCore.Mvc;
using Sagip.Models;
using Sagip.Services;

namespace Sagip.Controllers;

public class AdminController(ISagipStore store) : SagipControllerBase(store)
{
    private (StaffUser? User, IActionResult? Redirect) RequireAdmin()
    {
        var user = GetAuthenticatedStaff(out var timedOut);
        if (user == null)
        {
            return (null, RedirectToAction("Index", "StaffAuth", new { subView = timedOut ? "expired" : "login" }));
        }
        if (user.Role != SagipConstants.RoleAdministrator)
        {
            return (null, RedirectToAction("Index", "Desk"));
        }
        return (user, null);
    }

    [HttpGet]
    public IActionResult Index(
        string tab = "audit",
        string actorFilter = "",
        string actionFilter = "",
        string recordFilter = "",
        string period = "all",
        string? editContactId = null,
        bool newContact = false)
    {
        var (user, redirect) = RequireAdmin();
        if (redirect != null || user == null) return redirect!;

        var normalizedTab = tab is "staff" or "contacts" or "settings" or "audit" or "stats" ? tab : "audit";
        var settings = Store.GetSettings();
        var staffUsers = Store.GetStaffUsers();
        var contacts = Store.GetSupportContacts();
        var auditLogs = Store.GetAuditLogs();

        var filteredLogs = auditLogs.Where(log =>
        {
            var actorText = (log.UserName ?? log.ActorType).ToLowerInvariant();
            var actText = log.Action.ToLowerInvariant();
            var recText = $"{log.RecordType} {log.RecordId ?? string.Empty}".ToLowerInvariant();
            if (!string.IsNullOrWhiteSpace(actorFilter) && !actorText.Contains(actorFilter.Trim().ToLowerInvariant())) return false;
            if (!string.IsNullOrWhiteSpace(actionFilter) && !actText.Contains(actionFilter.Trim().ToLowerInvariant())) return false;
            if (!string.IsNullOrWhiteSpace(recordFilter) && !recText.Contains(recordFilter.Trim().ToLowerInvariant())) return false;
            return true;
        }).ToList();

        SupportContact? editingContact = null;
        if (normalizedTab == "contacts")
        {
            if (newContact)
            {
                editingContact = new SupportContact
                {
                    CategoryEn = "Support Office",
                    CategoryFil = "Tanggapan ng Suporta",
                    HoursEn = "Mon–Fri, 8:00 AM – 5:00 PM",
                    HoursFil = "Lun–Biy, 8:00 AM – 5:00 PM",
                    PublicationStatus = "Draft",
                    DisplayOrder = contacts.Count + 1,
                    IsActive = true,
                };
            }
            else if (!string.IsNullOrWhiteSpace(editContactId))
            {
                editingContact = contacts.FirstOrDefault(c => c.ContactId == editContactId);
            }
        }

        ViewData["Settings"] = settings;
        ViewData["CurrentUser"] = user;
        ViewData["StaffWorkspaceTitle"] = "SAGIP · Admin logbook";

        return View(new AdminWorkspaceViewModel
        {
            CurrentUser = user,
            Settings = settings,
            Tab = normalizedTab,
            FeedbackType = TempData["FeedbackType"] as string,
            FeedbackText = TempData["FeedbackText"] as string,
            IssuedToken = TempData["IssuedToken"] as string,
            StaffUsers = staffUsers,
            ActiveAdminsCount = staffUsers.Count(u => u.Role == SagipConstants.RoleAdministrator && u.Status == SagipConstants.UserStatusActive),
            ActiveOfficersCount = staffUsers.Count(u => u.Role == SagipConstants.RoleDeskOfficer && u.Status == SagipConstants.UserStatusActive),
            PendingInvitesCount = staffUsers.Count(u => u.Status == SagipConstants.UserStatusPending),
            SupportContacts = contacts,
            EditingContact = editingContact,
            ActorFilter = actorFilter ?? string.Empty,
            ActionFilter = actionFilter ?? string.Empty,
            RecordFilter = recordFilter ?? string.Empty,
            FilteredAuditLogs = filteredLogs,
            Stats = normalizedTab == "stats"
                ? Store.BuildStatsViewModel(period, "/Admin?tab=stats", "/Admin/ExportStatsCsv")
                : null,
        });
    }

    [HttpGet]
    public IActionResult ExportStatsCsv(string period = "all")
    {
        var (user, redirect) = RequireAdmin();
        if (redirect != null || user == null) return redirect!;

        var csv = Store.BuildStatsCsv(period);
        if (csv == null)
        {
            TempData["FeedbackType"] = "err";
            TempData["FeedbackText"] = "Export blocked: small-cell suppression is active for this period.";
            return RedirectToAction(nameof(Index), new { tab = "stats", period });
        }

        return File(Encoding.UTF8.GetBytes(csv), "text/csv; charset=utf-8", $"sagip-anonymized-stats-{period}.csv");
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult TestCaseGuard()
    {
        var (user, redirect) = RequireAdmin();
        if (redirect != null || user == null) return redirect!;

        var res = Store.AttemptAdminCaseAccess(user, "C-026-041");
        TempData["FeedbackType"] = "err";
        TempData["FeedbackText"] = $"{res.Error}: Administrator access to case narratives is blocked and logged below.";
        return RedirectToAction(nameof(Index), new { tab = "audit" });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult CreateStaff(string newName, string newEmail, string newRole, string newMfa)
    {
        var (user, redirect) = RequireAdmin();
        if (redirect != null || user == null) return redirect!;

        var res = Store.CreateStaffAccount(user, newName, newEmail, newRole, newMfa);
        TempData["FeedbackType"] = res.Ok ? "ok" : "err";
        TempData["FeedbackText"] = res.Ok
            ? "Account created with Pending status. One-time setup token generated."
            : (res.Error ?? "Could not create account.");
        if (res.Ok && !string.IsNullOrEmpty(res.SetupLink))
        {
            TempData["IssuedToken"] = res.SetupLink;
        }
        return RedirectToAction(nameof(Index), new { tab = "staff" });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult ResendResetLink(string userId, bool isInvite = false)
    {
        var (user, redirect) = RequireAdmin();
        if (redirect != null || user == null) return redirect!;

        var target = Store.GetStaffUserById(userId);
        var res = Store.SendStaffResetLink(user, userId);
        TempData["FeedbackType"] = res.Ok ? "ok" : "err";
        TempData["FeedbackText"] = res.Ok
            ? (isInvite ? $"Invitation link resent for {target?.FullName}." : $"One-time reset token generated for {target?.FullName}.")
            : (res.Error ?? "Could not generate link.");
        if (res.Ok && !string.IsNullOrEmpty(res.SetupLink))
        {
            TempData["IssuedToken"] = res.SetupLink;
        }
        return RedirectToAction(nameof(Index), new { tab = "staff" });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult RevokeInvite(string userId)
    {
        var (user, redirect) = RequireAdmin();
        if (redirect != null || user == null) return redirect!;

        var target = Store.GetStaffUserById(userId);
        var res = Store.RevokeStaffInvite(user, userId);
        TempData["FeedbackType"] = res.Ok ? "ok" : "err";
        TempData["FeedbackText"] = res.Ok
            ? $"Pending invitation for {target?.FullName} revoked."
            : (res.Error ?? "Could not revoke invite.");
        return RedirectToAction(nameof(Index), new { tab = "staff" });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult ToggleStaffActive(string userId)
    {
        var (user, redirect) = RequireAdmin();
        if (redirect != null || user == null) return redirect!;

        var target = Store.GetStaffUserById(userId);
        var wasActive = target?.Status == SagipConstants.UserStatusActive;
        var res = Store.ToggleStaffActive(user, userId);
        TempData["FeedbackType"] = res.Ok ? "ok" : "err";
        TempData["FeedbackText"] = res.Ok
            ? (wasActive
                ? $"Deactivated {target?.FullName}'s account and updated assignments."
                : $"Reactivated {target?.FullName}'s account.")
            : (res.Error ?? "Action blocked.");
        return RedirectToAction(nameof(Index), new { tab = "staff" });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult SaveContact(
        string? contactId,
        string officeNameEn,
        string? officeNameFil,
        string? categoryEn,
        string phone,
        string hoursEn,
        string? addressEn,
        string? guidanceEn,
        bool contactVerified,
        string publishAction)
    {
        var (user, redirect) = RequireAdmin();
        if (redirect != null || user == null) return redirect!;

        var isPublish = publishAction == "publish";
        if (string.IsNullOrWhiteSpace(officeNameEn))
        {
            TempData["FeedbackType"] = "err";
            TempData["FeedbackText"] = "Office name (EN) is required.";
            return RedirectToAction(nameof(Index), new { tab = "contacts", editContactId = contactId, newContact = string.IsNullOrEmpty(contactId) });
        }
        if (isPublish && !contactVerified)
        {
            TempData["FeedbackType"] = "err";
            TempData["FeedbackText"] = "Verify the phone numbers, office hours, and public guidance before publishing.";
            return RedirectToAction(nameof(Index), new { tab = "contacts", editContactId = contactId, newContact = string.IsNullOrEmpty(contactId) });
        }

        var catEn = string.IsNullOrWhiteSpace(categoryEn) ? "Support Office" : categoryEn.Trim();
        var res = Store.SaveSupportContact(user, new SupportContact
        {
            ContactId = contactId ?? string.Empty,
            OfficeNameEn = officeNameEn,
            OfficeNameFil = officeNameFil ?? officeNameEn,
            CategoryEn = catEn,
            CategoryFil = catEn,
            Phone = phone,
            HoursEn = hoursEn,
            HoursFil = hoursEn,
            AddressEn = addressEn,
            AddressFil = addressEn,
            GuidanceEn = guidanceEn,
            GuidanceFil = guidanceEn,
            PublicationStatus = isPublish ? "Published" : "Draft",
        });

        TempData["FeedbackType"] = res.Ok ? "ok" : "err";
        TempData["FeedbackText"] = res.Ok
            ? (isPublish
                ? "Support contact published to Support Contacts and audit logged."
                : "Saved as Draft (Verification needed). Hidden from public Support Contacts.")
            : (res.Error ?? "Could not save contact.");

        return RedirectToAction(nameof(Index), new { tab = "contacts" });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult SaveSettings(
        int sessionTimeoutMinutes,
        int alertThresholdHours,
        int lockoutThreshold,
        int lockoutDurationMinutes,
        string? barangayName,
        string receivingOfficeName,
        string dpoName,
        int retentionYears,
        bool allowThirdPartyReports,
        bool requireContactConsent,
        bool smallCountSuppression)
    {
        var (user, redirect) = RequireAdmin();
        if (redirect != null || user == null) return redirect!;

        var current = Store.GetSettings();
        current.SessionTimeoutMinutes = sessionTimeoutMinutes;
        current.AlertThresholdHours = alertThresholdHours;
        current.LockoutThreshold = lockoutThreshold;
        current.LockoutDurationMinutes = lockoutDurationMinutes;
        current.BarangayName = barangayName?.Trim() ?? string.Empty;
        current.ReceivingOfficeName = receivingOfficeName;
        current.DpoName = dpoName;
        current.RetentionYears = retentionYears;
        current.AllowThirdPartyReports = allowThirdPartyReports;
        current.RequireContactConsent = requireContactConsent;
        current.SmallCountSuppression = smallCountSuppression;

        var res = Store.UpdateSystemSettings(user, current);
        TempData["FeedbackType"] = res.Ok ? "ok" : "err";
        TempData["FeedbackText"] = res.Ok ? "System settings saved and logged." : (res.Error ?? "Could not save settings.");
        return RedirectToAction(nameof(Index), new { tab = "settings" });
    }
}
