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
        }
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) {
          setKeyError('Unable to load API keys.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab]);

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
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl mx-auto">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-card-border pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Settings
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Manage your profile details and API keys for authenticated scans.
          </p>
        </div>

        {activeTab === 'profile' && (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity"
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
        )}
      </header>

      {saveError && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-md border border-vulnerable/30 bg-vulnerable/10 text-vulnerable text-sm"
        >
          {saveError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <div
            role="tablist"
            aria-label="Settings sections"
            className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0"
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
                  onClick={() => setSelectedTab(tab.id)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm whitespace-nowrap transition-colors ${
                    isSelected
                      ? 'bg-card border border-card-border-strong text-foreground font-medium'
                      : 'text-secondary hover:text-foreground hover:bg-card border border-transparent'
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

          <div className="pt-3 border-t border-card-border">
            <button
              type="button"
              onClick={() => {
                clearAllAnalyzeStates();
                signOut({ callbackUrl: '/login' });
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md border border-vulnerable/30 text-vulnerable hover:bg-vulnerable/10 text-sm font-medium transition-colors"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Terminate session
            </button>
          </div>
        </div>

        <div className="lg:col-span-3">
          <div className="surface-raised border border-card-border rounded-lg bg-card p-4 sm:p-6">
            {activeTab === 'profile' ? (
              <div className="space-y-6">
                <div className="flex items-center gap-4 border-b border-card-border pb-5">
                  <div className="w-12 h-12 rounded-md bg-surface-code border border-card-border-strong flex items-center justify-center font-mono text-sm font-semibold text-foreground shrink-0">
                    {userInitials}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-medium text-foreground truncate">
                      {name || 'CodeTrust User'}
                    </h2>
                    <p className="text-sm text-secondary break-all">
                      {email}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-name"
                      className="block text-sm font-medium text-foreground"
                    >
                      Display name
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      value={name}
                      onChange={(e) => setDraftName(e.target.value)}
                      className="w-full px-3 py-2 bg-surface-code border border-card-border rounded-md text-sm text-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="profile-email"
                      className="block text-sm font-medium text-foreground"
                    >
                      Email address
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      value={email}
                      readOnly
                      className="w-full px-3 py-2 bg-background border border-card-border rounded-md text-sm text-secondary cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-bio"
                    className="block text-sm font-medium text-foreground"
                  >
                    Bio
                  </label>
                  <textarea
                    id="profile-bio"
                    rows={3}
                    value={bio}
                    onChange={(e) => setDraftBio(e.target.value)}
                    placeholder="Add a short bio..."
                    className="w-full px-3 py-2 bg-surface-code border border-card-border rounded-md text-sm text-foreground placeholder:text-secondary focus:outline-none focus:border-primary resize-none"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-card-border pb-4">
                  <div>
                    <h2 className="text-base font-medium text-foreground">
                      API Keys
                    </h2>
                    <p className="text-xs text-secondary mt-0.5">
                      Use keys with <span className="font-mono text-foreground">Authorization: Bearer &lt;key&gt;</span> for programmatic scans.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCreateKey}
                    disabled={isCreatingKey}
                    className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity"
                  >
                    {isCreatingKey ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    )}
                    {isCreatingKey ? 'Generating...' : 'Create key'}
                  </button>
                </div>

                {keyError && (
                  <div
                    role="alert"
                    className="px-3 py-2 rounded-md border border-vulnerable/30 bg-vulnerable/10 text-vulnerable text-sm"
                  >
                    {keyError}
                  </div>
                )}

                {newlyCreatedKey && (
                  <div className="p-3.5 rounded-md border border-safe/30 bg-safe/10 space-y-2">
                    <p className="text-xs font-medium text-safe">
                      Copy your new API key now — it will not be shown again.
                    </p>
                    <div className="flex items-center justify-between gap-3 bg-surface-code border border-card-border px-3 py-2 rounded-md">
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
                        className="p-1.5 rounded-md hover:bg-card-elevated text-secondary hover:text-foreground transition-colors shrink-0"
                      >
                        {copiedKey ? (
                          <Check className="w-4 h-4 text-safe" aria-hidden="true" />
                        ) : (
                          <Copy className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  {apiKeys.length === 0 ? (
                    <div className="text-center p-6 text-secondary text-sm border border-dashed border-card-border rounded-md bg-background/50">
                      No API keys generated yet. Create one to authenticate external scan requests with Bearer auth.
                    </div>
                  ) : (
                    <ul className="border border-card-border rounded-md divide-y divide-card-border bg-surface-code overflow-hidden">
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
                              className="p-2 rounded-md border border-vulnerable/30 text-vulnerable hover:bg-vulnerable/10 transition-colors shrink-0"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {saved && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] sm:w-auto max-w-md bg-card-elevated border border-card-border-strong rounded-md px-4 py-2 text-sm text-foreground z-40"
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
