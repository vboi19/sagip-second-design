/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useCallback } from 'react';
import { SagipProvider, useSagip } from './context/SagipContext';
import { TopBar } from './components/TopBar';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { UrgentDangerView } from './components/UrgentDangerView';
import { PrivacyNoticeView } from './components/PrivacyNoticeView';
import { ReportWizard } from './components/ReportWizard';
import { CheckStatusView } from './components/CheckStatusView';
import { PrivateLogView } from './components/PrivateLogView';
import { RightsGuideView } from './components/RightsGuideView';
import { SupportContactsView, AccessibilityView } from './components/SupportContactsView';
import { StaffAuthView } from './components/StaffAuthView';
import { DeskOfficerWorkspace } from './components/DeskOfficerWorkspace';
import { AdminWorkspace } from './components/AdminWorkspace';
import { NeutralExitScreen, QuickExitPrompt } from './components/QuickExitView';
import { hasEncryptedNotebook } from './utils/crypto';

function SagipRouter() {
  const {
    page,
    isExited,
    triggerQuickExit,
    currentUser,
    privacyAcknowledged,
  } = useSagip();

  const [quickExitPromptOpen, setQuickExitPromptOpen] = useState(false);

  const handleRequestQuickExit = useCallback(() => {
    if (hasEncryptedNotebook()) {
      setQuickExitPromptOpen(true);
    } else {
      triggerQuickExit(false);
    }
  }, [triggerQuickExit]);

  // Global ESC key shortcut for QUICK EXIT · ESC (public pages)
  useEffect(() => {
    if (isExited || currentUser) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleRequestQuickExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExited, currentUser, handleRequestQuickExit]);

  if (isExited) {
    return <NeutralExitScreen />;
  }

  // Authenticated Staff Workspaces
  if (currentUser) {
    return currentUser.role === 'DeskOfficer' ? (
      <DeskOfficerWorkspace />
    ) : (
      <AdminWorkspace />
    );
  }

  const renderPublicPage = () => {
    switch (page) {
      case 'home':
        return <HomeView />;
      case 'urgent':
        return <UrgentDangerView />;
      case 'privacy':
        return <PrivacyNoticeView proceedToReport={true} />;
      case 'report':
        return privacyAcknowledged ? (
          <ReportWizard />
        ) : (
          <PrivacyNoticeView proceedToReport={true} />
        );
      case 'status':
        return <CheckStatusView />;
      case 'notebook':
        return <PrivateLogView />;
      case 'rights':
        return <RightsGuideView />;
      case 'contacts':
        return <SupportContactsView />;
      case 'accessibility':
        return <AccessibilityView />;
      case 'staff-login':
        return <StaffAuthView />;
      default:
        return <HomeView />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#C9B58C] text-[#181614] pb-20 md:pb-10">
      <div className="w-full max-w-[960px] mx-auto px-3 sm:px-6 pt-4 sm:pt-7 flex-1 flex flex-col">
        {page !== 'urgent' && <TopBar onRequestQuickExit={handleRequestQuickExit} />}
        <main className="flex-1 flex flex-col">{renderPublicPage()}</main>
        {page !== 'urgent' && <Footer />}
      </div>

      {/* Mobile sticky Quick Exit bar matching proposal mobile spec */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#C9B58C] border-t border-[#AE9A70] px-3 py-2.5">
        <button
          type="button"
          onClick={handleRequestQuickExit}
          className="w-full py-3 bg-[#C4251C] hover:bg-[#A11C15] text-white font-mono text-sm font-bold tracking-widest uppercase shadow-[2px_2px_0_#181614] cursor-pointer"
        >
          QUICK EXIT
        </button>
      </div>

      <QuickExitPrompt
        open={quickExitPromptOpen}
        hasLog={hasEncryptedNotebook()}
        onConfirm={(deleteLog) => {
          setQuickExitPromptOpen(false);
          triggerQuickExit(deleteLog);
        }}
        onCancel={() => setQuickExitPromptOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <SagipProvider>
      <SagipRouter />
    </SagipProvider>
  );
}
