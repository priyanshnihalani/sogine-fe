import type {
  Repo,
  Run,
  User,
  UserSettings,
  DashboardStats,
  DiffLine,
  TokenUsage,
  UsageRange,
  GeminiTextModel
} from '../types';

// Helper to compute additions/deletions from diff lines
export function computeDiffCounts(lines: DiffLine[]): { additions: number; deletions: number } {
  let additions = 0;
  let deletions = 0;
  for (const line of lines) {
    if (line.type === 'add') additions++;
    else if (line.type === 'del') deletions++;
  }
  return { additions, deletions };
}

const STORAGE_KEYS = {
  USER: 'soigne_user',
  REPOS: 'soigne_repos',
  RUNS: 'soigne_runs',
  SETTINGS: 'soigne_settings',
};

// Purge any legacy dummy/mock data from localStorage
if (typeof window !== 'undefined') {
  try {
    const cachedRepos = localStorage.getItem(STORAGE_KEYS.REPOS);
    if (cachedRepos && cachedRepos.includes('acme/')) {
      localStorage.removeItem(STORAGE_KEYS.REPOS);
    }
    const cachedRuns = localStorage.getItem(STORAGE_KEYS.RUNS);
    if (cachedRuns && cachedRuns.includes('acme/')) {
      localStorage.removeItem(STORAGE_KEYS.RUNS);
    }
  } catch {
    // Ignore in non-browser env
  }
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';

const SEED_USER: User = {
  id: 'usr_849201',
  login: 'priyanshnihalani',
  name: 'Priyansh Nihalani',
  avatarUrl: 'https://avatars.githubusercontent.com/u/138807092?v=4',
  email: 'priyansh@example.com',
};

const SEED_SETTINGS: UserSettings = {
  emailOnPrOpened: true,
  emailOnFixFailed: true,
  watchedBranches: 'main, master, release/*',
  onlyWatchedBranches: true,
  pauseOnThresholdEnabled: false,
  pauseThresholdPercent: 90,
  emailOnTokenThreshold: true,
  envVars: [
    { id: 'env_1', key: 'NODE_ENV', value: 'test', isSecret: false },
    { id: 'env_2', key: 'CI', value: 'true', isSecret: false },
    { id: 'env_3', key: 'TEST_DATABASE_URL', value: 'postgres://test:test@localhost:5432/testdb', isSecret: true },
  ],
};

// ==========================================
// API Layer
// ==========================================

export const api = {
  // Auth
  auth: {
    async getSession(): Promise<{ user: User | null; isAuthenticated: boolean; hasConnectedRepos: boolean }> {
      await new Promise((r) => setTimeout(r, 40));
      const isLocal =
        typeof window !== 'undefined' &&
        (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

      let rawUser = localStorage.getItem(STORAGE_KEYS.USER);
      if (!rawUser && isLocal) {
        // Auto-seed user on localhost so all post-login pages are instantly accessible
        localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(SEED_USER));
        rawUser = JSON.stringify(SEED_USER);
      }

      if (!rawUser) {
        return { user: null, isAuthenticated: false, hasConnectedRepos: false };
      }

      const user: User = JSON.parse(rawUser);
      const repos = await api.repos.getConnected();

      return {
        user,
        isAuthenticated: true,
        hasConnectedRepos: repos.length > 0,
      };
    },

    async login(user: User = SEED_USER): Promise<User> {
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
      return user;
    },

    async logout(): Promise<void> {
      localStorage.removeItem(STORAGE_KEYS.USER);
    },
  },

  // Repos
  repos: {
    async getAll(): Promise<Repo[]> {
      try {
        const res = await fetch(`${API_BASE}/repos`);
        if (res.ok) {
          const backendRepos: Repo[] = await res.json();
          if (Array.isArray(backendRepos)) {
            localStorage.setItem(STORAGE_KEYS.REPOS, JSON.stringify(backendRepos));
            return backendRepos;
          }
        }
      } catch (err) {
        console.warn('[API] Backend unreachable for repos, using local store:', err);
      }
      const raw = localStorage.getItem(STORAGE_KEYS.REPOS);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            return parsed.filter((r: Repo) => !r.fullName?.startsWith('acme/'));
          }
        } catch {
          // ignore
        }
      }
      return [];
    },

    async getConnected(): Promise<Repo[]> {
      const all = await api.repos.getAll();
      return all.filter((r) => r.monitored);
    },

    async connectRepos(repoIds: string[]): Promise<Repo[]> {
      for (const id of repoIds) {
        await api.repos.toggleMonitoring(id, true);
      }
      return api.repos.getAll();
    },

    async disconnectRepo(repoId: string): Promise<Repo[]> {
      await api.repos.toggleMonitoring(repoId, false);
      return api.repos.getAll();
    },

    async toggleMonitoring(repoId: string, monitored: boolean): Promise<Repo> {
      try {
        const res = await fetch(`${API_BASE}/repos/${repoId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ monitored }),
        });
        if (res.ok) {
          const updatedRepo = await res.json();
          const all = await api.repos.getAll();
          const updated = all.map((r) => (r.id === repoId ? { ...r, monitored } : r));
          localStorage.setItem(STORAGE_KEYS.REPOS, JSON.stringify(updated));
          return updatedRepo;
        }
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to update repository monitoring');
      } catch (err: any) {
        if (err.message && !err.message.includes('fetch failed') && !err.message.includes('NetworkError')) {
          throw err;
        }
        const all = await api.repos.getAll();
        const updated = all.map((r) => (r.id === repoId ? { ...r, monitored } : r));
        localStorage.setItem(STORAGE_KEYS.REPOS, JSON.stringify(updated));
        const found = updated.find((r) => r.id === repoId);
        if (!found) throw new Error('Repo not found');
        return found;
      }
    },

    async getById(repoId: string): Promise<Repo | null> {
      try {
        const res = await fetch(`${API_BASE}/repos/${encodeURIComponent(repoId)}`);
        if (res.ok) {
          return await res.json();
        }
      } catch (err) {
        console.warn(`[API] Failed to fetch repo ${repoId} from backend:`, err);
      }

      const all = await api.repos.getAll();
      const repo = all.find((r) => r.id === repoId || r.name === repoId || r.fullName === repoId);
      if (!repo) return null;
      return repo;
    },

    async updateRepo(repoId: string, updates: Partial<Repo>): Promise<Repo> {
      try {
        const res = await fetch(`${API_BASE}/repos/${encodeURIComponent(repoId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updates),
        });
        if (res.ok) {
          const updatedRepo: Repo = await res.json();
          const all = await api.repos.getAll();
          const updated = all.map((r) => (r.id === repoId || r.fullName === repoId ? updatedRepo : r));
          localStorage.setItem(STORAGE_KEYS.REPOS, JSON.stringify(updated));
          return updatedRepo;
        }
      } catch (err) {
        console.warn(`[API] Failed to update repo ${repoId} on backend:`, err);
      }

      const all = await api.repos.getAll();
      const updated = all.map((r) => (r.id === repoId || r.fullName === repoId ? { ...r, ...updates } : r));
      localStorage.setItem(STORAGE_KEYS.REPOS, JSON.stringify(updated));
      const found = updated.find((r) => r.id === repoId || r.fullName === repoId);
      if (!found) throw new Error('Repo not found');
      return found;
    },
  },

  // Runs
  runs: {
    async getAll(filter?: { repo?: string; status?: string }): Promise<Run[]> {
      try {
        const res = await fetch(`${API_BASE}/runs`);
        if (res.ok) {
          const backendRuns: Run[] = await res.json();
          let list = Array.isArray(backendRuns) ? backendRuns : [];
          if (filter?.repo && filter.repo !== 'all') {
            list = list.filter((r) => r.repo === filter.repo);
          }
          if (filter?.status && filter.status !== 'all') {
            list = list.filter((r) => r.status.toLowerCase() === filter.status?.toLowerCase());
          }
          localStorage.setItem(STORAGE_KEYS.RUNS, JSON.stringify(list));
          return list;
        }
      } catch (err) {
        console.warn('[API] Backend unreachable for runs, using local store:', err);
      }

      // Fallback if backend is offline or has no runs yet
      const raw = localStorage.getItem(STORAGE_KEYS.RUNS);
      let list: Run[] = [];
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            list = parsed.filter((r: Run) => !r.repo?.startsWith('acme/'));
          }
        } catch {
          // ignore
        }
      }

      if (filter?.repo && filter.repo !== 'all') {
        list = list.filter((r) => r.repo === filter.repo);
      }
      if (filter?.status && filter.status !== 'all') {
        list = list.filter((r) => r.status.toLowerCase() === filter.status?.toLowerCase());
      }
      return list;
    },

    async getById(id: string): Promise<Run | null> {
      try {
        const res = await fetch(`${API_BASE}/runs/${id}`);
        if (res.ok) {
          return await res.json();
        }
      } catch (err) {
        console.warn(`[API] Failed to fetch run #${id} from backend:`, err);
      }

      const all = await api.runs.getAll();
      return all.find((r) => r.id === id) || null;
    },

    async rerun(id: string): Promise<Run> {
      try {
        const res = await fetch(`${API_BASE}/runs/${id}/rerun`, { method: 'POST' });
        if (res.ok) {
          return await res.json();
        }
      } catch (err) {
        console.warn(`[API] Backend rerun failed for #${id}, falling back:`, err);
      }

      await new Promise((r) => setTimeout(r, 200));
      const all = await api.runs.getAll();
      const run = all.find((r) => r.id === id);
      if (!run) throw new Error('Run not found');

      const updated: Run = {
        ...run,
        status: 'Investigating',
        duration: 're-running...',
        steps: run.steps.map((s, idx) => ({
          ...s,
          status: idx === 0 ? 'completed' : idx === 1 ? 'in_progress' : 'pending',
        })),
      };

      const newList = all.map((r) => (r.id === id ? updated : r));
      localStorage.setItem(STORAGE_KEYS.RUNS, JSON.stringify(newList));
      return updated;
    },

    async dismiss(id: string): Promise<void> {
      try {
        const res = await fetch(`${API_BASE}/runs/${id}`, { method: 'DELETE' });
        if (res.ok) {
          return;
        }
      } catch (err) {
        console.warn(`[API] Backend dismiss failed for #${id}, falling back:`, err);
      }

      await new Promise((r) => setTimeout(r, 150));
      const all = await api.runs.getAll();
      const newList = all.filter((r) => r.id !== id);
      localStorage.setItem(STORAGE_KEYS.RUNS, JSON.stringify(newList));
    },

    async getStats(): Promise<DashboardStats> {
      const connectedRepos = await api.repos.getConnected();
      const allRuns = await api.runs.getAll();
      const verifiedCount = allRuns.filter((r) => r.status === 'PR opened' || r.status === 'Merged').length;
      const mergedCount = allRuns.filter((r) => r.status === 'Merged').length;
      const mergeRate = verifiedCount > 0 ? Math.round((mergedCount / verifiedCount) * 100) : 0;

      return {
        reposMonitored: connectedRepos.length,
        failuresDetected30d: allRuns.length,
        fixesVerified: verifiedCount,
        mergeRate,
      };
    },
  },

  // Settings
  settings: {
    async getAvailableModels(apiKey?: string): Promise<{ models: GeminiTextModel[] }> {
      const validKey = apiKey && !apiKey.includes('••••') ? apiKey : undefined;
      const url = validKey
        ? `${API_BASE}/settings/models?apiKey=${encodeURIComponent(validKey)}`
        : `${API_BASE}/settings/models`;

      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Failed to fetch models from Google: ${res.statusText}`);
      }
      return await res.json();
    },
    async get(): Promise<UserSettings> {
      try {
        const res = await fetch(`${API_BASE}/settings`);
        if (res.ok) {
          return await res.json();
        }
      } catch (err) {
        console.warn('[API] Backend unreachable for settings, using local store:', err);
      }

      await new Promise((r) => setTimeout(r, 80));
      const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (raw) return JSON.parse(raw);
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(SEED_SETTINGS));
      return SEED_SETTINGS;
    },

    async update(patch: Partial<UserSettings>): Promise<UserSettings> {
      try {
        const res = await fetch(`${API_BASE}/settings`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        if (res.ok) {
          const updated = await res.json();
          localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(updated));
          return updated;
        }
      } catch (err) {
        console.warn('[API] Backend update failed for settings, falling back:', err);
      }

      await new Promise((r) => setTimeout(r, 150));
      const current = await api.settings.get();
      const updated = { ...current, ...patch };
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(updated));
      return updated;
    },

    async deleteAllData(): Promise<void> {
      await new Promise((r) => setTimeout(r, 300));
      localStorage.clear();
    },
  },

  // ========================================================
  // Usage & Limits API (Token consumption tracking)
  //
  // NOTE: In a production backend, this aggregates a
  // `token_usage_events` table (run_id, stage, model, input_tokens, output_tokens, created_at)
  // recorded from each LLM response's usage field.
  // ========================================================
  usage: {
    async getTokenUsage(range: UsageRange = { preset: 'today' }, repoId?: string): Promise<TokenUsage> {
      try {
        const params = new URLSearchParams();
        if (range.preset) params.set('preset', range.preset);
        if (repoId && repoId !== 'all') params.set('repo', repoId);

        const res = await fetch(`${API_BASE}/usage?${params.toString()}`);
        if (res.ok) {
          return await res.json();
        }
      } catch (err) {
        console.warn('[API] Backend unreachable for token usage, using local store:', err);
      }

      await new Promise((r) => setTimeout(r, 40));

      const dailyLimit = 500000;
      const allConnected = await api.repos.getConnected();
      const allRuns = await api.runs.getAll();

      // Aggregate real tokens from runs
      const allSteps = allRuns.flatMap((r) => r.steps || []);
      const totalTokens = allSteps.reduce((sum, s) => sum + (s.tokens || 0), 0);

      const now = new Date();
      const nextReset = new Date(now);
      nextReset.setHours(24, 0, 0, 0);

      // Daily breakdown
      const byDay: TokenUsage['byDay'] = [];
      const numDays = range.preset === '7d' ? 7 : 30;

      for (let i = numDays - 1; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        // In fallback mode, today has totalTokens and previous days have 0
        const isToday = i === 0;
        byDay.push({
          date: dateStr,
          used: isToday ? totalTokens : 0,
          limit: dailyLimit,
        });
      }

      let used = totalTokens;
      let remaining: number | null = null;
      let fromDate = now.toISOString().split('T')[0];
      let toDate = now.toISOString().split('T')[0];

      if (range.preset === 'today') {
        used = totalTokens;
        remaining = Math.max(0, dailyLimit - totalTokens);
        fromDate = toDate;
      } else if (range.preset === '7d') {
        remaining = null;
        fromDate = byDay[0]?.date || fromDate;
      } else if (range.preset === '30d') {
        remaining = null;
        fromDate = byDay[0]?.date || fromDate;
      } else if (range.preset === 'month') {
        const monthlyCap = 5000000;
        remaining = Math.max(0, monthlyCap - used);
        fromDate = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
      } else if (range.preset === 'custom') {
        fromDate = range.from;
        toDate = range.to;
        remaining = null;
      }

      // Stage breakdown
      const investigateTokens = allSteps
        .filter((s) => s.name?.toLowerCase().includes('investigat'))
        .reduce((sum, s) => sum + (s.tokens || 0), 0);
      const patchTokens = allSteps
        .filter((s) => s.name?.toLowerCase().includes('patch'))
        .reduce((sum, s) => sum + (s.tokens || 0), 0);
      const criticTokens = allSteps
        .filter((s) => s.name?.toLowerCase().includes('verif'))
        .reduce((sum, s) => sum + (s.tokens || 0), 0);

      const byStage: TokenUsage['byStage'] = [
        {
          stage: 'investigate',
          input: Math.round(investigateTokens * 0.8),
          output: Math.round(investigateTokens * 0.2),
        },
        {
          stage: 'patch',
          input: Math.round(patchTokens * 0.75),
          output: Math.round(patchTokens * 0.25),
        },
        {
          stage: 'critic',
          input: Math.round(criticTokens * 0.8),
          output: Math.round(criticTokens * 0.2),
        },
      ];

      // Repo breakdown from real connected repos
      let byRepo: TokenUsage['byRepo'] = allConnected.map((r) => {
        const repoRuns = allRuns.filter((run) => run.repo === r.fullName);
        const repoTokens = repoRuns
          .flatMap((run) => run.steps || [])
          .reduce((sum, s) => sum + (s.tokens || 0), 0);

        return {
          repo: r.fullName,
          used: repoTokens,
          runs: repoRuns.length,
        };
      });

      if (repoId && repoId !== 'all') {
        byRepo = byRepo.filter((r) => r.repo === repoId);
        if (byRepo.length > 0) {
          used = byRepo[0].used;
          if (range.preset === 'today') {
            remaining = Math.max(0, dailyLimit - used);
          }
        }
      }

      return {
        range: { from: fromDate, to: toDate },
        limit: {
          daily: dailyLimit,
          monthly: range.preset === 'month' ? 5000000 : undefined,
        },
        used,
        remaining,
        resetsAt: nextReset.toISOString(),
        byDay,
        byStage,
        byRepo,
      };
    },

    subscribeTokenUsage(cb: (usage: TokenUsage) => void, range: UsageRange = { preset: 'today' }): () => void {
      let isSubscribed = true;

      const trigger = async () => {
        if (!isSubscribed || (typeof document !== 'undefined' && document.hidden)) return;
        try {
          const data = await api.usage.getTokenUsage(range);
          if (isSubscribed) cb(data);
        } catch {
          // Handled gracefully in subscriber
        }
      };

      // Initial call
      trigger();

      const intervalId = window.setInterval(trigger, 5000);

      const handleVisibilityChange = () => {
        if (!document.hidden && isSubscribed) {
          trigger();
        }
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);

      return () => {
        isSubscribed = false;
        window.clearInterval(intervalId);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      };
    },
  },
};
