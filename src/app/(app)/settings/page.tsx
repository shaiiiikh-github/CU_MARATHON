// src/app/(app)/settings/page.tsx
'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import {
  User,
  Key,
  LogOut,
  Check,
  Save,
  Trash2,
  Copy,
  Loader2,
  Plus,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import { clearAllAnalyzeStates } from '@/lib/analyze-storage';

interface ApiKeyItem {
  id: string;
  name: string;
  keyPreview: string;
  createdAt: string;
}

function SettingsContent() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const [selectedTab, setSelectedTab] = useState<'profile' | 'api' | null>(null);
  const activeTab = selectedTab ?? (tabParam === 'api' ? 'api' : 'profile');

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [keysLoaded, setKeysLoaded] = useState(false);
  const [isCreatingKey, setIsCreatingKey] = useState(false);
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);

  const { data: session, update } = useSession();

  const [serverProfile, setServerProfile] = useState<{
    name?: string | null;
    email?: string | null;
    bio?: string | null;
  } | null>(null);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [draftBio, setDraftBio] = useState<string | null>(null);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const name = draftName ?? serverProfile?.name ?? session?.user?.name ?? '';
  const email = serverProfile?.email ?? session?.user?.email ?? '';
  const bio = draftBio ?? serverProfile?.bio ?? session?.user?.bio ?? '';

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) {
        clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/user/profile')
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data === 'object') {
          setServerProfile(data);
        }
      })
      .catch(() => {
        // Keep session values if profile endpoint is temporarily unreachable.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const userInitials = name
    ? name
        .split(' ')
        .filter(Boolean)
        .map((part) => part[0])
        .join('')
        .substring(0, 2)
        .toUpperCase()
    : 'US';

  useEffect(() => {
    if (activeTab !== 'api') return;

    let cancelled = false;
    fetch('/api/keys')
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to fetch API keys');
        return res.json();
      })
      .then((data) => {
        if (!cancelled && Array.isArray(data)) {
          setApiKeys(data);
          setKeysLoaded(true);
        }
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) {
          setKeyError('Unable to load API keys.');
          setKeysLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  const isLoadingKeys = activeTab === 'api' && !keysLoaded && !keyError;

  const handleCreateKey = async () => {
    setIsCreatingKey(true);
    setKeyError(null);
    setCopiedKey(false);
    try {
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: `CodeTrust Key ${apiKeys.length + 1}` }),
      });

      if (res.ok) {
        const newKey = await res.json();
        setNewlyCreatedKey(newKey.key || null);
        setApiKeys((prev) => [
          {
            id: newKey.id,
            name: newKey.name,
            keyPreview: newKey.keyPreview,
            createdAt: newKey.createdAt,
          },
          ...prev,
        ]);
      } else {
        setKeyError('Failed to create API key.');
      }
    } catch (error) {
      console.error('Failed to create key', error);
      setKeyError('Failed to create API key.');
    } finally {
      setIsCreatingKey(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    setKeyError(null);
    try {
      const res = await fetch(`/api/keys/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setApiKeys((prev) => prev.filter((item) => item.id !== id));
      } else {
        setKeyError('Failed to revoke API key.');
      }
    } catch (error) {
      console.error('Failed to revoke key', error);
      setKeyError('Failed to revoke API key.');
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, bio }),
      });

      if (res.ok) {
        const updated = (await res.json()) as {
          name?: string | null;
          email?: string | null;
          bio?: string | null;
        };
        setServerProfile(updated);
        setDraftName(null);
        setDraftBio(null);
        await update({
          name: updated.name ?? name,
          bio: updated.bio ?? bio,
        });
        setSaved(true);
        if (savedTimerRef.current) {
          clearTimeout(savedTimerRef.current);
        }
        savedTimerRef.current = setTimeout(() => setSaved(false), 3000);
      } else {
        let message = 'Failed to save changes';
        try {
          const errData = await res.json();
          if (errData?.error) message = errData.error;
        } catch {
          // Keep default error message when response is non-JSON.
        }
        setSaveError(message);
      }
    } catch (error) {
      console.error('Save failed:', error);
      setSaveError('Unable to reach profile service.');
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { id: 'profile' as const, icon: User, label: 'Profile' },
    { id: 'api' as const, icon: Key, label: 'API Keys' },
  ];

  return (
    <div className="px-4 sm:px-6 py-6 sm:py-8 max-w-[1400px] mx-auto">
      <header className="border-b border-card-border">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
              {'// Settings'}
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground">
              Account &amp; API access
            </h1>
            <p className="mt-1 text-sm text-secondary">
              Manage your profile, active session, and Bearer API keys for authenticated scans.
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Settings sections"
          className="flex items-center gap-6 -mb-px"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setKeyError(null);
                  setSelectedTab(tab.id);
                }}
                className={`inline-flex items-center gap-2 py-3 text-sm border-b-2 transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'border-primary text-foreground font-medium'
                    : 'border-transparent text-secondary hover:text-foreground hover:border-card-border-strong'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isSelected ? 'text-primary' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {saveError && (
        <div
          role="alert"
          className="mt-6 px-4 py-3 rounded-xl border border-vulnerable/30 bg-vulnerable/10 text-vulnerable text-sm"
        >
          {saveError}
        </div>
      )}

      {activeTab === 'profile' ? (
        <div className="divide-y divide-card-border">
          <section
            aria-labelledby="profile-section-heading"
            className="py-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <div className="lg:col-span-4 space-y-1.5">
              <h2
                id="profile-section-heading"
                className="text-base font-semibold text-foreground"
              >
                Profile details
              </h2>
              <p className="text-sm text-secondary leading-relaxed">
                Your display name and short bio associated with your CodeTrust AI workspace account.
              </p>
            </div>

            <div className="lg:col-span-8 surface-raised border border-card-border rounded-xl bg-card overflow-hidden">
              <div className="px-5 py-4 border-b border-card-border bg-card-elevated flex items-center gap-4">
                <div className="w-11 h-11 rounded-full bg-surface-code border border-card-border-strong flex items-center justify-center font-mono text-sm font-semibold text-foreground shrink-0">
                  {userInitials}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">
                    {name || 'CodeTrust User'}
                  </p>
                  <p className="text-xs font-mono text-secondary break-all">
                    {email}
                  </p>
                </div>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-name"
                      className="block text-xs font-medium text-secondary"
                    >
                      Display name
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      value={name}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder="Your name"
                      className="w-full px-3.5 py-2.5 bg-background border border-card-border rounded-lg text-sm text-foreground placeholder:text-secondary/70 focus:outline-none focus:border-card-border-strong focus:ring-2 focus:ring-primary/25 transition-colors"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-email"
                      className="block text-xs font-medium text-secondary"
                    >
                      Email address
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      value={email}
                      readOnly
                      className="w-full px-3.5 py-2.5 bg-card-elevated border border-card-border rounded-lg text-sm text-secondary cursor-not-allowed"
                    />
                    <p className="text-[11px] text-secondary">
                      Managed by your account sign-in method.
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-bio"
                    className="block text-xs font-medium text-secondary"
                  >
                    Bio
                  </label>
                  <textarea
                    id="profile-bio"
                    rows={3}
                    value={bio}
                    onChange={(e) => setDraftBio(e.target.value)}
                    placeholder="Add a short bio..."
                    className="w-full px-3.5 py-2.5 bg-background border border-card-border rounded-lg text-sm text-foreground placeholder:text-secondary/70 focus:outline-none focus:border-card-border-strong focus:ring-2 focus:ring-primary/25 transition-colors resize-none"
                  />
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-card-border bg-card-elevated flex items-center justify-between gap-3">
                <p className="text-xs text-secondary">
                  Changes sync immediately across your account.
                </p>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="btn-primary inline-flex items-center justify-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-full text-sm font-medium hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity shrink-0"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : saved ? (
                    <Check className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Save className="w-4 h-4" aria-hidden="true" />
                  )}
                  {saving ? 'Saving...' : saved ? 'Saved' : 'Save changes'}
                </button>
              </div>
            </div>
          </section>

          <section
            aria-labelledby="session-section-heading"
            className="py-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <div className="lg:col-span-4 space-y-1.5">
              <h2
                id="session-section-heading"
                className="text-base font-semibold text-foreground"
              >
                Session &amp; browser state
              </h2>
              <p className="text-sm text-secondary leading-relaxed">
                End your active session and clear any saved analyzer snippets stored in this browser.
              </p>
            </div>

            <div className="lg:col-span-8 surface-raised border border-card-border rounded-xl bg-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <p className="text-sm font-medium text-foreground">
                  Signed in as{' '}
                  <span className="font-mono text-primary break-all">
                    {email || name || 'Active user'}
                  </span>
                </p>
                <p className="text-xs text-secondary">
                  Terminating your session returns you to the sign-in page.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearAllAnalyzeStates();
                  signOut({ callbackUrl: '/login' });
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full border border-vulnerable/35 text-vulnerable hover:bg-vulnerable/10 text-sm font-medium transition-colors shrink-0"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                Terminate session
              </button>
            </div>
          </section>
        </div>
      ) : (
        <div className="divide-y divide-card-border">
          <section
            aria-labelledby="api-keys-section-heading"
            className="py-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <div className="lg:col-span-4 space-y-3">
              <div className="space-y-1.5">
                <h2
                  id="api-keys-section-heading"
                  className="text-base font-semibold text-foreground"
                >
                  Personal API Keys
                </h2>
                <p className="text-sm text-secondary leading-relaxed">
                  Create scoped keys to authenticate CI pipelines or scripts against{' '}
                  <span className="font-mono text-foreground">/api/scan</span> and{' '}
                  <span className="font-mono text-foreground">/api/fix</span>. Keys are stored hashed at rest.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCreateKey}
                disabled={isCreatingKey}
                className="btn-primary inline-flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-full text-sm font-medium hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity"
              >
                {isCreatingKey ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="w-4 h-4" aria-hidden="true" />
                )}
                {isCreatingKey ? 'Generating...' : 'Create API key'}
              </button>
            </div>

            <div className="lg:col-span-8 surface-raised border border-card-border rounded-xl bg-card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-card-border bg-card-elevated flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-foreground">
                  Active keys
                </span>
                <span className="font-mono text-xs text-secondary tabular-nums">
                  {apiKeys.length} {apiKeys.length === 1 ? 'key' : 'keys'}
                </span>
              </div>

              <div className="p-5 sm:p-6 space-y-4">
                {keyError && (
                  <div
                    role="alert"
                    className="px-4 py-2.5 rounded-xl border border-vulnerable/30 bg-vulnerable/10 text-vulnerable text-sm"
                  >
                    {keyError}
                  </div>
                )}

                {newlyCreatedKey && (
                  <div className="p-4 rounded-xl border border-safe/30 bg-safe/10 space-y-2">
                    <p className="text-xs font-medium text-safe">
                      Copy your new API key now — it will not be shown again.
                    </p>
                    <div className="flex items-center justify-between gap-3 bg-surface-code border border-card-border px-3.5 py-2 rounded-lg">
                      <code className="text-xs font-mono break-all text-foreground">
                        {newlyCreatedKey}
                      </code>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(newlyCreatedKey);
                            setCopiedKey(true);
                          } catch {
                            setKeyError('Unable to copy API key to clipboard.');
                          }
                        }}
                        aria-label="Copy API key"
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-card border border-card-border hover:border-card-border-strong text-xs text-secondary hover:text-foreground transition-colors shrink-0"
                      >
                        {copiedKey ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-safe" aria-hidden="true" />
                            <span className="text-safe">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {isLoadingKeys ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-sm text-secondary">
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Loading API keys...</span>
                  </div>
                ) : apiKeys.length === 0 ? (
                  <div className="text-center p-8 text-secondary text-sm border border-dashed border-card-border rounded-xl bg-background/50">
                    No API keys generated yet. Click <span className="text-foreground font-medium">Create API key</span> to generate your first Bearer token.
                  </div>
                ) : (
                  <ul className="border border-card-border rounded-xl divide-y divide-card-border bg-surface-code overflow-hidden">
                    {apiKeys.map((key) => (
                      <li
                        key={key.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-card-elevated/60 transition-colors"
                      >
                        <div className="space-y-1 min-w-0">
                          <p className="text-sm font-medium text-foreground break-words">
                            {key.name}
                          </p>
                          <p className="text-xs font-mono text-secondary break-all">
                            {key.keyPreview}
                          </p>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                          <div className="text-left sm:text-right">
                            <p className="text-xs text-secondary">Created</p>
                            <p className="font-mono text-xs font-medium text-foreground whitespace-nowrap tabular-nums">
                              {new Date(key.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRevokeKey(key.id)}
                            aria-label={`Revoke ${key.name}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-vulnerable/30 text-vulnerable hover:bg-vulnerable/10 text-xs font-medium transition-colors shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Revoke
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          <section
            aria-labelledby="api-usage-section-heading"
            className="py-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <div className="lg:col-span-4 space-y-1.5">
              <h2
                id="api-usage-section-heading"
                className="text-base font-semibold text-foreground"
              >
                Using your token
              </h2>
              <p className="text-sm text-secondary leading-relaxed">
                Pass any active <span className="font-mono text-foreground">ct_live_*</span> token in the{' '}
                <span className="font-mono text-foreground">Authorization</span> or{' '}
                <span className="font-mono text-foreground">x-api-key</span> header. Revoked keys fail immediately with HTTP 401.
              </p>
            </div>

            <div className="lg:col-span-8 surface-raised border border-card-border rounded-xl bg-card overflow-hidden">
              <div className="px-4 py-2.5 border-b border-card-border bg-card-elevated flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
                  </span>
                  <span className="font-mono text-xs text-foreground truncate">
                    POST /api/scan
                  </span>
                </div>
                <span className="font-mono text-[11px] text-secondary shrink-0">
                  Bearer header
                </span>
              </div>
              <pre className="p-4 bg-surface-code font-mono text-xs text-foreground overflow-x-auto leading-relaxed">
                <code>{`curl -X POST http://localhost:3000/api/scan \\
  -H "Authorization: Bearer ct_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{"code":"os.system(cmd)","language":"python"}'`}</code>
              </pre>
            </div>
          </section>
        </div>
      )}

      {saved && (
        <div
          role="status"
          aria-live="polite"
          className="surface-overlay fixed bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] sm:w-auto max-w-md bg-card-elevated border border-card-border-strong rounded-full px-5 py-2 text-sm text-foreground text-center z-40"
        >
          Profile updated
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center text-secondary gap-2">
          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          <span className="text-sm">Loading settings...</span>
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
