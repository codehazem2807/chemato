(function () {
    const appId = String(window.CHEMATO_ONESIGNAL_APP_ID || '').trim();
    const configured = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(appId);
    const authStorageKey = 'sb-soqvhvqtpgeoxwmkvbih-auth-token';
    const localStorageKey = 'chemato-local-notifications-enabled';
    const preferencesStorageKey = 'chemato-notif-prefs';
    let userId = null;
    let sdk = null;
    let sdkError = null;
    let resolveReady;
    let rejectReady;
    const ready = new Promise((resolve, reject) => {
        resolveReady = resolve;
        rejectReady = reject;
    });
    ready.catch(() => {});

    const readUserId = () => {
        try {
            const session = JSON.parse(localStorage.getItem(authStorageKey) || 'null');
            return session?.user?.id || session?.currentSession?.user?.id || null;
        } catch (error) {
            console.warn('Push identity could not be read:', error);
            return null;
        }
    };

    const isLocalEnabled = () => {
        try {
            return localStorage.getItem(localStorageKey) === 'true';
        } catch (error) {
            console.warn('Local notification preference could not be read:', error);
            return false;
        }
    };

    const setLocalEnabled = (enabled) => {
        try {
            localStorage.setItem(localStorageKey, String(enabled));
        } catch (error) {
            console.warn('Local notification preference could not be saved:', error);
        }
    };

    const isLocalSupported = () => Boolean(
        window.isSecureContext &&
        'Notification' in window
    );

    const isCategoryEnabled = (category) => {
        if (!category) return true;
        try {
            const preferences = JSON.parse(localStorage.getItem(preferencesStorageKey) || 'null');
            if (preferences && typeof preferences[category] === 'boolean') return preferences[category];
            return category !== 'news';
        } catch (error) {
            console.warn('Notification categories could not be read:', error);
            return category !== 'news';
        }
    };

    const syncIdentity = async (instance) => {
        const nextUserId = readUserId();
        if (nextUserId) {
            if (nextUserId !== userId) await instance.login(nextUserId);
            userId = nextUserId;
            return;
        }
        if (!userId && !instance.User.externalId) return;
        if (!userId) {
            try {
                await instance.logout();
            } catch (error) {
                console.warn('OneSignal guest identity reset failed:', error);
            }
            return;
        }
        userId = null;
        await instance.logout();
    };

    if (configured) {
        window.OneSignalDeferred = window.OneSignalDeferred || [];
        window.OneSignalDeferred.push(async (OneSignal) => {
            try {
                await OneSignal.init({
                    appId,
                    autoResubscribe: true,
                    serviceWorkerPath: 'sw.js',
                    serviceWorkerParam: { scope: '/' },
                    welcomeNotification: { disable: true },
                });
                sdk = OneSignal;
                OneSignal.Notifications.addEventListener('permissionChange', (permission) => {
                    window.dispatchEvent(new CustomEvent('chemato-push-permission-change', {
                        detail: { permission },
                    }));
                });
                await syncIdentity(OneSignal);
                resolveReady(OneSignal);
            } catch (error) {
                sdkError = error;
                rejectReady(error);
            }
        });

        const script = document.createElement('script');
        script.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
        script.defer = true;
        script.onerror = () => {
            sdkError = new Error('OneSignal SDK failed to load');
            rejectReady(sdkError);
        };
        document.head.appendChild(script);

        window.addEventListener('storage', (event) => {
            if (event.key !== authStorageKey && event.key !== null) return;
            if (sdk) {
                syncIdentity(sdk).catch((error) => {
                    console.warn('Push identity sync failed:', error);
                });
            }
        });
    } else {
        sdkError = new Error('OneSignal App ID is not configured');
        rejectReady(sdkError);
    }

    const readStatus = () => {
        const localEnabled = isLocalEnabled();
        const localSupported = isLocalSupported();
        const optedIn = Boolean(sdk?.User?.PushSubscription?.optedIn);
        const subscribed = optedIn || (localEnabled && localSupported && Notification.permission === 'granted');
        return {
            supported: localSupported || Boolean(sdk?.Notifications?.isPushSupported()),
            permission: window.Notification?.permission || 'unsupported',
            subscribed,
            provider: optedIn ? 'onesignal' : subscribed ? 'local' : null,
            onesignalConfigured: configured,
            onesignalReady: Boolean(sdk),
            error: sdkError?.message || null,
        };
    };

    const enableLocal = async () => {
        if (!isLocalSupported()) return false;
        const permission = Notification.permission === 'default'
            ? await Notification.requestPermission()
            : Notification.permission;
        if (permission !== 'granted') return false;
        setLocalEnabled(true);
        return true;
    };

    const showLocal = async ({ title, body, url, tag, category }) => {
        if (!isLocalSupported() || !isLocalEnabled() || Notification.permission !== 'granted') return false;
        if (!isCategoryEnabled(category)) return false;
        const targetUrl = url ? new URL(url, window.location.origin) : new URL('/', window.location.origin);
        if (targetUrl.origin !== window.location.origin) {
            console.warn('Ignored notification with an external destination.');
            return false;
        }
        const options = {
            body: String(body || '').slice(0, 180),
            icon: '/logo.png',
            badge: '/logo.png',
            dir: 'rtl',
            lang: 'ar',
            tag: String(tag || `chemato-${Date.now()}`).slice(0, 100),
            data: { url: `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}` },
        };

        try {
            const registration = await navigator.serviceWorker.getRegistration('/');
            if (registration) {
                await registration.showNotification(String(title || 'إشعار جديد في كيماتو'), options);
            } else {
                const notification = new Notification(String(title || 'إشعار جديد في كيماتو'), options);
                notification.onclick = () => {
                    window.focus();
                    window.location.assign(options.data.url);
                    notification.close();
                };
            }
            return true;
        } catch (error) {
            console.warn('Local notification could not be displayed:', error);
            return false;
        }
    };

    window.addEventListener('chemato:notification', (event) => {
        showLocal(event.detail || {}).catch((error) => {
            console.warn('Local notification failed:', error);
        });
    });

    window.ChematoPush = {
        configured,
        async login(externalId) {
            userId = externalId;
            const instance = await ready;
            await instance.login(externalId);
        },
        async logout() {
            userId = null;
            const instance = await ready;
            await instance.logout();
        },
        async status() {
            if (sdk) return readStatus();
            try {
                await ready;
            } catch (error) {
                sdkError = error;
            }
            return readStatus();
        },
        async enable() {
            let instance;
            try {
                instance = await ready;
                if (instance.Notifications.isPushSupported()) {
                    await instance.Notifications.requestPermission();
                    if (instance.Notifications.permission) {
                        await instance.User.PushSubscription.optIn();
                        if (instance.User.PushSubscription.optedIn) {
                            if (isLocalSupported() && Notification.permission === 'granted') setLocalEnabled(true);
                            return { provider: 'onesignal' };
                        }
                    }
                }
            } catch (error) {
                sdkError = error;
                console.warn('OneSignal could not enable push; trying local notifications:', error);
            }
            if (await enableLocal()) return { provider: 'local' };
            return { provider: null };
        },
        async disable() {
            setLocalEnabled(false);
            if (!sdk) return;
            const instance = await ready;
            if (instance.User.PushSubscription.optedIn) {
                await instance.User.PushSubscription.optOut();
            }
        },
    };
})();
