using Microsoft.AspNetCore.Mvc;
using Sagip.Models;
using Sagip.Services;

namespace Sagip.Controllers;

public class StaffAuthController(ISagipStore store) : SagipControllerBase(store)
{
    [HttpGet]
    public IActionResult Index(string? subView = null, string? setup = null)
    {
        var existing = GetAuthenticatedStaff(out _);
        if (existing != null) return RedirectToStaffWorkspace(existing);

        PopulatePublicViewData("staff-login");

        var pendingId = HttpContext.Session.GetPendingMfaUserId();
        var pendingUser = !string.IsNullOrEmpty(pendingId) ? Store.GetStaffUserById(pendingId) : null;
        var expiredReason = HttpContext.Session.GetSessionExpiredReason();

        string resolvedView;
        if (!string.IsNullOrWhiteSpace(setup))
        {
            resolvedView = "setup";
        }
        else if (!string.IsNullOrWhiteSpace(subView))
        {
            resolvedView = subView;
        }
        else if (pendingUser != null)
        {
            resolvedView = pendingUser.RequiresEnrollment ? "enroll" : "mfa";
        }
        else if (!string.IsNullOrEmpty(expiredReason))
        {
            resolvedView = "expired";
        }
        else
        {
            resolvedView = "login";
        }

        if (resolvedView == "login")
        {
            HttpContext.Session.SetSessionExpiredReason(null);
        }

        return View(new StaffAuthViewModel
        {
            Settings = Store.GetSettings(),
            SubView = resolvedView,
            Email = TempData["Email"] as string ?? "maria.santos@barangay.gov.ph",
            ForgotEmail = TempData["ForgotEmail"] as string ?? "maria.santos@barangay.gov.ph",
            ResetToken = TempData["ResetToken"] as string ?? "SAGIP-RESET-2026",
            SetupTokenInput = !string.IsNullOrWhiteSpace(setup) ? setup : (TempData["SetupToken"] as string ?? "SAGIP-INVITE-0912"),
            ErrorMessage = TempData["Error"] as string,
            NoticeMessage = TempData["Notice"] as string,
            SessionExpiredReason = expiredReason,
            PendingMfaUser = pendingUser,
            DemoAccounts = Store.GetStaffUsers().Where(u => u.Status == SagipConstants.UserStatusActive).ToList(),
        });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Step1(string email, string password)
    {
        var (res, pendingUser) = Store.StaffAuthStep1(email, password);
        if (!res.Ok || pendingUser == null)
        {
            TempData["Email"] = email;
            TempData["Error"] = res.Error ?? "Invalid credentials.";
            return RedirectToAction(nameof(Index), new { subView = "login" });
        }

        HttpContext.Session.SetSessionExpiredReason(null);
        HttpContext.Session.SetPendingMfaUserId(pendingUser.UserId);
        return RedirectToAction(nameof(Index), new { subView = pendingUser.RequiresEnrollment ? "enroll" : "mfa" });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Step2(string mfaCode)
    {
        var pendingId = HttpContext.Session.GetPendingMfaUserId();
        if (string.IsNullOrEmpty(pendingId))
        {
            TempData["Error"] = "Sign-in session expired. Start again.";
            return RedirectToAction(nameof(Index), new { subView = "login" });
        }

        var (res, signedInUser) = Store.StaffAuthStep2(pendingId, mfaCode);
        if (!res.Ok || signedInUser == null)
        {
            TempData["Error"] = res.Error ?? "Verification failed.";
            return RedirectToAction(nameof(Index), new { subView = "mfa" });
        }

        HttpContext.Session.SetPendingMfaUserId(null);
        HttpContext.Session.SetStaffUserId(signedInUser.UserId);
        return RedirectToStaffWorkspace(signedInUser);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Enroll(string enrollCode)
    {
        var pendingId = HttpContext.Session.GetPendingMfaUserId();
        var (res, signedInUser) = Store.EnrollPendingAuthenticator(pendingId, enrollCode);
        if (!res.Ok)
        {
            TempData["Error"] = res.Error ?? "Invalid 6-digit code.";
            return RedirectToAction(nameof(Index), new { subView = "enroll" });
        }

        if (signedInUser != null)
        {
            HttpContext.Session.SetPendingMfaUserId(null);
            HttpContext.Session.SetStaffUserId(signedInUser.UserId);
            return RedirectToStaffWorkspace(signedInUser);
        }

        TempData["Notice"] = "Authenticator verification confirmed. You can now sign in to your desk.";
        return RedirectToAction(nameof(Index), new { subView = "login" });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult QuickDemoLogin(string email)
    {
        var user = Store.QuickDemoStaffLogin(email);
        if (user == null)
        {
            TempData["Error"] = "Demo account is not active.";
            return RedirectToAction(nameof(Index), new { subView = "login" });
        }

        HttpContext.Session.SetSessionExpiredReason(null);
        HttpContext.Session.SetPendingMfaUserId(null);
        HttpContext.Session.SetStaffUserId(user.UserId);
        return RedirectToStaffWorkspace(user);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult CancelPending()
    {
        HttpContext.Session.SetPendingMfaUserId(null);
        HttpContext.Session.SetSessionExpiredReason(null);
        return RedirectToAction(nameof(Index), new { subView = "login" });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Forgot(string forgotEmail)
    {
        var (_, issuedToken) = Store.RequestPasswordReset(forgotEmail);
        TempData["ForgotEmail"] = forgotEmail;
        if (!string.IsNullOrEmpty(issuedToken))
        {
            TempData["ResetToken"] = issuedToken;
        }
        return RedirectToAction(nameof(Index), new { subView = "forgot-sent" });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult ResetPassword(string resetToken, string resetPassword, string resetConfirm)
    {
        if (resetPassword != resetConfirm)
        {
            TempData["ResetToken"] = resetToken;
            TempData["Error"] = "Passwords do not match. Please enter the same new password twice.";
            return RedirectToAction(nameof(Index), new { subView = "reset" });
        }

        var res = Store.ResetPasswordWithToken(resetToken, resetPassword);
        if (!res.Ok)
        {
            if (res.Error?.Contains("expired", StringComparison.OrdinalIgnoreCase) == true)
            {
                return RedirectToAction(nameof(Index), new { subView = "reset-expired" });
            }
            TempData["ResetToken"] = resetToken;
            TempData["Error"] = res.Error ?? "Unable to reset password.";
            return RedirectToAction(nameof(Index), new { subView = "reset" });
        }

        return RedirectToAction(nameof(Index), new { subView = "reset-done" });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult CompleteSetup(string setupTokenInput, string setupPassword)
    {
        if (string.IsNullOrWhiteSpace(setupPassword) || setupPassword.Trim().Length < 8)
        {
            TempData["SetupToken"] = setupTokenInput;
            TempData["Error"] = "Please choose a password of at least 8 characters.";
            return RedirectToAction(nameof(Index), new { subView = "setup" });
        }

        var res = Store.CompleteStaffSetup(setupTokenInput);
        if (!res.Ok)
        {
            TempData["SetupToken"] = setupTokenInput;
            TempData["Error"] = res.Error ?? "Setup failed.";
            return RedirectToAction(nameof(Index), new { subView = "setup" });
        }

        if (!string.IsNullOrEmpty(res.SetupLink))
        {
            HttpContext.Session.SetPendingMfaUserId(res.SetupLink);
        }

        TempData["Notice"] = "Account setup complete. Now enroll your authenticator app before signing in.";
        return RedirectToAction(nameof(Index), new { subView = "enroll" });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Logout(string? reason = "Manual logout")
    {
        var user = GetAuthenticatedStaff(out _);
        if (user != null)
        {
            Store.RecordLogout(user, reason);
        }
        HttpContext.Session.SetStaffUserId(null);
        HttpContext.Session.SetPendingMfaUserId(null);
        HttpContext.Session.SetSessionExpiredReason(null);
        return RedirectToAction("Index", "Home");
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult SimulateTimeout()
    {
        var user = GetAuthenticatedStaff(out _);
        if (user != null)
        {
            Store.RecordLogout(user, "Inactivity timeout");
        }
        HttpContext.Session.SetStaffUserId(null);
        HttpContext.Session.SetPendingMfaUserId(null);
        HttpContext.Session.SetSessionExpiredReason("Your session ended after inactivity to protect case privacy.");
        return RedirectToAction(nameof(Index), new { subView = "expired" });
    }
}
