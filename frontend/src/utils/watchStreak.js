export function getMonthKey(date = new Date()) {
    if (!(date instanceof Date)) date = new Date(date);
    if (isNaN(date.getTime())) return null;
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
}

export function shiftMonth(date, delta) {
    return new Date(date.getFullYear(), date.getMonth() + delta, 1);
}

export function getEntryMonthKey(entry) {
    if (!entry) return null;
    if (typeof entry.monthKey === "string") return entry.monthKey;
    if (entry.timestamp) return getMonthKey(new Date(entry.timestamp));
    return null;
}

export function deriveActiveMonths(animeData, activityLog) {
    const months = new Set();

    if (Array.isArray(animeData)) {
        for (const a of animeData) {
            if (a?.userStatus !== "Completed") continue;
            const d = a.actualFinishDate || a.finishDate;
            if (!d) continue;
            const key = getMonthKey(new Date(d));
            if (key) months.add(key);
        }
    }

    if (Array.isArray(activityLog)) {
        for (const entry of activityLog) {
            const key = getEntryMonthKey(entry);
            if (key) months.add(key);
        }
    }

    return months;
}

export function calculateStreak(activeMonths, now = new Date()) {
    if (!activeMonths || activeMonths.size === 0) return 0;

    const currentKey = getMonthKey(now);
    const prevKey = getMonthKey(shiftMonth(now, -1));

    let cursor;
    if (activeMonths.has(currentKey)) {
        cursor = now;
    } else if (activeMonths.has(prevKey)) {
        cursor = shiftMonth(now, -1);
    } else {
        return 0;
    }

    let streak = 0;
    while (activeMonths.has(getMonthKey(cursor))) {
        streak += 1;
        cursor = shiftMonth(cursor, -1);
    }
    return streak;
}

export function calculateActiveMonths(activeMonths) {
    return activeMonths ? activeMonths.size : 0;
}