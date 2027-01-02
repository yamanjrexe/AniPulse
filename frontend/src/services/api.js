import { firebase, API_BASE_URL } from "../firebaseClient.js";

function buildUrl(endpoint) {
    if (typeof endpoint !== "string") return endpoint;
    if (endpoint.startsWith("http://") || endpoint.startsWith("https://")) return endpoint;
    if (endpoint.startsWith("/api/")) return API_BASE_URL + endpoint;
    if (endpoint.startsWith("/")) return API_BASE_URL + "/api" + endpoint;
    return API_BASE_URL + "/api/" + endpoint;
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getAuthReadyUser(timeoutMs = 8000) {
    const auth = firebase?.auth?.();
    if (!auth) return null;

    if (typeof auth.authStateReady === "function") {
        try {
            await Promise.race([auth.authStateReady(), sleep(timeoutMs)]);
        } catch (_) { }
    }

    if (auth.currentUser) return auth.currentUser;

    return new Promise((resolve) => {
        let settled = false;
        const finish = (u) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            try { unsub(); } catch (_) { }
            resolve(u || auth.currentUser || null);
        };
        const timer = setTimeout(() => finish(null), timeoutMs);
        let unsub = () => { };
        try {
            unsub = auth.onAuthStateChanged((u) => finish(u));
        } catch (_) {
            clearTimeout(timer);
            finish(null);
        }
    });
}

let _tokenPromise = null;

async function resolveFreshToken() {
    const storedToken = localStorage.getItem("authToken");
    let user = firebase?.auth?.()?.currentUser || null;

    if (!user && (storedToken || window.__authReady === undefined)) {
        const waitMs = storedToken ? 8000 : 2000;
        user = await getAuthReadyUser(waitMs);
    }

    if (user) {
        try {
            const token = await user.getIdToken();
            if (token) {
                localStorage.setItem("authToken", token);
                return token;
            }
        } catch (e) {
            console.warn("[api] Failed to get Firebase token:", e.message);
        }
    }

    return storedToken;
}

async function getFreshToken() {
    if (_tokenPromise) return _tokenPromise;
    _tokenPromise = resolveFreshToken().finally(() => {
        _tokenPromise = null;
    });
    return _tokenPromise;
}

async function fetchWithTimeout(url, options, timeoutMs) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } catch (e) {
        if (e.name === "AbortError") {
            throw new Error("Request timed out. The server is taking too long.");
        }
        throw new Error("Failed to fetch. Check your internet.");
    } finally {
        clearTimeout(timeoutId);
    }
}

async function request(endpoint, options = {}) {
    const url = buildUrl(endpoint);
    const timeoutMs = options.timeout || 10000;

    const token = await getFreshToken();

    const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
    };

    const fetchOptions = {
        ...options,
        headers,
        credentials: "include",
    };

    let res = await fetchWithTimeout(url, fetchOptions, timeoutMs);

    if (res.status === 401) {
        const fbUser = await getAuthReadyUser(8000);

        if (fbUser) {
            for (let attempt = 0; attempt < 3; attempt++) {
                try {
                    const newToken = await fbUser.getIdToken(true);
                    localStorage.setItem("authToken", newToken);

                    const retryHeaders = {
                        ...headers,
                        Authorization: `Bearer ${newToken}`,
                    };

                    const retry = await fetchWithTimeout(
                        url,
                        { ...fetchOptions, headers: retryHeaders },
                        timeoutMs
                    );

                    if (retry.status === 429) {
                        return { queued: true, message: "Rate limited" };
                    }

                    if (retry.ok) return retry.json();

                    if (retry.status !== 401) {
                        const errData = await retry.json().catch(() => ({}));
                        throw new Error(errData.error || `Request failed (${retry.status})`);
                    }
                } catch (err) {
                    if (attempt === 2) {
                        console.warn("[api] Token refresh failed after 3 attempts:", err.message);
                    } else {
                        await sleep(400 * (attempt + 1));
                    }
                }
            }
        }

        throw new Error("Session expired");
    }

    if (res.status === 429) {
        return { queued: true, message: "Rate limited" };
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
}

export const api = {
    get: (ep, options = {}) => request(ep, { ...options, method: "GET" }),
    post: (ep, body, options = {}) => request(ep, { ...options, method: "POST", body: JSON.stringify(body) }),
    put: (ep, body, options = {}) => request(ep, { ...options, method: "PUT", body: JSON.stringify(body) }),
    del: (ep, options = {}) => request(ep, { ...options, method: "DELETE" }),
};

export { API_BASE_URL };