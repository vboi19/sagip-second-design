import React, { useState } from 'react';
import { useSagip } from '../context/SagipContext';
import { IncidentLogEntry } from '../types/sagip';
import { SAMPLE_DEMO_LOG_ENTRIES } from '../data/seedData';
import {
  generateUuid,
  hasEncryptedNotebook,
  saveEncryptedNotebook,
  unlockEncryptedNotebook,
  wipeEncryptedNotebook,
} from '../utils/crypto';

export function PrivateLogView() {
  const { settings } = useSagip();
  const [vaultExists, setVaultExists] = useState<boolean>(() => hasEncryptedNotebook());
  const [unlocked, setUnlocked] = useState<boolean>(false);
  const [passphrase, setPassphrase] = useState<string>('');
  const [entries, setEntries] = useState<IncidentLogEntry[]>([]);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // New / Edit Entry form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [entryDate, setEntryDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [place, setPlace] = useState<string>('');
  const [description, setDescription] = useState<string>('');

  const handleCreateOrUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (passphrase.trim().length < 4) {
      setErrorMsg('Please choose a passphrase of at least 4 characters.');
      return;
    }

    if (!vaultExists) {
      await saveEncryptedNotebook([], passphrase);
      setVaultExists(true);
      setEntries([]);
      setUnlocked(true);
      return;
    }

    try {
      const decrypted = await unlockEncryptedNotebook(passphrase);
      setEntries(decrypted);
      setUnlocked(true);
    } catch {
      setErrorMsg('Incorrect passphrase. The log cannot be recovered without it.');
    }
  };

  const handleLoadSampleDemo = async () => {
    setErrorMsg('');
    const demoPass = 'sagip-demo';
    await saveEncryptedNotebook(SAMPLE_DEMO_LOG_ENTRIES, demoPass);
    setVaultExists(true);
    setPassphrase(demoPass);
    setEntries(SAMPLE_DEMO_LOG_ENTRIES);
    setUnlocked(true);
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!entryDate.trim() || !description.trim()) {
      setErrorMsg('Please enter a date and what happened.');
      return;
    }

    let updated: IncidentLogEntry[];
    if (editingId) {
      updated = entries.map((item) =>
        item.entryId === editingId
          ? {
              ...item,
              entryDate: entryDate.trim(),
              place: place.trim() || undefined,
              description: description.trim(),
            }
          : item
      );
      setEditingId(null);
    } else {
      const newItem: IncidentLogEntry = {
        entryId: generateUuid(),
        entryDate: entryDate.trim(),
        place: place.trim() || undefined,
        description: description.trim(),
        createdAt: new Date().toISOString(),
      };
      updated = [newItem, ...entries];
    }

    await saveEncryptedNotebook(updated, passphrase);
    setEntries(updated);
    setPlace('');
    setDescription('');
  };

  const handleDeleteEntry = async (id: string) => {
    const updated = entries.filter((item) => item.entryId !== id);
    await saveEncryptedNotebook(updated, passphrase);
    setEntries(updated);
  };

  const handleExportTxt = () => {
    const text = entries
      .map(
        (e) =>
          `${e.entryDate}${e.place ? ` (${e.place})` : ''}\n${e.description}\n---`
      )
      .join('\n\n');
    const blob = new Blob([text || 'No entries recorded yet.\n'], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'private-notes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLock = () => {
    setUnlocked(false);
    setPassphrase('');
    setEntries([]);
    setEditingId(null);
  };

  const handleResetVault = () => {
    wipeEncryptedNotebook();
    setVaultExists(false);
    setUnlocked(false);
    setEntries([]);
    setPassphrase('');
    setErrorMsg('');
  };

  return (
    <article className="paper-sheet px-6 sm:px-12 py-8 sm:py-10 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b-[1.5px] border-[#181614]">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C554B]">
            {settings.barangayName.toUpperCase()} · VAWC DESK
          </p>
          <h1 className="font-typewriter text-2xl sm:text-[28px] text-[#181614]">
            NOTEBOOK N-1 · PRIVATE INCIDENT NOTES
          </h1>
        </div>
        <span className="font-mono text-xs text-[#5C554B]">Only on this device · never sent</span>
      </header>

      {!unlocked ? (
        <div className="max-w-lg space-y-5 py-2">
          <div className="space-y-1.5">
            <h2 className="font-typewriter text-2xl text-[#181614]">
              {vaultExists
                ? 'Unlock your private notebook.'
                : 'Choose a passphrase for this device.'}
            </h2>
            <p className="font-mono text-xs text-[#4D473F] leading-relaxed">
              Your entries are encrypted locally with AES-GCM using your passphrase. Nothing leaves this browser unless you choose to attach entries to an identified report.
            </p>
          </div>

          {errorMsg && (
            <div className="border-[1.5px] border-[#C4251C] bg-[#F9E4E1] p-3.5 font-mono text-xs text-[#C4251C] space-y-1.5">
              <p className="font-bold">{errorMsg}</p>
              {vaultExists && (
                <button
                  type="button"
                  onClick={handleResetVault}
                  className="underline font-bold cursor-pointer"
                >
                  Wipe forgotten notebook and start fresh
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleCreateOrUnlock} className="space-y-4">
            <div>
              <label
                htmlFor="nb-pass"
                className="block font-mono text-[10px] uppercase tracking-wider text-[#5C554B]"
              >
                PASSPHRASE (STAYS ON THIS DEVICE ONLY)
              </label>
              <input
                id="nb-pass"
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder={vaultExists ? 'Enter your passphrase' : 'Create a passphrase'}
                className="w-full border-b border-[#181614] bg-transparent py-2 font-mono text-sm text-[#181614] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                className="px-6 py-2.5 bg-[#181614] hover:bg-[#332E28] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                {vaultExists ? 'UNLOCK NOTEBOOK →' : 'CREATE NOTEBOOK →'}
              </button>

              {!vaultExists && (
                <button
                  type="button"
                  onClick={handleLoadSampleDemo}
                  className="px-4 py-2.5 border-[1.5px] border-[#181614] bg-[#FBF9F2] hover:bg-[#F4EFE1] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  LOAD SAMPLE ENTRIES
                </button>
              )}
            </div>
            {!vaultExists && (
              <p className="font-mono text-[11px] text-[#6B645A]">
                Sample entries use passphrase <span className="font-bold text-[#181614]">sagip-demo</span>.
              </p>
            )}
          </form>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Two-Column Notebook Spread matching Page 12 */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: New Entry */}
            <form onSubmit={handleSaveEntry} className="lg:col-span-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-typewriter text-2xl text-[#181614]">
                  {editingId ? 'Edit entry' : 'New entry'}
                </h2>
                <button
                  type="button"
                  onClick={handleLock}
                  className="font-mono text-xs underline underline-offset-4 text-[#5C554B] hover:text-[#181614] cursor-pointer"
                >
                  Lock notebook
                </button>
              </div>

              {errorMsg && (
                <p className="font-mono text-xs font-bold text-[#C4251C]">{errorMsg}</p>
              )}

              <div className="grid grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="log-date"
                    className="block font-mono text-[10px] uppercase tracking-wider text-[#5C554B]"
                  >
                    DATE
                  </label>
                  <input
                    id="log-date"
                    type="text"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    placeholder="e.g. Dec 2"
                    className="w-full border-b border-[#181614] bg-transparent py-1 font-hand text-2xl text-[#1E4D9B] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="log-place"
                    className="block font-mono text-[10px] uppercase tracking-wider text-[#5C554B]"
                  >
                    PLACE
                  </label>
                  <input
                    id="log-place"
                    type="text"
                    value={place}
                    onChange={(e) => setPlace(e.target.value)}
                    placeholder="optional"
                    className="w-full border-b border-[#181614] bg-transparent py-1.5 font-mono text-xs text-[#181614] placeholder:text-[#989286] focus:outline-none"
                  />
                </div>
              </div>

              <textarea
                rows={6}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What happened, in your words..."
                className="w-full ruled-notebook border border-[#BDB4A3] pl-10 pr-4 pt-1 pb-2 font-hand text-[22px] text-[#1E4D9B] placeholder:font-mono placeholder:text-xs placeholder:text-[#989286] focus:outline-none focus:border-[#181614]"
              />

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#181614] hover:bg-[#332E28] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  {editingId ? 'UPDATE ENTRY' : 'SAVE ON THIS DEVICE'}
                </button>
                <button
                  type="button"
                  onClick={handleExportTxt}
                  className="px-4 py-2.5 border-[1.5px] border-[#181614] bg-[#FBF9F2] hover:bg-[#F4EFE1] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  EXPORT .TXT
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setPlace('');
                      setDescription('');
                    }}
                    className="font-mono text-xs underline text-[#5C554B] cursor-pointer"
                  >
                    cancel
                  </button>
                )}
              </div>
            </form>

            {/* Right: Earlier Entries */}
            <div className="lg:col-span-6 space-y-3">
              <h2 className="font-typewriter text-2xl text-[#181614]">
                Earlier entries <span className="font-mono text-sm">({entries.length})</span>
              </h2>

              <div className="border-t border-[#181614] divide-y divide-[#7D756A]">
                {entries.length === 0 ? (
                  <p className="py-5 font-mono text-xs text-[#6B645A]">
                    No entries saved yet. Your notes will appear here in blue ink.
                  </p>
                ) : (
                  entries.map((item) => (
                    <div
                      key={item.entryId}
                      className="py-3.5 grid grid-cols-12 gap-3 items-start"
                    >
                      <div className="col-span-4 font-mono text-[11px] leading-snug">
                        <p className="font-bold text-[#181614] tabular-nums">{item.entryDate}</p>
                        <p className="text-[#5C554B]">{item.place || '—'}</p>
                        <div className="flex gap-2.5 pt-2 text-[10px]">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(item.entryId);
                              setEntryDate(item.entryDate);
                              setPlace(item.place || '');
                              setDescription(item.description);
                            }}
                            className="underline text-[#4D473F] hover:text-[#181614] cursor-pointer"
                          >
                            edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry(item.entryId)}
                            className="underline text-[#C4251C] cursor-pointer"
                          >
                            delete
                          </button>
                        </div>
                      </div>
                      <p className="col-span-8 font-hand text-[22px] text-[#1E4D9B] leading-snug">
                        {item.description}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Red Dashed Before-You-Close Box matching Page 12 */}
      <div className="border-[1.5px] border-dashed border-[#C4251C] p-4 font-mono text-xs text-[#181614] leading-relaxed">
        <strong className="text-[#C4251C]">Before you close:</strong> notes are encrypted with your passphrase. In a private window they disappear when the window closes. Quick Exit can also wipe them.
      </div>
    </article>
  );
}
