using Microsoft.AspNetCore.Mvc;
using Sagip.Models;
using Sagip.Services;

namespace Sagip.Controllers;

public abstract class SagipControllerBase(ISagipStore store) : Controller
{
    protected readonly ISagipStore Store = store;

    protected string CurrentLanguage => HttpContext.Session.GetLanguage();

    protected void PopulatePublicViewData(string activePage)
    {
        ViewData["Language"] = CurrentLanguage;
        ViewData["ActivePage"] = activePage;
        ViewData["Settings"] = Store.GetSettings();
    }

    protected StaffUser? GetAuthenticatedStaff(out bool timedOut)
    {
        timedOut = false;
        var uid = HttpContext.Session.GetStaffUserId();
        if (string.IsNullOrEmpty(uid)) return null;

        var user = Store.GetStaffUserById(uid);
        if (user == null || user.Status != SagipConstants.UserStatusActive)
        {
            HttpContext.Session.SetStaffUserId(null);
            return null;
        }

        var settings = Store.GetSettings();
        var lastActivity = HttpContext.Session.GetLastActivityUtc();
        if (lastActivity.HasValue && DateTime.UtcNow - lastActivity.Value > TimeSpan.FromMinutes(Math.Max(5, settings.SessionTimeoutMinutes)))
        {
            Store.RecordLogout(user, "Inactivity timeout");
            HttpContext.Session.SetStaffUserId(null);
            HttpContext.Session.SetPendingMfaUserId(null);
            HttpContext.Session.SetSessionExpiredReason("Your session ended after inactivity to protect case privacy.");
            timedOut = true;
            return null;
        }

        HttpContext.Session.TouchStaffActivity();
        return user;
    }

    protected IActionResult RedirectToStaffWorkspace(StaffUser user) =>
        user.Role == SagipConstants.RoleDeskOfficer
            ? RedirectToAction("Index", "Desk")
            : RedirectToAction("Index", "Admin");
}
