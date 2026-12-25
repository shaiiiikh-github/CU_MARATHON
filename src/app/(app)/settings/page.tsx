'use client';

import { useState, useEffect, Suspense } from 'react';
import {
  User,
  Key,
  LogOut,
  Check,
  Save,
  Zap,
  Trash2,
  Copy,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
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
  const [selectedTab, setSelectedTab] = useState<string | null>(null);
  const activeTab = selectedTab ?? (tabParam === 'api' ? 'api' : 'profile');

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [isCreatingKey, setIsCreatingKey] = useState(false);
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<string | null>(null);
  const [keyError, setKeyError] = useState<string | null>(null);

  const { data: session, update } = useSession();

  const [serverProfile, setServerProfile] = useState<{
    name?: string | null;
    email?: string | null;
    bio?: string | null;
  } | null>(null);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [draftBio, setDraftBio] = useState<string | null>(null);

  const name = draftName ?? serverProfile?.name ?? session?.user?.name ?? '';
  const email = serverProfile?.email ?? session?.user?.email ?? '';
  const bio = draftBio ?? serverProfile?.bio ?? session?.user?.bio ?? '';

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
        .map((n) => n[0])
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
    try {
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: `CodeTrust Interface ${apiKeys.length + 1}` }),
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
        await update({
          name: updated.name ?? name,
          bio: updated.bio ?? bio,
        });
        setDraftName(null);
        setDraftBio(null);
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      } else {
        let message = 'Failed to save profile.';
        try {
          const errBody = await res.json();
          if (errBody?.error) message = errBody.error;
        } catch {
          // Keep default error message when response is not JSON.
        }
        setSaveError(message);
      }
    } catch (error) {
      console.error('Error saving:', error);
      setSaveError('Unable to reach server while saving profile.');
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { id: 'profile', icon: User, label: 'Profile' },
    { id: 'api', icon: Key, label: 'API Keys' },
  ];

  return (
    <div className="p-4 md:p-8 space-y-8 max-w-6xl mx-auto relative min-h-screen">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 relative z-10">
        <div>
          <motion.div
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-2 mb-3 text-primary font-black text-[10px] tracking-widest uppercase"
          >
            <Zap className="w-4 h-4" /> Account Configuration
          </motion.div>
          <h1 className="text-3xl md:text-5xl font-black italic tracking-tighter">
            Account <span className="gradient-text">Settings</span>
          </h1>
          <p className="text-secondary text-sm mt-3 max-w-xl font-medium">
            Manage your profile details and API keys for authenticated scans.
          </p>
        </div>
        {activeTab === 'profile' && (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="w-full md:w-auto px-6 md:px-8 py-3 bg-foreground text-background rounded-2xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-white transition-all active:scale-95 shadow-xl disabled:opacity-50"
          >
            {saving ? (
              <div className="w-4 h-4 border-2 border-background/30 border-t-background rounded-full animate-spin"></div>
            ) : saved ? (
              <Check className="w-4 h-4" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {saving ? 'Syncing...' : saved ? 'Saved' : 'Save Changes'}
          </button>
        )}
      </div>

      {saveError && (
        <div className="p-4 rounded-xl border border-vulnerable/30 bg-vulnerable/10 text-vulnerable text-xs font-bold relative z-10">
          {saveError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 relative z-10">
        <div className="lg:col-span-1 space-y-2">
          <div className="lg:hidden -mx-1 px-1 overflow-x-auto pb-2">
            <div className="flex gap-2 min-w-max">
              {tabs.map((tab) => (
                <button
                  key={`mobile-${tab.id}`}
                  type="button"
                  onClick={() => setSelectedTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                    activeTab === tab.id
                      ? 'glass bg-primary/10 border border-primary/30 text-primary'
                      : 'text-secondary border border-card-border hover:text-foreground'
                  }`}
                >
                  <tab.icon className="w-4 h-4" />
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedTab(tab.id)}
              className={`hidden lg:flex w-full items-center gap-3 px-5 py-4 rounded-2xl transition-all duration-300 relative group overflow-hidden ${
                activeTab === tab.id
                  ? 'glass bg-primary/10 border-primary/30 text-primary'
                  : 'text-secondary hover:bg-card/40 hover:text-foreground'
              }`}
            >
              {activeTab === tab.id && (
                <motion.div
                  layoutId="active-tab"
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
                />
              )}
              <tab.icon
                className={`w-5 h-5 ${
                  activeTab === tab.id
                    ? 'text-primary'
                    : 'text-secondary group-hover:text-foreground'
                }`}
              />
              <span className="font-bold text-sm">{tab.label}</span>
            </button>
          ))}

          <div className="pt-3 lg:pt-8 px-0 lg:px-4">
            <button
              type="button"
              onClick={() => {
                clearAllAnalyzeStates();
                signOut({ callbackUrl: '/login' });
              }}
              className="w-full flex items-center gap-3 p-4 rounded-2xl text-vulnerable hover:bg-vulnerable/10 transition-all font-black text-xs uppercase tracking-widest border border-vulnerable/20"
            >
              <LogOut className="w-4 h-4" /> Terminate Session
            </button>
          </div>
        </div>

        <div className="lg:col-span-3">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="glass p-4 sm:p-6 md:p-8 rounded-3xl border border-card-border bg-card/5 min-h-0 sm:min-h-[420px]"
            >
              {activeTab === 'profile' && (
                <div className="space-y-6 sm:space-y-8">
                  <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-8 border-b border-card-border pb-6 sm:pb-8">
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-2xl sm:text-3xl font-black shadow-2xl shrink-0">
                      {userInitials}
                    </div>
                    <div className="text-center sm:text-left space-y-1.5 sm:space-y-2 min-w-0">
                      <h2 className="text-xl sm:text-2xl font-black italic wrap-break-word">
                        {name || 'CodeTrust User'}
                      </h2>
                      <p className="text-sm text-secondary font-medium break-all">
                        {email}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label
                        htmlFor="profile-name"
                        className="text-[10px] text-secondary font-black uppercase tracking-widest px-1"
                      >
                        Display Name
                      </label>
                      <input
                        id="profile-name"
                        type="text"
                        value={name}
                        onChange={(e) => setDraftName(e.target.value)}
                        className="w-full px-5 py-3 bg-background/50 border border-card-border rounded-xl focus:outline-none focus:border-primary/50 transition-all font-bold"
                      />
                    </div>
                    <div className="space-y-2">
                      <label
                        htmlFor="profile-email"
                        className="text-[10px] text-secondary font-black uppercase tracking-widest px-1"
                      >
                        Email Address
                      </label>
                      <input
                        id="profile-email"
                        type="email"
                        value={email}
                        readOnly
                        className="w-full px-5 py-3 bg-background/30 border border-card-border rounded-xl text-secondary font-bold cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor="profile-bio"
                      className="text-[10px] text-secondary font-black uppercase tracking-widest px-1"
                    >
                      Bio
                    </label>
                    <textarea
                      id="profile-bio"
                      rows={3}
                      value={bio}
                      onChange={(e) => setDraftBio(e.target.value)}
                      placeholder="Add a short bio..."
                      className="w-full px-5 py-3 bg-background/50 border border-card-border rounded-xl focus:outline-none focus:border-primary/50 transition-all font-bold resize-none"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'api' && (
                <div className="space-y-6 sm:space-y-8">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-card-border pb-6">
                    <h2 className="text-xl font-black italic">API Keys</h2>
                    <button
                      type="button"
                      onClick={handleCreateKey}
                      disabled={isCreatingKey}
                      className="px-4 sm:px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                    >
                      {isCreatingKey ? (
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      ) : (
                        <Zap className="w-4 h-4" />
                      )}
                      {isCreatingKey ? 'Generating...' : 'Create Key'}
                    </button>
                  </div>

                  {keyError && (
                    <div className="p-4 rounded-xl border border-vulnerable/30 bg-vulnerable/10 text-vulnerable text-xs font-bold">
                      {keyError}
                    </div>
                  )}

                  {newlyCreatedKey && (
                    <div className="p-4 rounded-xl border border-safe/30 bg-safe/10 space-y-2">
                      <p className="text-xs font-black uppercase tracking-widest text-safe">
                        Copy your new API key now — it will not be shown again
                      </p>
                      <div className="flex items-center justify-between gap-3 bg-background/60 p-3 rounded-lg">
                        <code className="text-xs font-mono break-all text-foreground">
                          {newlyCreatedKey}
                        </code>
                        <button
                          type="button"
                          onClick={() =>
                            navigator.clipboard.writeText(newlyCreatedKey)
                          }
                          aria-label="Copy API key"
                          className="p-2 rounded-lg hover:bg-card text-secondary hover:text-foreground transition-colors shrink-0"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-4">
                    {apiKeys.length === 0 ? (
                      <div className="text-center p-8 text-secondary font-medium text-sm border border-dashed border-card-border rounded-2xl">
                        No API keys generated yet. Create one to authenticate external scan requests with Bearer auth.
                      </div>
                    ) : (
                      apiKeys.map((key) => (
                        <div
                          key={key.id}
                          className="p-4 sm:p-6 glass rounded-2xl border border-card-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6 hover:border-primary/20 transition-all group"
                        >
                          <div className="space-y-1 min-w-0 w-full sm:w-auto">
                            <p className="font-black italic text-sm wrap-break-word">{key.name}</p>
                            <div className="flex items-center gap-3">
                              <p className="text-xs font-mono text-secondary bg-background/50 px-3 py-1 rounded-md break-all">
                                {key.keyPreview}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-card-border/50">
                            <div className="text-left sm:text-right">
                              <p className="text-[10px] text-secondary font-black uppercase mb-0.5 sm:mb-1">
                                Created
                              </p>
                              <p className="text-xs font-bold whitespace-nowrap">
                                {new Date(key.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRevokeKey(key.id)}
                              aria-label={`Revoke ${key.name}`}
                              className="p-2 rounded-lg border border-vulnerable/20 text-vulnerable hover:bg-vulnerable/10 transition-colors shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence>
        {saved && (
          <motion.div
            initial={{ opacity: 0, y: 50, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 20, x: '-50%' }}
            className="fixed bottom-6 sm:bottom-10 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] sm:w-auto glass px-4 sm:px-8 py-3 sm:py-4 rounded-3xl border border-primary/30 shadow-2xl flex items-center justify-center gap-3 sm:gap-4 z-[100]"
          >
            <div className="w-2 h-2 rounded-full bg-primary animate-ping"></div>
            <span className="text-[10px] font-black uppercase tracking-widest">
              Profile Updated
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-primary">
          Loading Settings...
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
