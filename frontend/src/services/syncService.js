import { api } from './api.js';
import { animeService } from './animeService.js';

const MAX_SYNC_ATTEMPTS = 3;
const SYNC_BACKOFF_MS = [1000, 2000];
const SYNC_FAILED_KEY = 'syncFailedQueue';

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function syncWithRetry(payload) {
    let lastError;
    for (let attempt = 1; attempt <= MAX_SYNC_ATTEMPTS; attempt++) {
        try {
            return await api.post('/sync/sync-all', payload);
        } catch (e) {
            lastError = e;
            if (attempt < MAX_SYNC_ATTEMPTS) {
                await sleep(SYNC_BACKOFF_MS[attempt - 1]);
            }
        }
    }
    throw lastError;
}

function readFailedSyncs() {
    try {
        const raw = localStorage.getItem(SYNC_FAILED_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
}

function writeFailedSyncs(arr) {
    try {
        localStorage.setItem(SYNC_FAILED_KEY, JSON.stringify(arr));
    } catch (_) { }
}

function enqueueFailedSync(payload) {
    const arr = readFailedSyncs();
    const dup = arr.some((p) => {
        if (!p || !p.animeData || !payload || !payload.animeData) return false;
        try {
            return (
                JSON.stringify(p.animeData) === JSON.stringify(payload.animeData) &&
                JSON.stringify(p.userProfile) === JSON.stringify(payload.userProfile)
            );
        } catch (_) {
            return false;
        }
    });
    if (!dup) {
        arr.push(payload);
    }
    writeFailedSyncs(arr.slice(-50));
}

async function flushFailedSyncs() {
    const arr = readFailedSyncs();
    if (!arr.length) return;
    const remaining = [];
    for (const payload of arr) {
        try {
            await syncWithRetry(payload);
        } catch (_) {
            remaining.push(payload);
        }
    }
    writeFailedSyncs(remaining);
}

export const syncService = {
    _timer: null,
    _inflightLoad: null,
    _currentSync: null,

    buildPayload() {
        return {
            animeData: JSON.parse(localStorage.getItem('animeData') || '[]'),
            activityLog: JSON.parse(localStorage.getItem('activityLog') || '[]'),
            userProfile: JSON.parse(localStorage.getItem('userProfile') || '{}'),
            unlockedAchievements: JSON.parse(localStorage.getItem('unlockedAchievements') || '[]'),
            userXpHistory: JSON.parse(localStorage.getItem('userXpHistory') || '[]'),
            animeContributions: JSON.parse(localStorage.getItem('animeContributions') || '{}'),
            appSettings: JSON.parse(localStorage.getItem('appSettings') || '{}'),
            levelData: {
                totalXP: parseInt(localStorage.getItem('userXP') || '0', 10),
                level: parseInt(localStorage.getItem('userLevel') || '1', 10),
                title: localStorage.getItem('userLevelTitle') || 'Rookie',
            },
            dailyXP: {
                date: new Date().toDateString(),
                xp: parseInt(localStorage.getItem(`dailyXP_${new Date().toDateString()}`) || '0', 10),
            },
            xpPendingQueue: JSON.parse(localStorage.getItem('xpPendingQueue') || '[]'),
            lastResetDate: localStorage.getItem('lastResetDate'),
            streakData: {
                streak: parseInt(localStorage.getItem('streak') || '0', 10),
                lastActive: localStorage.getItem('lastActive'),
            },
            lastModified: new Date().toISOString(),
            localLastModified: localStorage.getItem('localLastModified'),
        };
    },

    async syncToCloud(payload) {
        if (!localStorage.getItem('authToken') || !navigator.onLine) {
            return false;
        }

        if (this._currentSync) {
            return this._currentSync;
        }

        const dataToSend = payload || this.buildPayload();

        this._currentSync = syncWithRetry(dataToSend)
            .then((res) => {
                if (res && res.data && res.data.adminOverrides != null) {
                    const overrides = res.data.adminOverrides;
                    const hasActiveOverride =
                      overrides && overrides.isOverride === true && typeof overrides.totalXP === 'number';
                    if (hasActiveOverride) {
                        localStorage.setItem('adminOverrides', JSON.stringify(overrides));
                    } else {
                        localStorage.removeItem('adminOverrides');
                    }
                    window.dispatchEvent(new CustomEvent('uiRefresh'));
                }
                return true;
            })
            .catch((e) => {
                console.error('[Sync] Failed after retries:', e);
                enqueueFailedSync(dataToSend);
                return false;
            })
            .finally(() => {
                this._currentSync = null;
            });

        return this._currentSync;
    },

    scheduleSync() {
        clearTimeout(this._timer);
        this._timer = setTimeout(() => this.syncToCloud(), 500);
    },

    async loadFromCloud() {
        if (this._inflightLoad) return this._inflightLoad;

        this._inflightLoad = (async () => {
            const res = await api.get(`/sync/load-all?_t=${Date.now()}`);
            if (!res.success) throw new Error(res.error || 'Load failed');

            const { data } = res;

            const localLastModified = localStorage.getItem('localLastModified');
            const cloudLastModified = data.lastModified;
            const cloudIsNewer =
              cloudLastModified &&
              (!localLastModified || new Date(cloudLastModified) > new Date(localLastModified));

            const safeParse = (key, fallback) => {
                try {
                    const v = localStorage.getItem(key);
                    return v ? JSON.parse(v) : fallback;
                } catch {
                    return fallback;
                }
            };

            const mergeAnimeData = (cloudList) => {
                const localList = safeParse('animeData', []) || [];
                const cloudMap = new Map();
                (cloudList || []).forEach((a) => {
                    if (a && a.id != null) cloudMap.set(String(a.id), a);
                });
                const merged = localList.map((l) => {
                    if (l && l.id != null && cloudMap.has(String(l.id))) {
                        return cloudMap.get(String(l.id));
                    }
                    return l;
                });
                cloudList.forEach((a) => {
                    if (a && a.id != null && !localList.some((l) => l != null && String(l.id) === String(a.id))) {
                        merged.push(a);
                    }
                });
                const cleanList = animeService.reindexIds(merged);
                localStorage.setItem('animeData', JSON.stringify(cleanList));
            };

            const mergeActivityLog = (cloudLog) => {
                const localLog = safeParse('activityLog', []) || [];
                const cloudEntries = Array.isArray(cloudLog) ? cloudLog : [];
                const idSet = new Set(localLog.map((i) => i && i.id ? String(i.id) : null).filter(Boolean));
                const merged = [...localLog];
                cloudEntries.forEach((entry) => {
                    if (entry && entry.id && !idSet.has(String(entry.id))) {
                        merged.push(entry);
                        idSet.add(String(entry.id));
                    }
                });
                localStorage.setItem('activityLog', JSON.stringify(merged.slice(0, 500)));
            };

            const unionArray = (key, cloudArr) => {
                const localArr = safeParse(key, []) || [];
                const cloudEntries = Array.isArray(cloudArr) ? cloudArr : [];
                const existing = new Set(localArr.map(String));
                const merged = [...localArr];
                cloudEntries.forEach((item) => {
                    const s = String(item);
                    if (!existing.has(s)) {
                        merged.push(item);
                        existing.add(s);
                    }
                });
                localStorage.setItem(key, JSON.stringify(merged));
            };

            if (cloudIsNewer && data.animeData != null) {
                mergeAnimeData(data.animeData);
            }
            if (cloudIsNewer && data.activityLog != null) {
                mergeActivityLog(data.activityLog);
            }
            if (data.unlockedAchievements != null) {
                unionArray('unlockedAchievements', data.unlockedAchievements);
            }
            if (data.userXpHistory != null) {
                unionArray('userXpHistory', data.userXpHistory);
            }
            if (data.animeContributions != null) {
                const localContrib = safeParse('animeContributions', {}) || {};
                const mergedContrib = { ...localContrib, ...data.animeContributions };
                localStorage.setItem('animeContributions', JSON.stringify(mergedContrib));
            }
            if (data.appSettings != null) {
                const localSettings = safeParse('appSettings', {}) || {};
                const mergedSettings = { ...localSettings, ...data.appSettings };
                localStorage.setItem('appSettings', JSON.stringify(mergedSettings));
            }
            if (data.xpPendingQueue != null) {
                const localQueue = safeParse('xpPendingQueue', []) || [];
                const cloudQueue = Array.isArray(data.xpPendingQueue) ? data.xpPendingQueue : [];
                const idSet = new Set(localQueue.map((i) => i && i.animeId ? String(i.animeId) : null).filter(Boolean));
                const merged = [...localQueue];
                cloudQueue.forEach((item) => {
                    if (item && item.animeId && !idSet.has(String(item.animeId))) {
                        merged.push(item);
                        idSet.add(String(item.animeId));
                    }
                });
                localStorage.setItem('xpPendingQueue', JSON.stringify(merged));
            }

            if (data.userProfile != null || data.levelData != null) {
                let existingProfile = {};
                try {
                    existingProfile = JSON.parse(localStorage.getItem('userProfile') || '{}');
                } catch (e) {
                    existingProfile = {};
                }

                const cloudProfile = data.userProfile || {};
                const levelData = data.levelData || {};
                const mergedProfile = { ...existingProfile, ...cloudProfile };

                if (typeof levelData.totalXP === 'number') {
                    mergedProfile.totalExp = levelData.totalXP;
                } else if (typeof mergedProfile.totalExp !== 'number') {
                    const mirror = parseInt(localStorage.getItem('userXP') || '0', 10);
                    mergedProfile.totalExp = Number.isFinite(mirror) ? mirror : 0;
                }

                if (typeof levelData.level === 'number') {
                    mergedProfile.level = levelData.level;
                }
                if (typeof levelData.title === 'string' && levelData.title) {
                    mergedProfile.title = levelData.title;
                }

                localStorage.setItem('userProfile', JSON.stringify(mergedProfile));
            }

            if (data.levelData) {
                if (typeof data.levelData.totalXP === 'number') {
                    localStorage.setItem('userXP', String(data.levelData.totalXP));
                }
                if (typeof data.levelData.level === 'number') {
                    localStorage.setItem('userLevel', String(data.levelData.level));
                }
                if (data.levelData.title) {
                    localStorage.setItem('userLevelTitle', data.levelData.title);
                }
            }

            if (data.streakData) {
                localStorage.setItem('streak', String(data.streakData.streak || 0));
                if (data.streakData.lastActive) {
                    localStorage.setItem('lastActive', data.streakData.lastActive);
                }
            }
            if (data.lastResetDate) {
                localStorage.setItem('lastResetDate', data.lastResetDate);
            }

            if (data.userProfile) {
                const user = (() => {
                    try {
                        return JSON.parse(localStorage.getItem('user') || '{}');
                    } catch (e) {
                        return {};
                    }
                })();
                user.name = data.userProfile.name || data.userProfile.username || user.name;
                user.username = data.userProfile.username || data.userProfile.name || user.username;
                user.avatar = data.userProfile.avatar || user.avatar;
                localStorage.setItem('user', JSON.stringify(user));
            }

            if (data.adminOverrides != null) {
                localStorage.setItem('adminOverrides', JSON.stringify(data.adminOverrides));
            } else {
                localStorage.removeItem('adminOverrides');
            }

            window.dispatchEvent(new CustomEvent('cloudDataLoaded'));
            window.dispatchEvent(new CustomEvent('uiRefresh'));

            const animeCount = Array.isArray(data.animeData) ? data.animeData.length : 0;
            return { animeCount, userProfile: data.userProfile, data };
        })();

        try {
            return await this._inflightLoad;
        } finally {
            this._inflightLoad = null;
        }
    },

    flushFailedSyncs,
};