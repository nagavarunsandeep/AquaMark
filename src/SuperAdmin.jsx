import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    ShieldCheck, Lock, LogOut, RefreshCw, Search, Download,
    Users, Building2, Package, Wallet, TrendingUp, CheckCircle2,
    PauseCircle, PlayCircle, Trash2, Megaphone, Sun, Moon,
    Eye, EyeOff, AlertTriangle, Send, Copy, Layers, Calendar,
    PhoneCall, MapPin, ExternalLink, ShieldAlert, BarChart3,
    Video, Printer, Award, Clock, ChevronRight, Filter,
    Activity, Smartphone, Monitor, Tablet, Globe, Wifi, KeyRound,
    ArrowUpDown, X, Check
} from 'lucide-react';
import { supabase } from './supabaseClient';

// ============================================================================
// AQUA MARK — EXECUTIVE SUPER ADMIN COMMAND CENTER (18+ PRO FEATURES)
// - Zero database schema changes (uses existing app_users, batches, bookings, app_kv_store)
// - Zero Backblaze B2 media calls (zero Class B / Class C impact)
// - Server-verified login via Cloudflare Worker (/api/admin-auth + ADMIN_SECRET)
// ============================================================================

export default function SuperAdmin() {
    const ADMIN_SESSION_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes auto-lock
    const [isUnlocked, setIsUnlocked] = useState(() => {
        try {
            const exp = Number(localStorage.getItem('aqm_super_admin_exp') || 0);
            if (exp > Date.now()) return true;
            localStorage.removeItem('aqm_super_admin_exp');
            localStorage.removeItem('aqm_super_admin_token');
            sessionStorage.removeItem('aqm_super_admin_ok');
        } catch { /* ignore */ }
        return false;
    });
    const [adminLockRemainingSec, setAdminLockRemainingSec] = useState(600);
    const [adminPassInput, setAdminPassInput] = useState('');
    const [showPass, setShowPass] = useState(false);
    const [authError, setAuthError] = useState('');
    const [authLoading, setAuthLoading] = useState(false);

    // 3-Mode Theme Switcher: 'light' | 'dark' | 'system'
    const [themeMode, setThemeMode] = useState(() => {
        try {
            const saved = localStorage.getItem('aquamark_theme_mode');
            if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
        } catch { /* ignore */ }
        return 'system';
    });
    const [systemDark, setSystemDark] = useState(() =>
        typeof window !== 'undefined' && window.matchMedia
            ? window.matchMedia('(prefers-color-scheme: dark)').matches
            : true
    );
    const [showThemeMenu, setShowThemeMenu] = useState(false);
    const themeMenuRef = useRef(null);
    const darkMode = themeMode === 'dark' || (themeMode === 'system' && systemDark);

    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return;
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const onChange = (e) => setSystemDark(e.matches);
        setSystemDark(mq.matches);
        mq.addEventListener?.('change', onChange);
        return () => mq.removeEventListener?.('change', onChange);
    }, []);

    useEffect(() => {
        try { localStorage.setItem('aquamark_theme_mode', themeMode); } catch { /* ignore */ }
    }, [themeMode]);

    useEffect(() => {
        if (!showThemeMenu) return;
        const onDocClick = (e) => {
            if (themeMenuRef.current && !themeMenuRef.current.contains(e.target)) setShowThemeMenu(false);
        };
        document.addEventListener('mousedown', onDocClick);
        document.addEventListener('touchstart', onDocClick);
        return () => {
            document.removeEventListener('mousedown', onDocClick);
            document.removeEventListener('touchstart', onDocClick);
        };
    }, [showThemeMenu]);

    const [activeTab, setActiveTab] = useState('bookings'); // bookings | dispatch | hatcheries | brokers | users | analytics | security | broadcast
    const [loading, setLoading] = useState(false);
    const [lastSyncedAt, setLastSyncedAt] = useState('');
    const [autoRefresh, setAutoRefresh] = useState(false);
    const [toast, setToast] = useState(null); // { msg, type: 'success' | 'error' }
    const toastTimerRef = useRef(null);

    // Data
    const [usersList, setUsersList] = useState([]);
    const [batchesList, setBatchesList] = useState([]);
    const [bookingsList, setBookingsList] = useState([]);
    const [kvStore, setKvStore] = useState({});
    // Global Omni-Search & Filters
    const [globalQuery, setGlobalQuery] = useState('');
    const [dateRange, setDateRange] = useState('ALL'); // ALL | TODAY | 7D | 30D
    const [bookingSearch, setBookingSearch] = useState('');
    const [bookingFilter, setBookingFilter] = useState('ALL'); // ALL | ADVANCE | SETTLED | CANCELLED
    const [userSearch, setUserSearch] = useState('');
    const [userRoleFilter, setUserRoleFilter] = useState('ALL'); // ALL | buyer | seller | mediator
    const [batchSearch, setBatchSearch] = useState('');
    const [batchStatusFilter, setBatchStatusFilter] = useState('ALL'); // ALL | LIVE | PAUSED | SOLD
    const [bookingSort, setBookingSort] = useState('newest');
    const [userSort, setUserSort] = useState('latest_login');
    const [batchSort, setBatchSort] = useState('newest');
    const [brokerSort, setBrokerSort] = useState('orders_desc');
    const [supportSort, setSupportSort] = useState('newest');

    // Rich Detail Inspector Modals
    const [selectedBooking, setSelectedBooking] = useState(null);
    const [selectedBatch, setSelectedBatch] = useState(null);
    const [selectedUser, setSelectedUser] = useState(null);
    const [pauseReasonBatch, setPauseReasonBatch] = useState(null);
    const [pauseReasonText, setPauseReasonText] = useState('');
    const [pauseReasonSaving, setPauseReasonSaving] = useState(false);
    const [userBannerTitle, setUserBannerTitle] = useState('');
    const [userBannerMsg, setUserBannerMsg] = useState('');
    const [userBannerPriority, setUserBannerPriority] = useState('warning');
    const [sendingUserBanner, setSendingUserBanner] = useState(false);
    const [showDirectBannerBox, setShowDirectBannerBox] = useState(false);
    const [bookingBannerTarget, setBookingBannerTarget] = useState('buyer');
    const [adminCancelModal, setAdminCancelModal] = useState(null); // { booking, mode: 'refund' | 'no_refund' }
    const [adminCancelReason, setAdminCancelReason] = useState('');
    const [adminCancelLoading, setAdminCancelLoading] = useState(false);
    const [adminCancelError, setAdminCancelError] = useState('');
    const [statementFilter, setStatementFilter] = useState('ALL'); // ALL | CREDIT | REFUND
    const [statementSearch, setStatementSearch] = useState('');
    const [selectedHatcheryStatement, setSelectedHatcheryStatement] = useState(null); // { phone, name, zone }
    const [showBatchTxList, setShowBatchTxList] = useState(false);

    // Broadcast form
    const [broadcastMode, setBroadcastMode] = useState('role'); // 'role' | 'single'
    const [broadcastRole, setBroadcastRole] = useState('ALL');
    const [broadcastTargetPhone, setBroadcastTargetPhone] = useState('');
    const [broadcastPriority, setBroadcastPriority] = useState('info'); // 'info' | 'warning' | 'urgent'
    const [broadcastPinBanner, setBroadcastPinBanner] = useState(true);
    const [broadcastPinUserAlert, setBroadcastPinUserAlert] = useState(true);
    const [broadcastTitle, setBroadcastTitle] = useState('');
    const [broadcastMsg, setBroadcastMsg] = useState('');
    const [sendingBroadcast, setSendingBroadcast] = useState(false);

    // Live Visitors (Supabase Realtime Presence — 0 DB writes, instant live updates)
    const [liveVisitors, setLiveVisitors] = useState([]);
    const [liveConnStatus, setLiveConnStatus] = useState('connecting'); // connecting | live | error
    const [liveFilter, setLiveFilter] = useState('ALL'); // ALL | LOGGED_IN | GUEST | MOBILE | DESKTOP | APP
    const [liveTick, setLiveTick] = useState(Date.now());
    const [selectedLiveVisitor, setSelectedLiveVisitor] = useState(null);
    const [kickingSessionKey, setKickingSessionKey] = useState('');
    const liveChannelRef = useRef(null);

    // Admin User Password Inspector / Reset states
    const [revealLegacyPass, setRevealLegacyPass] = useState(false);
    const [resetPassInput, setResetPassInput] = useState('');
    const [showResetPassInput, setShowResetPassInput] = useState(false);
    const [resettingPass, setResettingPass] = useState(false);
    const [lastIssuedPass, setLastIssuedPass] = useState('');

    useEffect(() => {
        if (!isUnlocked) {
            setLiveVisitors([]);
            setLiveConnStatus('connecting');
            return;
        }
        const adminKey = `admin_observer_${Date.now().toString(36)}`;
        const channel = supabase.channel('aquamark-live-visitors', {
            config: { presence: { key: adminKey } },
        });
        liveChannelRef.current = channel;

        const syncVisitorsFromState = () => {
            try {
                const state = channel.presenceState() || {};
                const list = [];
                Object.entries(state).forEach(([key, metas]) => {
                    if (String(key).startsWith('admin_observer_')) return;
                    if (!Array.isArray(metas) || metas.length === 0) return;
                    // Use latest presence entry for this session key (supports compact 9-key + legacy payloads)
                    const latest = metas[metas.length - 1];
                    if (latest) {
                        const devParts = typeof latest.d === 'string' ? latest.d.split('|') : [];
                        const extParts = typeof latest.x === 'string' ? latest.x.split('|') : [];
                        const role = latest.r || latest.role || 'guest';
                        const phone = latest.p ?? latest.phone ?? '';
                        const normalized = {
                            sessionKey: key,
                            name: latest.n || latest.name || 'Guest Visitor',
                            role,
                            isLoggedIn: typeof latest.isLoggedIn === 'boolean' ? latest.isLoggedIn : (role !== 'guest' || Boolean(phone)),
                            phone,
                            email: latest.e ?? latest.email ?? '',
                            currentView: latest.v || latest.currentView || 'AquaMark',
                            deviceType: devParts[0] || latest.deviceType || 'Unknown',
                            os: devParts[1] || latest.os || 'OS',
                            browser: devParts[2] || latest.browser || 'Browser',
                            isApp: devParts.length >= 4 ? devParts[3] === '1' : Boolean(latest.isApp),
                            screen: devParts[4] ?? latest.screen ?? '',
                            netType: extParts[0] || 'Online',
                            downlink: extParts[1] || '',
                            rtt: extParts[2] || '',
                            saveData: extParts[3] === '1',
                            deviceModel: extParts[4] || devParts[0] || 'Device',
                            ram: extParts[5] || '',
                            cores: extParts[6] || '',
                            timezone: extParts[7] || '',
                            onlineSince: latest.s || latest.onlineSince || Date.now(),
                            lastSeenAt: latest.t || latest.lastSeenAt || Date.now(),
                        };
                        list.push(normalized);
                    }
                });
                list.sort((a, b) => (Number(b.lastSeenAt || b.onlineSince || 0) - Number(a.lastSeenAt || a.onlineSince || 0)));
                setLiveVisitors(list);
            } catch { }
        };

        channel
            .on('presence', { event: 'sync' }, syncVisitorsFromState)
            .on('presence', { event: 'join' }, syncVisitorsFromState)
            .on('presence', { event: 'leave' }, syncVisitorsFromState)
            .subscribe((status) => {
                if (status === 'SUBSCRIBED') {
                    setLiveConnStatus('live');
                    syncVisitorsFromState();
                } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                    setLiveConnStatus('error');
                } else {
                    setLiveConnStatus('connecting');
                }
            });

        return () => {
            try { supabase.removeChannel(channel); } catch { }
            liveChannelRef.current = null;
        };
    }, [isUnlocked]);

    // Enterprise Web Crypto PBKDF2-SHA256 Hasher (matches App.jsx 100%)
    const hashPasswordPbkdf2Admin = async (plainText) => {
        const clean = String(plainText || '').trim();
        if (!window.crypto?.subtle) return clean;
        const saltBytes = window.crypto.getRandomValues(new Uint8Array(12));
        const saltHex = Array.from(saltBytes).map((b) => b.toString(16).padStart(2, '0')).join('');
        const enc = new TextEncoder();
        const keyMat = await window.crypto.subtle.importKey('raw', enc.encode(clean), 'PBKDF2', false, ['deriveBits']);
        const bits = await window.crypto.subtle.deriveBits({ name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' }, keyMat, 256);
        const hashHex = Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, '0')).join('');
        return `pbkdf2_v1$${saltHex}$${hashHex}`;
    };

    // Remote Force Logout via Supabase Realtime Broadcast (0 DB writes)
    const handleForceLogoutVisitor = async (visitor, e) => {
        if (e) e.stopPropagation();
        if (!visitor) return;
        const cleanPh = String(visitor.phone || '').replace(/\D/g, '').slice(-10);
        if (!window.confirm(`Force logout "${visitor.name || 'User'}" (${cleanPh ? '+91 ' + cleanPh : 'Live session'}) immediately?`)) return;
        const ch = liveChannelRef.current;
        if (!ch) {
            flash('Live channel not connected yet.');
            return;
        }
        setKickingSessionKey(visitor.sessionKey || cleanPh);
        try {
            await ch.send({
                type: 'broadcast',
                event: 'admin_action',
                payload: {
                    action: 'force_logout',
                    targetSession: visitor.sessionKey || '',
                    targetPhone: cleanPh,
                    targetRole: visitor.role || '',
                    reason: 'You were logged out by AquaMark Admin.',
                },
            });
            flash(`Force logout sent to ${visitor.name || 'user'}!`);
        } catch {
            flash('Failed to send force logout signal.');
        } finally {
            setTimeout(() => setKickingSessionKey(''), 1200);
        }
    };

    // Admin Reset User Password (saves PBKDF2-SHA256 hash to app_users)
    const handleAdminResetUserPassword = async (userObj) => {
        const pwd = String(resetPassInput || '').trim();
        if (pwd.length < 6) {
            flash('New password must be at least 6 characters.');
            return;
        }
        const dbKey = userObj.rawKey || userObj.phone;
        setResettingPass(true);
        try {
            const hashed = await hashPasswordPbkdf2Admin(pwd);
            const { error } = await supabase.from('app_users').update({ password: hashed }).eq('phone', dbKey);
            if (error) throw error;
            setUsersList((prev) => prev.map((u) => ((u.rawKey || u.phone) === dbKey ? { ...u, password: hashed } : u)));
            setSelectedUser((prev) => (prev ? { ...prev, password: hashed } : prev));
            setLastIssuedPass(pwd);
            setResetPassInput('');
            flash(`Password reset for ${userObj.name || 'user'} (saved securely with PBKDF2-SHA256)!`);
        } catch (err) {
            flash('Password reset failed: ' + (err?.message || 'Unknown error'));
        } finally {
            setResettingPass(false);
        }
    };

    useEffect(() => {
        if (!isUnlocked || activeTab !== 'live') return;
        const t = setInterval(() => setLiveTick(Date.now()), 1000);
        return () => clearInterval(t);
    }, [isUnlocked, activeTab]);

    const formatOnlineDuration = (sinceMs) => {
        const sec = Math.max(0, Math.floor((liveTick - Number(sinceMs || liveTick)) / 1000));
        if (sec < 60) return `${sec}s`;
        const mins = Math.floor(sec / 60);
        const remSec = sec % 60;
        if (mins < 60) return `${mins}m ${remSec}s`;
        const hrs = Math.floor(mins / 60);
        return `${hrs}h ${mins % 60}m`;
    };

    useEffect(() => {
        document.title = 'AquaMark | Super Admin';
    }, []);

    const notify = (msg, explicitType) => {
        if (!msg) return;
        const text = String(msg);
        const isErr = explicitType === 'error' || (!explicitType && /(could not|please |allow popups|fail|error|invalid|wrong|incorrect|auto-locked|unable|missing|not set|denied|cancel)/i.test(text));
        const finalType = explicitType || (isErr ? 'error' : 'success');
        setToast({ msg: text, type: finalType });
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToast(null), finalType === 'error' ? 5200 : 3800);
    };

    useEffect(() => {
        if (authError) notify(authError, 'error');
    }, [authError]);

    // 10-minute auto-lock timer (resets on active interaction, locks immediately if expired on return)
    useEffect(() => {
        if (!isUnlocked) return;
        let lastTouch = Date.now();
        const bumpExpiry = () => {
            const now = Date.now();
            if (now - lastTouch < 10000) return;
            lastTouch = now;
            try {
                localStorage.setItem('aqm_super_admin_exp', String(now + ADMIN_SESSION_TIMEOUT_MS));
            } catch { /* ignore */ }
        };
        const checkExpiry = () => {
            let exp = 0;
            try { exp = Number(localStorage.getItem('aqm_super_admin_exp') || 0); } catch { /* ignore */ }
            const rem = Math.max(0, Math.ceil((exp - Date.now()) / 1000));
            setAdminLockRemainingSec(rem);
            if (rem <= 0) {
                try {
                    localStorage.removeItem('aqm_super_admin_exp');
                    sessionStorage.removeItem('aqm_super_admin_ok');
                } catch { /* ignore */ }
                setIsUnlocked(false);
                setAdminPassInput('');
                notify('Session auto-locked after 10 minutes of inactivity. Please re-enter password.', 'error');
            }
        };
        checkExpiry();
        const interval = setInterval(checkExpiry, 1000);
        const onVis = () => { if (document.visibilityState === 'visible') checkExpiry(); };
        const events = ['mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
        events.forEach(ev => window.addEventListener(ev, bumpExpiry, { passive: true }));
        document.addEventListener('visibilitychange', onVis);
        return () => {
            clearInterval(interval);
            events.forEach(ev => window.removeEventListener(ev, bumpExpiry));
            document.removeEventListener('visibilitychange', onVis);
        };
    }, [isUnlocked]);

    const copyText = (val, label = 'Copied') => {
        if (!val) return;
        navigator.clipboard?.writeText(String(val)).catch(() => { });
        notify(`${label}: ${val}`);
    };

    const openWhatsApp = (phone, text) => {
        const clean = String(phone || '').replace(/\D/g, '').slice(-10);
        if (clean.length !== 10) return notify('Invalid 10-digit phone number');
        window.open(`https://wa.me/91${clean}?text=${encodeURIComponent(text || 'Hello from AquaMark Support.')}`, '_blank', 'noopener,noreferrer');
    };

    const handleAdminLogin = async (e) => {
        e.preventDefault();
        setAuthError('');
        const pwd = adminPassInput.trim();
        if (!pwd) {
            setAuthError('Please enter your Super Admin password.');
            return;
        }

        setAuthLoading(true);
        try {
            const res = await fetch('/api/admin-auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password: pwd }),
            });

            if (res.ok) {
                const data = await res.json();
                if (data?.ok) {
                    localStorage.setItem('aqm_super_admin_exp', String(Date.now() + ADMIN_SESSION_TIMEOUT_MS));
                    if (data.adminToken) localStorage.setItem('aqm_super_admin_token', data.adminToken);
                    setAdminLockRemainingSec(600);
                    setIsUnlocked(true);
                    setAdminPassInput('');
                    setAuthLoading(false);
                    return;
                }
            }

            if (res.status === 429) {
                setAuthError('Too many failed attempts. Locked for 15 minutes.');
                setAuthLoading(false);
                return;
            }
            if (res.status === 401) {
                setAuthError('Incorrect Super Admin password.');
                setAuthLoading(false);
                return;
            }
            if (res.status === 503) {
                setAuthError('ADMIN_SECRET is not set in Cloudflare Pages Environment Variables.');
                setAuthLoading(false);
                return;
            }

            const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
            const localSecret = import.meta.env.VITE_ADMIN_SECRET;
            if (isLocal && localSecret && pwd === localSecret) {
                localStorage.setItem('aqm_super_admin_exp', String(Date.now() + ADMIN_SESSION_TIMEOUT_MS));
                setAdminLockRemainingSec(600);
                setIsUnlocked(true);
                setAdminPassInput('');
                setAuthLoading(false);
                return;
            }

            setAuthError('Verification failed. Check your password or Cloudflare ADMIN_SECRET.');
        } catch {
            const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
            const localSecret = import.meta.env.VITE_ADMIN_SECRET;
            if (isLocal && localSecret && pwd === localSecret) {
                localStorage.setItem('aqm_super_admin_exp', String(Date.now() + ADMIN_SESSION_TIMEOUT_MS));
                setAdminLockRemainingSec(600);
                setIsUnlocked(true);
                setAdminPassInput('');
            } else {
                setAuthError('Unable to reach /api/admin-auth. Make sure _worker.js is deployed.');
            }
        } finally {
            setAuthLoading(false);
        }
    };

    const handleLockAdmin = () => {
        try {
            localStorage.removeItem('aqm_super_admin_exp');
            localStorage.removeItem('aqm_super_admin_token');
            sessionStorage.removeItem('aqm_super_admin_ok');
        } catch { /* ignore */ }
        setIsUnlocked(false);
        setAdminPassInput('');
        notify('Super Admin portal locked.', 'success');
    };

    const fetchAllData = async (silent = false) => {
        setLoading(true);
        try {
            const [uRes, bRes, bkRes, kvRes] = await Promise.all([
                supabase.from('app_users').select('*'),
                supabase.from('batches').select('*').order('created_at', { ascending: false }),
                supabase.from('bookings').select('*').order('created_at', { ascending: false }),
                supabase.from('app_kv_store').select('*'),
            ]);

            if (uRes.data) {
                setUsersList(uRes.data.map((r) => ({ ...r, ...(r.data || {}), rawKey: r.phone })));
            }
            if (bRes.data) {
                setBatchesList(bRes.data.map((r) => ({ ...(r.data || {}), id: r.id, createdAtDb: r.created_at })));
            }
            if (bkRes.data) {
                setBookingsList(bkRes.data.map((r) => ({ ...(r.data || {}), bookingId: r.booking_id || r.data?.bookingId, createdAtDb: r.created_at })));
            }
            if (kvRes.data) {
                const map = {};
                kvRes.data.forEach((item) => { map[item.key] = item.value; });

                // One-time auto-freeze for legacy accounts missing from user_signups:
                // Lock their current last_login (or created_at) permanently as Account Created so future logins only update Last Login
                if (Array.isArray(uRes.data) && uRes.data.length > 0) {
                    const prevSignups = (map.user_signups && typeof map.user_signups === 'object') ? { ...map.user_signups } : {};
                    let backfillCount = 0;
                    uRes.data.forEach((r) => {
                        const rk = r.phone;
                        if (!rk || prevSignups[rk]) return;
                        const fallbackTs = r.created_at || r.last_login || r.data?.created_at || r.data?.last_login;
                        if (fallbackTs) {
                            prevSignups[rk] = fallbackTs;
                            backfillCount += 1;
                        }
                    });
                    if (backfillCount > 0) {
                        map.user_signups = prevSignups;
                        supabase.from('app_kv_store').upsert({
                            key: 'user_signups',
                            value: prevSignups,
                            updated_at: new Date().toISOString(),
                        }).then(() => { }).catch(() => { });
                    }
                }
                setKvStore(map);
            }
            setLastSyncedAt(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
            if (!silent) notify('Live Supabase data synced!');
        } catch (err) {
            notify(`Sync error: ${err?.message || 'Check connection'}`);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (isUnlocked) fetchAllData(true);
    }, [isUnlocked]);

    useEffect(() => {
        if (!isUnlocked || !autoRefresh) return;
        const id = setInterval(() => fetchAllData(true), 30000);
        return () => clearInterval(id);
    }, [isUnlocked, autoRefresh]);

    // Date-range filtered bookings for KPIs & views
    const dateFilteredBookings = useMemo(() => {
        if (dateRange === 'ALL') return bookingsList;
        const now = Date.now();
        const todayStr = new Date().toISOString().slice(0, 10);
        const msWindow = dateRange === '7D' ? 7 * 86400000 : dateRange === '30D' ? 30 * 86400000 : 86400000;
        return bookingsList.filter((b) => {
            if (dateRange === 'TODAY') {
                if (b.packingDate === todayStr) return true;
                if (b.createdAtDb && b.createdAtDb.slice(0, 10) === todayStr) return true;
            }
            const ts = b.createdAtDb ? new Date(b.createdAtDb).getTime() : 0;
            return ts > 0 ? (now - ts) <= msWindow : true;
        });
    }, [bookingsList, dateRange]);

    const hatcheryProfilesMap = useMemo(() => ({
        ...(kvStore.hatchery_profiles && typeof kvStore.hatchery_profiles === 'object' ? kvStore.hatchery_profiles : {}),
        ...(kvStore.hatcheries && typeof kvStore.hatcheries === 'object' ? kvStore.hatcheries : {}),
    }), [kvStore]);
    const brokerProfilesMap = useMemo(() => ({
        ...(kvStore.broker_profiles && typeof kvStore.broker_profiles === 'object' ? kvStore.broker_profiles : {}),
        ...(kvStore.brokers && typeof kvStore.brokers === 'object' ? kvStore.brokers : {}),
    }), [kvStore]);
    const liveVideoReqs = Array.isArray(kvStore.live_videos) ? kvStore.live_videos : [];

    const getSellerHatcheryProfile = (u) => {
        if (!u || u.role !== 'seller') return null;
        const cleanPh = String(u.phone || '').split('_')[0].replace(/\D/g, '').slice(-10);
        const prof = hatcheryProfilesMap[cleanPh] || hatcheryProfilesMap[u.phone] || hatcheryProfilesMap[u.rawKey] || null;
        const matchedBatch = batchesList.find((b) => String(b.ownerPhone || '').replace(/\D/g, '').slice(-10) === cleanPh) || null;
        const realName = prof?.realName || prof?.hatcheryName || matchedBatch?.realName || prof?.hatcheryCode || matchedBatch?.hatcheryCode || '';
        const zone = prof?.zone || matchedBatch?.zone || '';
        const caaLicense = prof?.caaLicense || matchedBatch?.caaLicense || '';
        const hatcheryCode = prof?.hatcheryCode || matchedBatch?.hatcheryCode || '';
        if (!realName && !zone && !caaLicense && !hatcheryCode) return null;
        return { realName, zone, caaLicense, hatcheryCode };
    };

    const getSellerHatcheryName = (u) => getSellerHatcheryProfile(u)?.realName || '';

    // Global Modal Body Scroll Lock: prevents background page scrolling whenever ANY modal popup is open
    useEffect(() => {
        let locked = false;
        let prevHtmlOverflow = '';
        let prevBodyOverflow = '';
        let prevHtmlOverscroll = '';
        let prevBodyOverscroll = '';
        let prevBodyPaddingRight = '';

        const syncScrollLock = () => {
            const hasOpenModal = Boolean(document.querySelector('[data-aqm-modal="true"]'));
            if (hasOpenModal && !locked) {
                const scrollbarWidth = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
                prevHtmlOverflow = document.documentElement.style.overflow;
                prevBodyOverflow = document.body.style.overflow;
                prevHtmlOverscroll = document.documentElement.style.overscrollBehavior;
                prevBodyOverscroll = document.body.style.overscrollBehavior;
                prevBodyPaddingRight = document.body.style.paddingRight;

                document.documentElement.style.overflow = 'hidden';
                document.body.style.overflow = 'hidden';
                document.documentElement.style.overscrollBehavior = 'none';
                document.body.style.overscrollBehavior = 'none';
                if (scrollbarWidth > 0) {
                    document.body.style.paddingRight = `${scrollbarWidth}px`;
                }
                locked = true;
            } else if (!hasOpenModal && locked) {
                document.documentElement.style.overflow = prevHtmlOverflow;
                document.body.style.overflow = prevBodyOverflow;
                document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
                document.body.style.overscrollBehavior = prevBodyOverscroll;
                document.body.style.paddingRight = prevBodyPaddingRight;
                locked = false;
            }
        };

        syncScrollLock();
        const observer = new MutationObserver(syncScrollLock);
        observer.observe(document.body, { childList: true, subtree: true });

        return () => {
            observer.disconnect();
            if (locked) {
                document.documentElement.style.overflow = prevHtmlOverflow;
                document.body.style.overflow = prevBodyOverflow;
                document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
                document.body.style.overscrollBehavior = prevBodyOverscroll;
                document.body.style.paddingRight = prevBodyPaddingRight;
            }
        };
    }, []);

    useEffect(() => {
        setShowDirectBannerBox(false);
        setBookingBannerTarget('buyer');
        setShowBatchTxList(false);
    }, [selectedUser, selectedBooking, selectedBatch]);

    // KPI Metrics
    const stats = useMemo(() => {
        const isCancelledFn = (b) =>
            b.packingStatus === 'CANCELLED' ||
            b.settlement?.status === 'CANCELLED_NON_REFUNDABLE' ||
            b.settlement?.status === 'CANCELLED_REFUNDED';

        const activeBookings = dateFilteredBookings.filter((b) => !isCancelledFn(b));
        const settledBookings = dateFilteredBookings.filter((b) => b.settlement?.status === 'BALANCE_CLEARED');
        const cancelledBookings = dateFilteredBookings.filter(isCancelledFn);

        const totalGmv = activeBookings.reduce((s, b) => s + (Number(b.totalSeedCost) || 0), 0);
        const sellerRetainedFees = cancelledBookings.reduce(
            (s, b) => s + (Number(b.sellerFeeSettlement?.amountInr) || 0),
            0
        );
        const platform2Pct = activeBookings.reduce(
            (s, b) => s + (Number(b.settlement?.platform2Pct) || Math.round((Number(b.totalSeedCost) || 0) * 0.02)),
            0
        ) + sellerRetainedFees;
        const totalAdvanceCollected = activeBookings.reduce((s, b) => s + (Number(b.tokenAdvance) || 0), 0);
        const totalPendingBalance = activeBookings.reduce((s, b) => s + (Number(b.balanceAtPacking) || 0), 0);
        const totalPlBooked = activeBookings.reduce((s, b) => s + (Number(b.quantity) || 0), 0);

        const buyers = usersList.filter((u) => u.role === 'buyer').length;
        const sellers = usersList.filter((u) => u.role === 'seller').length;
        const brokers = usersList.filter((u) => u.role === 'mediator').length;
        const liveBatches = batchesList.filter((b) => !b.paused && (b.availableStock || 0) > 0).length;
        const totalStockPl = batchesList.filter((b) => !b.paused).reduce((s, b) => s + (Number(b.availableStock) || 0), 0);

        return {
            totalGmv,
            platform2Pct,
            totalAdvanceCollected,
            totalPendingBalance,
            totalPlBooked,
            totalBookings: dateFilteredBookings.length,
            activeCount: activeBookings.length,
            settledCount: settledBookings.length,
            cancelledCount: cancelledBookings.length,
            buyers,
            sellers,
            brokers,
            liveBatches,
            totalBatches: batchesList.length,
            totalStockPl,
        };
    }, [dateFilteredBookings, usersList, batchesList]);

    // Duplicate UTR & Security Fraud Watchdog
    const securityAlerts = useMemo(() => {
        const alerts = [];
        const utrMap = {};
        bookingsList.forEach((bk) => {
            const refs = [bk.paymentId, bk.balancePaymentRef, bk.finalPaymentId].filter(Boolean);
            refs.forEach((r) => {
                const key = String(r).trim().toUpperCase();
                if (!key) return;
                if (!utrMap[key]) utrMap[key] = [];
                utrMap[key].push(bk.bookingId);
            });
            if ((Number(bk.tokenAdvance) || 0) > 80000 && bk.paymentMode === 'DIRECT_UPI') {
                alerts.push({
                    severity: 'high',
                    title: `UPI > ₹80,000 Detected (${bk.bookingId})`,
                    detail: `${bk.farmerName} recorded ₹${(bk.tokenAdvance || 0).toLocaleString('en-IN')} via DIRECT_UPI.`,
                    booking: bk,
                });
            }
            if (!bk.paymentId || String(bk.paymentId).length < 8) {
                alerts.push({
                    severity: 'medium',
                    title: `Missing / Short Payment Ref (${bk.bookingId})`,
                    detail: `Booking by ${bk.farmerName} has unusual payment ref: "${bk.paymentId || 'EMPTY'}"`,
                    booking: bk,
                });
            }
        });

        Object.entries(utrMap).forEach(([ref, ids]) => {
            if (ids.length > 1) {
                alerts.push({
                    severity: 'high',
                    title: `Duplicate Payment Ref / UTR Found`,
                    detail: `Reference "${ref}" appears on ${ids.length} bookings: ${ids.join(', ')}`,
                    booking: bookingsList.find((b) => b.bookingId === ids[0]),
                });
            }
        });

        const unhashedUsers = usersList.filter((u) => u.password && !String(u.password).startsWith('pbkdf2_v1$'));
        if (unhashedUsers.length > 0) {
            alerts.push({
                severity: 'info',
                title: `${unhashedUsers.length} Legacy Password Account(s)`,
                detail: 'These accounts will automatically upgrade to PBKDF2-SHA256 hash on their next login.',
            });
        }

        return alerts;
    }, [bookingsList, usersList]);

    // Zone-wise Analytics & Top Hatcheries Leaderboard
    const analyticsData = useMemo(() => {
        const zoneMap = {};
        const hatcheryMap = {};
        const activeBks = dateFilteredBookings.filter(
            (b) => b.packingStatus !== 'CANCELLED' && b.settlement?.status !== 'CANCELLED_NON_REFUNDABLE'
        );

        activeBks.forEach((bk) => {
            const zone = bk.batch?.zone || 'Other Zone';
            const gmv = Number(bk.totalSeedCost) || 0;
            const qty = Number(bk.quantity) || 0;
            if (!zoneMap[zone]) zoneMap[zone] = { zone, gmv: 0, orders: 0, pl: 0 };
            zoneMap[zone].gmv += gmv;
            zoneMap[zone].orders += 1;
            zoneMap[zone].pl += qty;

            const hKey = bk.hatcheryOwnerPhone || bk.batch?.realName || 'Unknown';
            if (!hatcheryMap[hKey]) {
                hatcheryMap[hKey] = {
                    phone: bk.hatcheryOwnerPhone,
                    name: bk.batch?.realName || hatcheryProfilesMap[bk.hatcheryOwnerPhone]?.realName || 'Hatchery',
                    zone,
                    gmv: 0,
                    orders: 0,
                    settled: 0,
                    pl: 0,
                };
            }
            hatcheryMap[hKey].gmv += gmv;
            hatcheryMap[hKey].orders += 1;
            hatcheryMap[hKey].pl += qty;
            if (bk.settlement?.status === 'BALANCE_CLEARED') hatcheryMap[hKey].settled += 1;
        });

        const zones = Object.values(zoneMap).sort((a, b) => b.gmv - a.gmv);
        const maxZoneGmv = Math.max(1, ...zones.map((z) => z.gmv));
        const topHatcheries = Object.values(hatcheryMap).sort((a, b) => b.gmv - a.gmv);
        return { zones, maxZoneGmv, topHatcheries };
    }, [dateFilteredBookings, hatcheryProfilesMap]);

    // Detailed Bank-Style Ledger Statement for AquaMark Share (Incoming Credits + Outgoing Refunds)
    const statementData = useMemo(() => {
        const entries = [];
        let totalGrossShare = 0;
        let totalCollectedInr = 0;
        let totalRefundedInr = 0;
        let creditCount = 0;
        let refundCount = 0;

        dateFilteredBookings.forEach((bk) => {
            const status = bk.settlement?.status || '';
            const isRefunded = status === 'CANCELLED_REFUNDED' || Boolean(bk.refundDetails);
            const isCancelled = bk.packingStatus === 'CANCELLED' || status === 'CANCELLED_NON_REFUNDABLE' || isRefunded;
            const share2Pct = Number(bk.settlement?.platform2Pct) || Math.round((Number(bk.totalSeedCost) || 0) * 0.02);
            const paidInr = Number(bk.tokenAdvance) || 0;
            const totalInr = Number(bk.totalSeedCost) || 0;
            const hatcheryName = bk.batch?.realName || hatcheryProfilesMap[bk.hatcheryOwnerPhone]?.realName || 'Hatchery';
            const tsMs = bk.createdAtDb ? new Date(bk.createdAtDb).getTime() : 0;
            const displayTime = bk.date ? `${bk.date}${bk.time ? ` • ${bk.time}` : ''}` : (bk.createdAtDb ? new Date(bk.createdAtDb).toLocaleString('en-IN') : '-');

            if (!isCancelled) {
                totalGrossShare += share2Pct;
            }
            if (paidInr > 0) {
                totalCollectedInr += paidInr;
            }
            creditCount += 1;
            entries.push({
                id: `CR-${bk.bookingId}`,
                type: 'CREDIT',
                bookingId: bk.bookingId,
                dateTime: displayTime,
                sortMs: tsMs,
                farmerName: bk.farmerName || 'Farmer',
                farmerPhone: bk.farmerPhone || '',
                hatcheryName,
                hatcheryPhone: bk.hatcheryOwnerPhone || '',
                quantity: Number(bk.quantity) || 0,
                totalInr,
                paidInr,
                share2Pct: isCancelled ? 0 : share2Pct,
                refId: bk.paymentId || '-',
                balanceRef: bk.balancePaymentRef || '',
                paymentMode: bk.paymentMode || 'Razorpay',
                status: isRefunded ? 'REFUNDED' : (isCancelled ? 'CANCELLED (NO REFUND)' : (status || 'ADVANCE_PAID')),
                reason: bk.cancelReason || '',
                booking: bk,
            });

            if (bk.sellerFeeSettlement?.amountInr > 0) {
                const feeAmt = Number(bk.sellerFeeSettlement.amountInr) || 0;
                totalGrossShare += feeAmt;
                totalCollectedInr += feeAmt;
                creditCount += 1;
                entries.push({
                    id: `SFEE-${bk.bookingId}`,
                    type: 'CREDIT',
                    bookingId: bk.bookingId,
                    dateTime: bk.sellerFeeSettlement.paidAt || displayTime,
                    sortMs: tsMs + 1,
                    farmerName: `${hatcheryName} (Seller 2% Cancel Fee)`,
                    farmerPhone: bk.hatcheryOwnerPhone || '',
                    hatcheryName: 'AquaMark Platform Share',
                    hatcheryPhone: '',
                    quantity: Number(bk.quantity) || 0,
                    totalInr,
                    paidInr: feeAmt,
                    share2Pct: feeAmt,
                    refId: bk.sellerFeeSettlement.paymentId || '-',
                    balanceRef: '',
                    paymentMode: 'Razorpay (Seller 2% Fee)',
                    status: 'AQUAMARK 2% RETAINED',
                    reason: bk.cancelReason || 'Hatchery cancelled — 2% fee settled',
                    booking: bk,
                });
            }

            if (isRefunded) {
                const refAmt = Number(bk.refundDetails?.totalRefundedInr) || paidInr;
                const refIds = Array.isArray(bk.refundDetails?.refunds)
                    ? bk.refundDetails.refunds.map((r) => r.refundId).filter(Boolean).join(', ')
                    : '';
                const refWhen = bk.refundDetails?.refundedAt || bk.cancelledByAdminAt || displayTime;
                totalRefundedInr += refAmt;
                refundCount += 1;
                entries.push({
                    id: `RF-${bk.bookingId}`,
                    type: 'REFUND',
                    bookingId: bk.bookingId,
                    dateTime: refWhen,
                    sortMs: tsMs + 1,
                    farmerName: bk.farmerName || 'Farmer',
                    farmerPhone: bk.farmerPhone || '',
                    hatcheryName,
                    hatcheryPhone: bk.hatcheryOwnerPhone || '',
                    quantity: Number(bk.quantity) || 0,
                    totalInr,
                    paidInr: refAmt,
                    share2Pct: 0,
                    refId: refIds || bk.paymentId || '-',
                    balanceRef: '',
                    paymentMode: bk.refundDetails?.mode === 'RAZORPAY_INSTANT' ? 'Razorpay Refund' : 'Refund',
                    status: 'REFUNDED TO BUYER',
                    reason: bk.refundDetails?.reason || bk.cancelReason || 'Admin Cancelled & Refunded',
                    booking: bk,
                });
            }
        });

        entries.sort((a, b) => (b.sortMs || 0) - (a.sortMs || 0));

        const q = statementSearch.trim().toLowerCase();
        const filtered = entries.filter((e) => {
            if (statementFilter !== 'ALL' && e.type !== statementFilter) return false;
            if (q) {
                const hay = `${e.bookingId} ${e.farmerName} ${e.farmerPhone} ${e.hatcheryName} ${e.refId} ${e.status} ${e.reason}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        return {
            entries: filtered,
            allCount: entries.length,
            creditCount,
            refundCount,
            totalGrossShare,
            totalCollectedInr,
            totalRefundedInr,
            netCollectedInr: Math.max(0, totalCollectedInr - totalRefundedInr),
        };
    }, [dateFilteredBookings, hatcheryProfilesMap, statementFilter, statementSearch]);

    // Broker Payout Ledger
    const brokerLedger = useMemo(() => {
        const map = {};
        usersList
            .filter((u) => u.role === 'mediator')
            .forEach((u) => {
                const cleanPhone = String(u.phone || '').replace(/^mediator_/, '');
                const prof = brokerProfilesMap[cleanPhone] || {};
                map[cleanPhone] = {
                    name: u.name || prof.name || 'Mediator',
                    phone: cleanPhone,
                    bank: prof.bankDetails || {},
                    orders: 0,
                    heldComm: 0,
                    clearedComm: 0,
                    extraMargin: 0,
                };
            });

        bookingsList.forEach((bk) => {
            if (!bk.isBrokerLinked) return;
            if (bk.packingStatus === 'CANCELLED' || bk.settlement?.status === 'CANCELLED_NON_REFUNDABLE') return;
            const bPhone = String(bk.brokerPhone || bk.bookedByPhone || '').replace(/\D/g, '').slice(-10);
            if (!bPhone) return;
            if (!map[bPhone]) {
                map[bPhone] = {
                    name: brokerProfilesMap[bPhone]?.name || `Mediator (${bPhone})`,
                    phone: bPhone,
                    bank: brokerProfilesMap[bPhone]?.bankDetails || {},
                    orders: 0,
                    heldComm: 0,
                    clearedComm: 0,
                    extraMargin: 0,
                };
            }
            const comm = Number(bk.settlement?.brokerBase2Pct || bk.settlement?.hold2PctAmount) || 0;
            map[bPhone].orders += 1;
            map[bPhone].extraMargin += Number(bk.brokerExtraMarginTotal) || 0;
            if (bk.settlement?.status === 'BALANCE_CLEARED') {
                map[bPhone].clearedComm += comm;
            } else {
                map[bPhone].heldComm += comm;
            }
        });

        return Object.values(map).sort((a, b) => (b.clearedComm + b.heldComm) - (a.clearedComm + a.heldComm));
    }, [usersList, bookingsList, brokerProfilesMap]);

    // Today & Tomorrow Dispatch Queue
    const dispatchQueue = useMemo(() => {
        const today = new Date().toISOString().slice(0, 10);
        const tmr = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
        const active = bookingsList.filter(
            (b) => b.packingStatus !== 'CANCELLED' && b.settlement?.status !== 'CANCELLED_NON_REFUNDABLE'
        );
        return {
            todayStr: today,
            tmrStr: tmr,
            todayList: active.filter((b) => b.packingDate === today),
            tmrList: active.filter((b) => b.packingDate === tmr),
            upcomingList: active.filter((b) => b.packingDate && b.packingDate > tmr).sort((a, b) => String(a.packingDate).localeCompare(String(b.packingDate))),
        };
    }, [bookingsList]);

    // Global Omni-Search Results
    const omniResults = useMemo(() => {
        const q = globalQuery.trim().toLowerCase();
        if (q.length < 2) return null;
        const matchedBookings = bookingsList.filter((b) =>
            `${b.bookingId} ${b.farmerName} ${b.farmerPhone} ${b.batch?.realName} ${b.paymentId} ${b.balancePaymentRef || ''}`.toLowerCase().includes(q)
        ).slice(0, 5);
        const matchedBatches = batchesList.filter((b) =>
            `${b.id} ${b.realName} ${b.hatcheryCode} ${b.zone} ${b.species} ${b.ownerPhone}`.toLowerCase().includes(q)
        ).slice(0, 5);
        const matchedUsers = usersList.filter((u) => {
            const hProf = getSellerHatcheryProfile(u);
            return `${u.name} ${u.phone} ${u.role} ${hProf?.realName || ''} ${hProf?.hatcheryCode || ''} ${hProf?.zone || ''}`.toLowerCase().includes(q);
        }).slice(0, 5);
        return { matchedBookings, matchedBatches, matchedUsers, total: matchedBookings.length + matchedBatches.length + matchedUsers.length };
    }, [globalQuery, bookingsList, batchesList, usersList, hatcheryProfilesMap]);

    // Admin Mutating Actions
    const handleAdminMarkSettled = async (bk) => {
        if (!window.confirm(`Mark ${bk.bookingId} as 100% BALANCE_CLEARED & Gate-Pass Completed?`)) return;
        const nowStr = new Date().toLocaleString('en-IN');
        const updated = {
            ...bk,
            fullPaid: true,
            gatePassCleared: true,
            packingStatus: 'FINAL_CLEARED',
            tokenAdvance: bk.totalSeedCost,
            balanceAtPacking: 0,
            clearedAt: nowStr,
            settlement: { ...bk.settlement, status: 'BALANCE_CLEARED' },
        };
        const { error } = await supabase.from('bookings').upsert({
            booking_id: updated.bookingId,
            farmer_phone: updated.farmerPhone,
            farmer_name: updated.farmerName,
            hatchery_owner_phone: updated.hatcheryOwnerPhone,
            quantity: updated.quantity,
            total_seed_cost: updated.totalSeedCost,
            packing_status: updated.packingStatus,
            settlement: updated.settlement,
            data: updated,
        });
        if (error) return notify(`Update failed: ${error.message}`);
        setBookingsList((prev) => prev.map((x) => (x.bookingId === updated.bookingId ? updated : x)));
        setSelectedBooking(updated);
        notify(`Booking ${updated.bookingId} marked 100% Cleared!`);
    };

    const openAdminCancelModal = (bk, mode = 'refund') => {
        setAdminCancelModal({ booking: bk, mode });
        setAdminCancelReason('');
        setAdminCancelError('');
    };

    const executeAdminCancelBooking = async () => {
        if (!adminCancelModal?.booking || adminCancelLoading) return;
        const bk = adminCancelModal.booking;
        const isRefundMode = adminCancelModal.mode === 'refund';
        const reason = adminCancelReason.trim() || (isRefundMode ? 'Cancelled & Refunded by Admin' : 'Cancelled by Admin (Non-Refundable)');

        setAdminCancelError('');
        setAdminCancelLoading(true);
        try {
            let refundDetails = null;

            if (isRefundMode) {
                const candidatePids = [bk.paymentId, bk.balancePaymentRef]
                    .map((x) => String(x || '').trim())
                    .filter((pid) => /^pay_[A-Za-z0-9]+$/.test(pid));

                if (candidatePids.length === 0) {
                    setAdminCancelError('No Razorpay Payment ID (pay_...) found on this booking for instant online refund. Use "Cancel Without Refund" if this was an offline/manual payment.');
                    setAdminCancelLoading(false);
                    return;
                }

                const adminToken = localStorage.getItem('aqm_super_admin_token') || '';
                const rRes = await fetch('/api/razorpay-refund', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Admin-Token': adminToken,
                    },
                    body: JSON.stringify({
                        paymentIds: candidatePids,
                        bookingId: bk.bookingId,
                        reason,
                        speed: 'optimum',
                    }),
                });
                const rData = await rRes.json().catch(() => ({}));
                if (!rRes.ok || !rData?.ok) {
                    setAdminCancelError(rData?.error || `Razorpay refund failed (HTTP ${rRes.status}). Booking was NOT cancelled.`);
                    setAdminCancelLoading(false);
                    return;
                }

                refundDetails = {
                    mode: 'RAZORPAY_INSTANT',
                    refunds: rData.refunds || [],
                    totalRefundedInr: Number(rData.totalRefundedInr) || Number(bk.tokenAdvance) || 0,
                    refundedAt: new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
                    reason,
                };
            }

            const nowStr = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
            const updated = {
                ...bk,
                packingStatus: 'CANCELLED',
                cancelReason: reason,
                cancelledByAdminAt: nowStr,
                ...(refundDetails ? { refundDetails } : {}),
                settlement: {
                    ...bk.settlement,
                    status: isRefundMode ? 'CANCELLED_REFUNDED' : 'CANCELLED_NON_REFUNDABLE',
                },
            };

            const { error } = await supabase.from('bookings').upsert({
                booking_id: updated.bookingId,
                farmer_phone: updated.farmerPhone,
                farmer_name: updated.farmerName,
                hatchery_owner_phone: updated.hatcheryOwnerPhone,
                quantity: updated.quantity,
                total_seed_cost: updated.totalSeedCost,
                packing_status: updated.packingStatus,
                settlement: updated.settlement,
                data: updated,
            });
            if (error) {
                setAdminCancelError(`Database update failed: ${error.message}`);
                setAdminCancelLoading(false);
                return;
            }

            // Restore stock to batch
            const targetBatch = batchesList.find((b) => b.id === bk.batch?.id);
            if (targetBatch) {
                const restored = { ...targetBatch, availableStock: (targetBatch.availableStock || 0) + (bk.quantity || 0) };
                await supabase.from('batches').upsert({ id: restored.id, owner_phone: restored.ownerPhone, data: restored });
                setBatchesList((prev) => prev.map((b) => (b.id === restored.id ? restored : b)));
            }

            // Notify Buyer & Seller in app_kv_store['notifications']
            try {
                const { data: freshNotif } = await supabase.from('app_kv_store').select('value').eq('key', 'notifications').maybeSingle();
                const existingNotifs = Array.isArray(freshNotif?.value) ? freshNotif.value : [];
                const refundIdsStr = refundDetails?.refunds?.map((r) => r.refundId).filter(Boolean).join(', ');
                const buyerNotif = {
                    id: `NTF-${Date.now()}-B`,
                    targetPhone: String(bk.farmerPhone || '').replace(/\D/g, '').slice(-10),
                    targetRole: 'buyer',
                    title: isRefundMode ? `Booking Cancelled & Refund Initiated (${bk.bookingId})` : `Booking Cancelled by Admin (${bk.bookingId})`,
                    message: isRefundMode
                        ? `Your booking ${bk.bookingId} was cancelled by AquaMark Admin. Refund of ₹${(refundDetails?.totalRefundedInr || bk.tokenAdvance || 0).toLocaleString('en-IN')} has been initiated to your original payment source${refundIdsStr ? ` (Refund ID: ${refundIdsStr})` : ''}. Reason: ${reason}`
                        : `Your booking ${bk.bookingId} was cancelled by AquaMark Admin (Non-Refundable). Reason: ${reason}`,
                    createdAt: nowStr,
                    read: false,
                };
                const sellerNotif = {
                    id: `NTF-${Date.now() + 1}-S`,
                    targetPhone: String(bk.hatcheryOwnerPhone || '').replace(/\D/g, '').slice(-10),
                    targetRole: 'seller',
                    title: `Booking Cancelled by Admin (${bk.bookingId})`,
                    message: `Booking ${bk.bookingId} (${(bk.quantity || 0).toLocaleString('en-IN')} PL) was cancelled by Admin${isRefundMode ? ' with buyer refund' : ' (no refund)'}. Stock has been restored to your batch.`,
                    createdAt: nowStr,
                    read: false,
                };
                await supabase.from('app_kv_store').upsert({
                    key: 'notifications',
                    value: [buyerNotif, sellerNotif, ...existingNotifs].slice(0, 300),
                    updated_at: new Date().toISOString(),
                });
            } catch { /* non-blocking notification */ }

            setBookingsList((prev) => prev.map((x) => (x.bookingId === updated.bookingId ? updated : x)));
            setSelectedBooking(updated);
            setAdminCancelModal(null);
            setAdminCancelReason('');
            notify(
                isRefundMode
                    ? `Booking ${updated.bookingId} cancelled & ₹${(refundDetails?.totalRefundedInr || bk.tokenAdvance || 0).toLocaleString('en-IN')} refund initiated via Razorpay!`
                    : `Booking ${updated.bookingId} cancelled (without refund) & stock restored.`,
                'success'
            );
        } catch (err) {
            setAdminCancelError(err?.message || 'Unexpected error during cancellation.');
        } finally {
            setAdminCancelLoading(false);
        }
    };

    const handleTogglePauseBatch = async (batch) => {
        // Pausing from Super Admin requires a mandatory reason shown to the Seller
        if (!batch.paused) {
            setPauseReasonBatch(batch);
            setPauseReasonText('');
            return;
        }
        // Resuming clears Admin pause lock
        const updated = {
            ...batch,
            paused: false,
            pausedByAdmin: false,
            adminPauseReason: '',
            adminPausedAt: '',
        };
        const { error } = await supabase.from('batches').upsert({
            id: updated.id,
            owner_phone: updated.ownerPhone,
            data: updated,
        });
        if (error) return notify(`Failed to resume batch: ${error.message}`);
        setBatchesList((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
        if (selectedBatch?.id === updated.id) setSelectedBatch(updated);
        notify(`Batch ${updated.id} resumed LIVE!`);
    };

    const handleConfirmAdminPauseBatch = async (e) => {
        e.preventDefault();
        if (!pauseReasonBatch) return;
        const reason = pauseReasonText.trim();
        if (!reason) return notify('Please enter a reason for pausing this batch.', 'error');
        setPauseReasonSaving(true);
        try {
            const updated = {
                ...pauseReasonBatch,
                paused: true,
                pausedByAdmin: true,
                adminPauseReason: reason,
                adminPausedAt: new Date().toISOString(),
            };
            const { error } = await supabase.from('batches').upsert({
                id: updated.id,
                owner_phone: updated.ownerPhone,
                data: updated,
            });
            if (error) return notify(`Failed to pause batch: ${error.message}`, 'error');
            setBatchesList((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
            if (selectedBatch?.id === updated.id) setSelectedBatch(updated);

            // Push notification to Seller
            try {
                const ownerPh = String(updated.ownerPhone || '').replace(/\D/g, '').slice(-10);
                if (ownerPh.length === 10) {
                    const { data: freshNotif } = await supabase.from('app_kv_store').select('value').eq('key', 'notifications').maybeSingle();
                    const prevN = Array.isArray(freshNotif?.value) ? freshNotif.value : (Array.isArray(kvStore.notifications) ? kvStore.notifications : []);
                    const nowStr = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
                    const nextN = [
                        {
                            id: `NTF-ADMP-${Date.now()}`,
                            targetPhone: ownerPh,
                            targetRole: 'seller',
                            title: `Batch ${updated.id} Paused by Admin`,
                            message: `Reason: ${reason}. Only AquaMark Admin can resume this batch.`,
                            time: nowStr,
                            read: false,
                        },
                        ...prevN,
                    ].slice(0, 300);
                    await supabase.from('app_kv_store').upsert({ key: 'notifications', value: nextN, updated_at: new Date().toISOString() });
                    setKvStore((prev) => ({ ...prev, notifications: nextN }));
                }
            } catch { /* ignore */ }

            setPauseReasonBatch(null);
            setPauseReasonText('');
            notify(`Batch ${updated.id} paused by Admin with reason.`);
        } finally {
            setPauseReasonSaving(false);
        }
    };

    const renderDirectBannerCollapsible = (targets) => {
        const validTargets = (targets || []).filter((t) => {
            const ph = String(t?.phone || '').split('_')[0].replace(/\D/g, '').slice(-10);
            return ph.length === 10;
        });
        if (validTargets.length === 0) return null;

        const selectedTarget =
            validTargets.length === 1
                ? validTargets[0]
                : (validTargets.find((t) => t.key === bookingBannerTarget) || validTargets[0]);

        const selectedPh = String(selectedTarget.phone || '').split('_')[0].replace(/\D/g, '').slice(-10);
        const allAlerts = Array.isArray(kvStore.admin_user_alerts) ? kvStore.admin_user_alerts : [];

        const activeForTarget = allAlerts.filter((a) => {
            if (!a || a.active === false) return false;
            const aPh = String(a.targetPhone || '').split('_')[0].replace(/\D/g, '').slice(-10);
            return aPh === selectedPh && (!a.targetRole || a.targetRole === 'ALL' || a.targetRole === selectedTarget.role);
        });

        const totalActiveCount = validTargets.reduce((sum, t) => {
            const tPh = String(t.phone || '').split('_')[0].replace(/\D/g, '').slice(-10);
            return sum + allAlerts.filter((a) => {
                if (!a || a.active === false) return false;
                const aPh = String(a.targetPhone || '').split('_')[0].replace(/\D/g, '').slice(-10);
                return aPh === tPh && (!a.targetRole || a.targetRole === 'ALL' || a.targetRole === t.role);
            }).length;
        }, 0);

        return (
            <div className={`rounded-xl border overflow-hidden text-xs ${subBg}`}>
                <button
                    type="button"
                    onClick={() => setShowDirectBannerBox((v) => !v)}
                    className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-teal-500/5 transition cursor-pointer"
                >
                    <span className="font-extrabold flex items-center gap-1.5 min-w-0">
                        <Megaphone className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                        <span className="truncate">Pin Top Banner to User Portal</span>
                        {totalActiveCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-500 shrink-0">
                                {totalActiveCount} Active
                            </span>
                        )}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold opacity-70 shrink-0">
                        {showDirectBannerBox ? 'Hide' : 'Open'}
                        <ChevronRight className={`w-3.5 h-3.5 transition-transform duration-200 ${showDirectBannerBox ? 'rotate-90' : ''}`} />
                    </span>
                </button>

                {showDirectBannerBox && (
                    <form
                        onSubmit={(e) => handleSendDirectUserBanner(e, { phone: selectedPh, role: selectedTarget.role, name: selectedTarget.name })}
                        className="p-3 pt-2.5 border-t border-slate-500/20 space-y-2.5"
                    >
                        {validTargets.length > 1 && (
                            <div className="space-y-1">
                                <span className="text-[10px] font-extrabold uppercase opacity-65 block">Select Recipient</span>
                                <div className="flex flex-wrap gap-1.5">
                                    {validTargets.map((t) => (
                                        <button
                                            key={t.key}
                                            type="button"
                                            onClick={() => setBookingBannerTarget(t.key)}
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${selectedTarget.key === t.key
                                                    ? 'bg-teal-600 text-white border-teal-600'
                                                    : 'border-slate-500/30 opacity-80 hover:opacity-100'
                                                }`}
                                        >
                                            {t.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] opacity-75 truncate">
                                Target: <b className="opacity-100">{selectedTarget.name || selectedTarget.label}</b> (+91 {selectedPh})
                            </span>
                            <select
                                value={userBannerPriority}
                                onChange={(e) => setUserBannerPriority(e.target.value)}
                                className={`border rounded-lg px-2 py-1 text-[11px] font-bold shrink-0 ${inputCls}`}
                                aria-label="Banner Priority"
                            >
                                <option value="info">Info</option>
                                <option value="warning">Warning</option>
                                <option value="urgent">Urgent</option>
                            </select>
                        </div>

                        <input
                            type="text"
                            value={userBannerTitle}
                            onChange={(e) => setUserBannerTitle(e.target.value)}
                            placeholder="Banner title (e.g. Verification Notice)"
                            className={`w-full border rounded-lg px-2.5 py-1.5 text-xs ${inputCls}`}
                        />
                        <textarea
                            rows={2}
                            value={userBannerMsg}
                            onChange={(e) => setUserBannerMsg(e.target.value)}
                            placeholder="Banner message shown at top of this user's dashboard..."
                            className={`w-full border rounded-lg px-2.5 py-1.5 text-xs resize-none ${inputCls}`}
                        />
                        <button
                            type="submit"
                            disabled={sendingUserBanner}
                            className="w-full bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold py-2 rounded-lg text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                            <Send className="w-3.5 h-3.5" /> {sendingUserBanner ? 'Pinning...' : `Pin Banner to ${selectedTarget.shortLabel || 'User'} Dashboard`}
                        </button>

                        {activeForTarget.length > 0 && (
                            <div className="pt-2 border-t border-slate-500/20 space-y-1.5">
                                <span className="text-[10px] font-extrabold uppercase opacity-70 block">
                                    Active Pinned Banners ({activeForTarget.length})
                                </span>
                                {activeForTarget.map((al) => (
                                    <div key={al.id} className="flex items-start justify-between gap-2 p-2 rounded-lg border border-amber-500/30 bg-amber-500/10 text-[11px]">
                                        <div className="min-w-0">
                                            <p className="font-bold truncate">{al.title}</p>
                                            <p className="opacity-80 break-words">{al.message}</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteUserAlert(al.id)}
                                            className="text-rose-500 hover:text-rose-400 p-1 shrink-0 cursor-pointer"
                                            title="Remove banner"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </form>
                )}
            </div>
        );
    };

    const handleSendDirectUserBanner = async (e, targetUser) => {
        e.preventDefault();
        if (!targetUser) return;
        const title = userBannerTitle.trim();
        const message = userBannerMsg.trim();
        if (!title || !message) return notify('Please enter both banner title and message.', 'error');
        const cleanPh = String(targetUser.phone || '').split('_')[0].replace(/\D/g, '').slice(-10);
        if (cleanPh.length !== 10) return notify('Invalid user mobile number.', 'error');

        setSendingUserBanner(true);
        try {
            const nowStr = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
            const { data: freshAlertsKv } = await supabase
                .from('app_kv_store')
                .select('value')
                .eq('key', 'admin_user_alerts')
                .maybeSingle();
            const existingAlerts = Array.isArray(freshAlertsKv?.value)
                ? freshAlertsKv.value
                : (Array.isArray(kvStore.admin_user_alerts) ? kvStore.admin_user_alerts : []);

            const newAlert = {
                id: `UALERT-${Date.now()}`,
                targetPhone: cleanPh,
                targetRole: targetUser.role || 'ALL',
                title,
                message,
                priority: userBannerPriority,
                createdAt: nowStr,
                active: true,
            };
            const updatedAlerts = [newAlert, ...existingAlerts].slice(0, 100);
            const { error: uErr } = await supabase.from('app_kv_store').upsert({
                key: 'admin_user_alerts',
                value: updatedAlerts,
                updated_at: new Date().toISOString(),
            });
            if (uErr) return notify(`Banner failed: ${uErr.message}`, 'error');

            // Also push matching in-app notification
            try {
                const { data: freshNotif } = await supabase.from('app_kv_store').select('value').eq('key', 'notifications').maybeSingle();
                const prevN = Array.isArray(freshNotif?.value) ? freshNotif.value : (Array.isArray(kvStore.notifications) ? kvStore.notifications : []);
                const nextN = [
                    {
                        id: `NTF-DIR-${Date.now()}`,
                        targetPhone: cleanPh,
                        targetRole: targetUser.role || 'ALL',
                        title,
                        message,
                        time: nowStr,
                        read: false,
                    },
                    ...prevN,
                ].slice(0, 300);
                await supabase.from('app_kv_store').upsert({ key: 'notifications', value: nextN, updated_at: new Date().toISOString() });
                setKvStore((prev) => ({ ...prev, admin_user_alerts: updatedAlerts, notifications: nextN }));
            } catch {
                setKvStore((prev) => ({ ...prev, admin_user_alerts: updatedAlerts }));
            }

            setUserBannerTitle('');
            setUserBannerMsg('');
            notify(`Banner pinned to ${targetUser.name || cleanPh}'s ${targetUser.role} portal!`);
        } finally {
            setSendingUserBanner(false);
        }
    };

    const handleDeleteBatch = async (batch) => {
        if (!window.confirm(`Permanently delete Batch ${batch.id} (${batch.realName || batch.hatcheryCode})?`)) return;
        const { error } = await supabase.from('batches').delete().eq('id', batch.id);
        if (error) return notify(`Delete failed: ${error.message}`);
        setBatchesList((prev) => prev.filter((b) => b.id !== batch.id));
        if (selectedBatch?.id === batch.id) setSelectedBatch(null);
        notify(`Batch ${batch.id} deleted.`);
    };

    const handleDeleteUser = async (user) => {
        if (!window.confirm(`Delete user ${user.name} (${user.rawKey || user.phone}) permanently?`)) return;
        const { error } = await supabase.from('app_users').delete().eq('phone', user.rawKey || user.phone);
        if (error) return notify(`Delete failed: ${error.message}`);
        setUsersList((prev) => prev.filter((u) => (u.rawKey || u.phone) !== (user.rawKey || user.phone)));
        setSelectedUser(null);
        notify(`User ${user.name} removed.`);
    };

    const handleSendBroadcast = async (e) => {
        e.preventDefault();
        if (!broadcastTitle.trim() || !broadcastMsg.trim()) return;
        setSendingBroadcast(true);
        try {
            const cleanPhone10 = (raw) => String(raw || '').split('_')[0].replace(/\D/g, '').slice(-10);
            const now = new Date();
            const nowStr = `${now.toLocaleDateString('en-IN')} • ${now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`;
            let targets = [];

            if (broadcastMode === 'single') {
                const wanted = cleanPhone10(broadcastTargetPhone);
                if (wanted.length !== 10) {
                    notify('Please enter a valid 10-digit mobile number.');
                    setSendingBroadcast(false);
                    return;
                }
                const matched = usersList.filter((u) => cleanPhone10(u.phone) === wanted);
                targets = matched.length > 0
                    ? matched.map((u) => ({ phone: cleanPhone10(u.phone), role: u.role }))
                    : [{ phone: wanted, role: 'ALL' }];
            } else {
                const seen = new Set();
                usersList
                    .filter((u) => broadcastRole === 'ALL' || u.role === broadcastRole)
                    .forEach((u) => {
                        const p = cleanPhone10(u.phone);
                        const k = `${p}_${u.role}`;
                        if (p.length === 10 && !seen.has(k)) {
                            seen.add(k);
                            targets.push({ phone: p, role: u.role });
                        }
                    });
            }

            // Fetch latest notifications from DB first so we never clobber recent user alerts
            const { data: freshKv } = await supabase
                .from('app_kv_store')
                .select('value')
                .eq('key', 'notifications')
                .maybeSingle();
            const existingNotifs = Array.isArray(freshKv?.value)
                ? freshKv.value
                : (Array.isArray(kvStore.notifications) ? kvStore.notifications : []);

            const priorityLabel = broadcastPriority === 'urgent' ? 'URGENT' : broadcastPriority === 'warning' ? 'ADVISORY' : 'OFFICIAL';
            const newEntries = targets.map((t, idx) => ({
                id: `ADMIN-${Date.now()}-${idx}`,
                targetPhone: t.phone,
                targetRole: t.role,
                title: `📢 ${broadcastTitle.trim()}`,
                message: broadcastMsg.trim(),
                details: {
                    source: 'AquaMark Super Admin',
                    priority: priorityLabel,
                    audience: broadcastMode === 'single' ? `Direct (+91 ${t.phone})` : (broadcastRole === 'ALL' ? 'All Portals' : broadcastRole.toUpperCase()),
                },
                read: false,
                createdAt: nowStr,
            }));

            const merged = [...newEntries, ...existingNotifs].slice(0, 600);
            const { error: notifErr } = await supabase.from('app_kv_store').upsert({
                key: 'notifications',
                value: merged,
                updated_at: new Date().toISOString(),
            });
            if (notifErr) {
                notify(`Broadcast failed: ${notifErr.message}`);
                return;
            }

            let updatedBanner = kvStore.admin_broadcast || null;
            let updatedUserAlerts = Array.isArray(kvStore.admin_user_alerts) ? kvStore.admin_user_alerts : [];

            if (broadcastMode === 'role' && broadcastPinBanner) {
                updatedBanner = {
                    id: `BCAST-${Date.now()}`,
                    title: broadcastTitle.trim(),
                    message: broadcastMsg.trim(),
                    targetRole: broadcastRole,
                    priority: broadcastPriority,
                    createdAt: nowStr,
                    active: true,
                };
                const { error: bErr } = await supabase.from('app_kv_store').upsert({
                    key: 'admin_broadcast',
                    value: updatedBanner,
                    updated_at: new Date().toISOString(),
                });
                if (bErr) {
                    notify(`Notifications sent, but top banner failed: ${bErr.message}`);
                }
            }

            if (broadcastMode === 'single' && broadcastPinUserAlert) {
                const wantedPhone = cleanPhone10(broadcastTargetPhone);
                const { data: freshAlertsKv } = await supabase
                    .from('app_kv_store')
                    .select('value')
                    .eq('key', 'admin_user_alerts')
                    .maybeSingle();
                const existingAlerts = Array.isArray(freshAlertsKv?.value)
                    ? freshAlertsKv.value
                    : updatedUserAlerts;
                const newAlert = {
                    id: `UALERT-${Date.now()}`,
                    targetPhone: wantedPhone,
                    targetRole: 'ALL',
                    title: broadcastTitle.trim(),
                    message: broadcastMsg.trim(),
                    priority: broadcastPriority,
                    createdAt: nowStr,
                    active: true,
                };
                updatedUserAlerts = [newAlert, ...existingAlerts].slice(0, 100);
                const { error: uErr } = await supabase.from('app_kv_store').upsert({
                    key: 'admin_user_alerts',
                    value: updatedUserAlerts,
                    updated_at: new Date().toISOString(),
                });
                if (uErr) {
                    notify(`Notification sent, but direct dashboard alert failed: ${uErr.message}`);
                }
            }

            setKvStore((prev) => ({
                ...prev,
                notifications: merged,
                ...(updatedBanner ? { admin_broadcast: updatedBanner } : {}),
                admin_user_alerts: updatedUserAlerts,
            }));
            setBroadcastTitle('');
            setBroadcastMsg('');
            if (broadcastMode === 'single') setBroadcastTargetPhone('');
            notify(
                broadcastMode === 'single'
                    ? `Direct alert sent to +91 ${targets[0]?.phone || ''}${broadcastPinUserAlert ? ' + pinned on their Dashboard!' : '!'}`
                    : `Sent to ${targets.length} user(s)${broadcastPinBanner ? ' + pinned as Top Portal Banner!' : '!'}`
            );
        } finally {
            setSendingBroadcast(false);
        }
    };

    const handleDeleteUserAlert = async (alertId) => {
        setSendingBroadcast(true);
        try {
            const { data: freshKv } = await supabase.from('app_kv_store').select('value').eq('key', 'admin_user_alerts').maybeSingle();
            const existing = Array.isArray(freshKv?.value) ? freshKv.value : (Array.isArray(kvStore.admin_user_alerts) ? kvStore.admin_user_alerts : []);
            const filtered = existing.filter((a) => a.id !== alertId);
            const { error } = await supabase.from('app_kv_store').upsert({
                key: 'admin_user_alerts',
                value: filtered,
                updated_at: new Date().toISOString(),
            });
            if (error) {
                notify(`Delete failed: ${error.message}`);
            } else {
                setKvStore((prev) => ({ ...prev, admin_user_alerts: filtered }));
                notify('Direct user dashboard alert deleted!');
            }
        } finally {
            setSendingBroadcast(false);
        }
    };

    const handleDeleteAnnouncement = async (notifObj) => {
        setSendingBroadcast(true);
        try {
            const { data: freshKv } = await supabase.from('app_kv_store').select('value').eq('key', 'notifications').maybeSingle();
            const existing = Array.isArray(freshKv?.value) ? freshKv.value : (Array.isArray(kvStore.notifications) ? kvStore.notifications : []);
            const targetKey = `${notifObj.title}|${notifObj.createdAt || notifObj.time || ''}`;
            const filtered = existing.filter((n) => {
                if (!String(n.id || '').startsWith('ADMIN-')) return true;
                return `${n.title}|${n.createdAt || n.time || ''}` !== targetKey;
            });
            const { error } = await supabase.from('app_kv_store').upsert({
                key: 'notifications',
                value: filtered,
                updated_at: new Date().toISOString(),
            });
            if (error) {
                notify(`Delete failed: ${error.message}`);
            } else {
                setKvStore((prev) => ({ ...prev, notifications: filtered }));
                notify('Announcement deleted from user notifications!');
            }
        } finally {
            setSendingBroadcast(false);
        }
    };

    const handleClearBanner = async () => {
        setSendingBroadcast(true);
        try {
            const cleared = { ...(kvStore.admin_broadcast || {}), active: false, clearedAt: new Date().toISOString() };
            const { error } = await supabase.from('app_kv_store').upsert({
                key: 'admin_broadcast',
                value: cleared,
                updated_at: new Date().toISOString(),
            });
            if (error) {
                notify(`Failed to clear banner: ${error.message}`);
            } else {
                setKvStore((prev) => ({ ...prev, admin_broadcast: cleared }));
                notify('Top announcement banner removed from all user portals.');
            }
        } finally {
            setSendingBroadcast(false);
        }
    };

    const [supportFilter, setSupportFilter] = useState('ALL');
    const [updatingSupport, setUpdatingSupport] = useState(false);

    const handleToggleTicketStatus = async (ticketId, nextStatus) => {
        setUpdatingSupport(true);
        try {
            const { data: freshKv } = await supabase.from('app_kv_store').select('value').eq('key', 'support_tickets').maybeSingle();
            const existing = Array.isArray(freshKv?.value) ? freshKv.value : (Array.isArray(kvStore.support_tickets) ? kvStore.support_tickets : []);
            const updated = existing.map((t) =>
                t.id === ticketId
                    ? { ...t, status: nextStatus, resolvedAt: nextStatus === 'RESOLVED' ? new Date().toISOString() : null }
                    : t
            );
            const targetTicket = existing.find((t) => t.id === ticketId);
            const { error } = await supabase.from('app_kv_store').upsert({
                key: 'support_tickets',
                value: updated,
                updated_at: new Date().toISOString(),
            });
            if (error) return notify(`Update failed: ${error.message}`);
            setKvStore((prev) => ({ ...prev, support_tickets: updated }));

            // Send in-app notification to the user when ticket is resolved or reopened
            if (targetTicket?.userPhone) {
                try {
                    const { data: freshNotifKv } = await supabase.from('app_kv_store').select('value').eq('key', 'notifications').maybeSingle();
                    const existingNotifs = Array.isArray(freshNotifKv?.value)
                        ? freshNotifKv.value
                        : (Array.isArray(kvStore.notifications) ? kvStore.notifications : []);
                    const now = new Date();
                    const nowStr = `${now.toLocaleDateString('en-IN')} • ${now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`;
                    const notifEntry = {
                        id: `TKT-NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        targetPhone: String(targetTicket.userPhone).replace(/\D/g, '').slice(-10),
                        targetRole: targetTicket.userRole || null,
                        title: nextStatus === 'RESOLVED'
                            ? `✅ Support Ticket Resolved (${ticketId})`
                            : `🔄 Support Ticket Reopened (${ticketId})`,
                        message: nextStatus === 'RESOLVED'
                            ? `Your support issue (${targetTicket.category}${targetTicket.bookingId ? ` • Booking ${targetTicket.bookingId}` : ''}) has been marked resolved by AquaMark Support.`
                            : `Your support ticket (${targetTicket.category}) has been reopened for review by AquaMark Support.`,
                        details: {
                            ticketId,
                            category: targetTicket.category || 'Support',
                            bookingId: targetTicket.bookingId || 'N/A',
                            status: nextStatus,
                            source: 'AquaMark Support Desk',
                        },
                        read: false,
                        createdAt: nowStr,
                    };
                    const mergedNotifs = [notifEntry, ...existingNotifs].slice(0, 600);
                    await supabase.from('app_kv_store').upsert({
                        key: 'notifications',
                        value: mergedNotifs,
                        updated_at: new Date().toISOString(),
                    });
                    setKvStore((prev) => ({ ...prev, notifications: mergedNotifs }));
                } catch { }
            }

            notify(nextStatus === 'RESOLVED' ? `Ticket ${ticketId} marked RESOLVED & user notified!` : `Ticket ${ticketId} reopened & user notified.`);
        } finally {
            setUpdatingSupport(false);
        }
    };

    const handleDeleteSupportTicket = async (ticketId) => {
        if (!window.confirm(`Delete support ticket ${ticketId}?`)) return;
        setUpdatingSupport(true);
        try {
            const { data: freshKv } = await supabase.from('app_kv_store').select('value').eq('key', 'support_tickets').maybeSingle();
            const existing = Array.isArray(freshKv?.value) ? freshKv.value : (Array.isArray(kvStore.support_tickets) ? kvStore.support_tickets : []);
            const filtered = existing.filter((t) => t.id !== ticketId);
            const { error } = await supabase.from('app_kv_store').upsert({
                key: 'support_tickets',
                value: filtered,
                updated_at: new Date().toISOString(),
            });
            if (error) return notify(`Delete failed: ${error.message}`);
            setKvStore((prev) => ({ ...prev, support_tickets: filtered }));
            notify(`Ticket ${ticketId} deleted.`);
        } finally {
            setUpdatingSupport(false);
        }
    };

    const handleTogglePublicPhoneKycMode = async () => {
        setUpdatingSupport(true);
        try {
            const current = Boolean(kvStore.support_config?.publicPhoneKycMode);
            const nextCfg = { ...(kvStore.support_config || {}), publicPhoneKycMode: !current, updatedAt: new Date().toISOString() };
            const { error } = await supabase.from('app_kv_store').upsert({
                key: 'support_config',
                value: nextCfg,
                updated_at: new Date().toISOString(),
            });
            if (error) return notify(`Toggle failed: ${error.message}`);
            setKvStore((prev) => ({ ...prev, support_config: nextCfg }));
            notify(!current ? 'Public Phone (KYC Mode) enabled on Contact Us.' : 'Public Phone hidden — 3-day escalation rule active.');
        } finally {
            setUpdatingSupport(false);
        }
    };

    const exportCsv = (filename, headers, rows) => {
        const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        URL.revokeObjectURL(a.href);
    };

    const handlePrintExecutiveReport = () => {
        const win = window.open('', '_blank', 'width=900,height=700');
        if (!win) return notify('Allow popups to print report.');
        win.document.write(`
      <html><head><title>AquaMark Executive Report</title>
      <style>
        body{font-family:system-ui,sans-serif;padding:28px;color:#0f172a}
        h1{margin:0 0 4px;color:#0f766e}
        .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:18px 0}
        .box{border:1px solid #cbd5e1;border-radius:10px;padding:12px}
        .val{font-size:22px;font-weight:800;margin-top:4px}
        table{width:100%;border-collapse:collapse;margin-top:14px;font-size:12px}
        th,td{border:1px solid #cbd5e1;padding:7px;text-align:left}
        th{background:#f1f5f9}
      </style></head><body>
      <h1>AquaMark — Executive Platform Report</h1>
      <p style="font-size:12px;color:#475569">Generated: ${new Date().toLocaleString('en-IN')} • Filter: ${dateRange}</p>
      <div class="grid">
        <div class="box"><div>AquaMark 2% Share</div><div class="val">₹${stats.platform2Pct.toLocaleString('en-IN')}</div></div>
        <div class="box"><div>Total GMV</div><div class="val">₹${stats.totalGmv.toLocaleString('en-IN')}</div></div>
        <div class="box"><div>Active / Settled</div><div class="val">${stats.activeCount} / ${stats.settledCount}</div></div>
        <div class="box"><div>Total Users</div><div class="val">${usersList.length}</div></div>
      </div>
      <h3>Top Hatcheries by GMV</h3>
      <table><thead><tr><th>Hatchery</th><th>Zone</th><th>Orders</th><th>Settled</th><th>Total PL</th><th>GMV (₹)</th></tr></thead><tbody>
        ${analyticsData.topHatcheries.map((h) => `<tr><td>${h.name}</td><td>${h.zone}</td><td>${h.orders}</td><td>${h.settled}</td><td>${h.pl.toLocaleString('en-IN')}</td><td>₹${h.gmv.toLocaleString('en-IN')}</td></tr>`).join('')}
      </tbody></table>
      <script>window.print();</script>
      </body></html>
    `);
        win.document.close();
    };

    // Filtered & Sorted lists
    const parseBkTime = (bk) => {
        if (bk._createdAt) return new Date(bk._createdAt).getTime() || 0;
        if (bk.created_at) return new Date(bk.created_at).getTime() || 0;
        const m = String(bk.date || '').match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
        if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime() || 0;
        return 0;
    };

    const filteredBookings = useMemo(() => {
        const q = bookingSearch.trim().toLowerCase();
        const list = dateFilteredBookings.filter((bk) => {
            const isSettled = bk.settlement?.status === 'BALANCE_CLEARED';
            const isCancelled = bk.packingStatus === 'CANCELLED' || bk.settlement?.status === 'CANCELLED_NON_REFUNDABLE' || bk.settlement?.status === 'CANCELLED_REFUNDED';
            if (bookingFilter === 'SETTLED' && !isSettled) return false;
            if (bookingFilter === 'CANCELLED' && !isCancelled) return false;
            if (bookingFilter === 'ADVANCE' && (isSettled || isCancelled)) return false;
            if (q) {
                const hay = `${bk.bookingId} ${bk.farmerName} ${bk.farmerPhone} ${bk.batch?.realName} ${bk.paymentId} ${bk.balancePaymentRef || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
        const sorted = [...list];
        sorted.sort((a, b) => {
            if (bookingSort === 'oldest') return parseBkTime(a) - parseBkTime(b);
            if (bookingSort === 'amount_desc') return (Number(b.totalSeedCost) || 0) - (Number(a.totalSeedCost) || 0);
            if (bookingSort === 'amount_asc') return (Number(a.totalSeedCost) || 0) - (Number(b.totalSeedCost) || 0);
            if (bookingSort === 'qty_desc') return (Number(b.quantity) || 0) - (Number(a.quantity) || 0);
            if (bookingSort === 'qty_asc') return (Number(a.quantity) || 0) - (Number(b.quantity) || 0);
            if (bookingSort === 'farmer_az') return String(a.farmerName || '').localeCompare(String(b.farmerName || ''));
            if (bookingSort === 'hatchery_az') return String(a.batch?.realName || '').localeCompare(String(b.batch?.realName || ''));
            return parseBkTime(b) - parseBkTime(a);
        });
        return sorted;
    }, [dateFilteredBookings, bookingSearch, bookingFilter, bookingSort]);

    const getUserCreatedIso = (u) => {
        if (!u) return { iso: null, exact: false };
        const key = u.rawKey || u.phone;
        const kvTs = (kvStore?.user_signups && typeof kvStore.user_signups === 'object') ? kvStore.user_signups[key] : null;
        if (u.created_at) return { iso: u.created_at, exact: true };
        if (kvTs) return { iso: kvTs, exact: true };
        if (u.last_login) return { iso: u.last_login, exact: false };
        return { iso: null, exact: false };
    };

    const filteredUsers = useMemo(() => {
        const q = userSearch.trim().toLowerCase();
        const list = usersList.filter((u) => {
            if (userRoleFilter !== 'ALL' && u.role !== userRoleFilter) return false;
            if (q) {
                const hProf = getSellerHatcheryProfile(u);
                const hay = `${u.name} ${u.phone} ${u.role} ${hProf?.realName || ''} ${hProf?.hatcheryCode || ''} ${hProf?.zone || ''} ${hProf?.caaLicense || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
        const sorted = [...list];
        sorted.sort((a, b) => {
            if (userSort === 'signup_newest') {
                const ta = new Date(getUserCreatedIso(a).iso || 0).getTime() || 0;
                const tb = new Date(getUserCreatedIso(b).iso || 0).getTime() || 0;
                return tb - ta;
            }
            if (userSort === 'signup_oldest') {
                const ta = new Date(getUserCreatedIso(a).iso || 0).getTime() || 0;
                const tb = new Date(getUserCreatedIso(b).iso || 0).getTime() || 0;
                return ta - tb;
            }
            if (userSort === 'oldest_login') return (new Date(a.last_login || 0).getTime() || 0) - (new Date(b.last_login || 0).getTime() || 0);
            if (userSort === 'name_az') return String(a.name || '').localeCompare(String(b.name || ''));
            if (userSort === 'name_za') return String(b.name || '').localeCompare(String(a.name || ''));
            if (userSort === 'role_az') return String(a.role || '').localeCompare(String(b.role || ''));
            if (userSort === 'phone_az') return String(a.phone || '').localeCompare(String(b.phone || ''));
            return (new Date(b.last_login || 0).getTime() || 0) - (new Date(a.last_login || 0).getTime() || 0);
        });
        return sorted;
    }, [usersList, userSearch, userRoleFilter, userSort, kvStore, batchesList, hatcheryProfilesMap]);

    const filteredBatches = useMemo(() => {
        const q = batchSearch.trim().toLowerCase();
        const list = batchesList.filter((b) => {
            if (batchStatusFilter === 'LIVE' && (b.paused || (b.availableStock || 0) <= 0)) return false;
            if (batchStatusFilter === 'PAUSED' && !b.paused) return false;
            if (batchStatusFilter === 'SOLD' && (b.availableStock || 0) > 0) return false;
            if (q && !`${b.id} ${b.realName} ${b.hatcheryCode} ${b.zone} ${b.species} ${b.ownerPhone}`.toLowerCase().includes(q)) return false;
            return true;
        });
        const sorted = [...list];
        sorted.sort((a, b) => {
            if (batchSort === 'stock_desc') return (Number(b.availableStock) || 0) - (Number(a.availableStock) || 0);
            if (batchSort === 'stock_asc') return (Number(a.availableStock) || 0) - (Number(b.availableStock) || 0);
            if (batchSort === 'price_asc') return (Number(a.pricePer1000) || 0) - (Number(b.pricePer1000) || 0);
            if (batchSort === 'price_desc') return (Number(b.pricePer1000) || 0) - (Number(a.pricePer1000) || 0);
            if (batchSort === 'name_az') return String(a.realName || '').localeCompare(String(b.realName || ''));
            return 0;
        });
        return sorted;
    }, [batchesList, batchSearch, batchStatusFilter, batchSort]);

    const sortedBrokerLedger = useMemo(() => {
        const sorted = [...brokerLedger];
        sorted.sort((a, b) => {
            if (brokerSort === 'cleared_desc') return (b.clearedComm || 0) - (a.clearedComm || 0);
            if (brokerSort === 'held_desc') return (b.heldComm || 0) - (a.heldComm || 0);
            if (brokerSort === 'margin_desc') return (b.extraMargin || 0) - (a.extraMargin || 0);
            if (brokerSort === 'name_az') return String(a.name || '').localeCompare(String(b.name || ''));
            return (b.orders || 0) - (a.orders || 0);
        });
        return sorted;
    }, [brokerLedger, brokerSort]);

    const pageBg = darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900';
    const cardBg = darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900';
    const subBg = darkMode ? 'bg-slate-800/80 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800';
    const inputCls = darkMode ? 'bg-slate-950 border-slate-700 text-white placeholder-slate-500' : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400';

    const renderFloatingToast = () => {
        if (!toast) return null;
        const isErr = toast.type === 'error';
        return (
            <div
                role="alert"
                className={`fixed bottom-5 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-6 sm:bottom-6 z-[10000] w-[calc(100vw-2rem)] max-w-sm sm:w-auto sm:min-w-[300px] sm:max-w-md px-4 py-3.5 rounded-2xl shadow-2xl border-2 flex items-start gap-3 transition-all ${isErr
                        ? 'bg-rose-950/95 text-rose-50 border-rose-500 ring-4 ring-rose-500/25'
                        : 'bg-slate-900/95 text-white border-emerald-500 ring-4 ring-emerald-500/20'
                    }`}
            >
                <div className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${isErr ? 'bg-rose-500/25 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                    {isErr ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                </div>
                <div className="flex-1 min-w-0">
                    <p className={`text-[10px] font-black uppercase tracking-wider ${isErr ? 'text-rose-300' : 'text-emerald-300'}`}>
                        {isErr ? 'Alert' : 'Updated'}
                    </p>
                    <p className="text-xs font-bold leading-snug break-words">{toast.msg}</p>
                </div>
                <button
                    type="button"
                    onClick={() => setToast(null)}
                    className="p-1 rounded-lg opacity-70 hover:opacity-100 hover:bg-white/10 cursor-pointer shrink-0"
                    aria-label="Dismiss"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            </div>
        );
    };

    const renderThemePicker = (compact = false) => (
        <div ref={themeMenuRef} className="relative shrink-0">
            <button
                type="button"
                onClick={() => setShowThemeMenu(prev => !prev)}
                className={`${compact ? 'p-1.5 sm:p-2' : 'p-2'} rounded-xl border cursor-pointer shrink-0 inline-flex items-center justify-center ${subBg}`}
                title={`Theme: ${themeMode === 'system' ? 'System Default' : themeMode === 'dark' ? 'Dark' : 'Light'}`}
                aria-label="Theme switcher"
            >
                {themeMode === 'light' ? (
                    <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-500" />
                ) : themeMode === 'dark' ? (
                    <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-400" />
                ) : (
                    <Monitor className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-teal-500" />
                )}
            </button>
            {showThemeMenu && (
                <div className={`absolute right-0 mt-2 w-44 rounded-2xl border shadow-2xl p-1.5 z-[80] space-y-0.5 ${cardBg}`}>
                    {[
                        { id: 'light', label: 'Light', Icon: Sun, cls: 'text-amber-500' },
                        { id: 'dark', label: 'Dark', Icon: Moon, cls: 'text-indigo-400' },
                        { id: 'system', label: 'System Default', Icon: Monitor, cls: 'text-teal-500' },
                    ].map(({ id, label, Icon, cls }) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => { setThemeMode(id); setShowThemeMenu(false); }}
                            className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition ${themeMode === id ? 'bg-teal-500/15 text-teal-500' : 'hover:bg-slate-500/10'
                                }`}
                        >
                            <span className="inline-flex items-center gap-2">
                                <Icon className={`w-3.5 h-3.5 ${cls}`} />
                                {label}
                            </span>
                            {themeMode === id && <Check className="w-3.5 h-3.5 text-teal-500" />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );

    // LOCKED LOGIN GATE
    if (!isUnlocked) {
        return (
            <div className={`min-h-screen flex items-center justify-center p-4 font-sans relative ${pageBg}`}>
                {renderFloatingToast()}
                <div className="fixed top-4 right-4 z-50">
                    {renderThemePicker(false)}
                </div>
                <div className={`max-w-md w-full rounded-3xl border p-6 sm:p-8 shadow-xl space-y-5 ${cardBg}`}>
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-white border border-teal-300/80 shadow-xs overflow-hidden flex items-center justify-center p-0.5 shrink-0">
                            <img src="/favicon.svg" alt="AquaMark" className="w-full h-full object-contain scale-[1.03]" />
                        </div>
                        <div>
                            <h1 className="text-xl font-black tracking-tight">AquaMark Super Admin</h1>
                            <p className="text-xs opacity-65">Private Owner Command Center • Restricted Access</p>
                        </div>
                    </div>

                    <form onSubmit={handleAdminLogin} className="space-y-4">
                        <div>
                            <label className="text-xs font-bold opacity-75 block mb-1.5">Master Admin Password</label>
                            <div className="relative">
                                <input
                                    type={showPass ? 'text' : 'password'}
                                    autoFocus
                                    value={adminPassInput}
                                    onChange={(e) => { setAuthError(''); setAdminPassInput(e.target.value); }}
                                    placeholder="Enter your secret Cloudflare ADMIN_SECRET"
                                    className={`w-full border rounded-xl px-4 py-3 pr-10 text-sm font-mono ${inputCls}`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPass(!showPass)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
                                >
                                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>

                        {authError && (
                            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-bold p-3 rounded-xl flex items-start gap-2">
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>{authError}</span>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={authLoading}
                            className="w-full bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-extrabold py-3 rounded-xl text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                            <Lock className="w-4 h-4" />
                            {authLoading ? 'Verifying...' : 'Unlock Super Admin'}
                        </button>
                    </form>

                    <div className="pt-2 border-t border-slate-500/20 flex items-center justify-between text-[11px] opacity-60">
                        <span>Brute-Force Protected (Cloudflare Worker)</span>
                        <a href="/" className="text-teal-500 font-bold hover:underline">← Main Site</a>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={`min-h-screen font-sans pb-14 overflow-x-hidden ${pageBg}`}>
            {renderFloatingToast()}

            {/* TOP NAVBAR — CLEAN SINGLE-LINE MOBILE ACTIONS */}
            <header className={`border-b sticky top-0 z-40 ${cardBg}`}>
                <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-11 h-11 shrink-0 rounded-xl bg-white border border-teal-300/80 shadow-xs overflow-hidden flex items-center justify-center p-0.5">
                            <img src="/favicon.svg" alt="AquaMark" className="w-full h-full object-contain scale-[1.03]" />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <h1 className="text-base font-black tracking-tight">AquaMark</h1>
                                <span className="text-[10px] bg-rose-500/15 text-rose-500 border border-rose-500/30 px-2 py-0.5 rounded-full font-extrabold whitespace-nowrap">
                                    SUPER ADMIN
                                </span>
                            </div>
                            <p className="text-[11px] opacity-60 truncate">
                                {lastSyncedAt ? `Last Synced: ${lastSyncedAt} • Zero B2 Cost` : 'Private Command Center'}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-nowrap items-center justify-between sm:justify-end gap-1.5 sm:gap-2 w-full sm:w-auto">
                        <button
                            type="button"
                            onClick={() => setAutoRefresh((p) => !p)}
                            className={`px-2 sm:px-2.5 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${autoRefresh ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500' : subBg
                                }`}
                            title="Auto-sync every 30s"
                        >
                            <Clock className="w-3.5 h-3.5 shrink-0" /> {autoRefresh ? 'Live 30s' : 'Auto'}
                        </button>
                        <button
                            type="button"
                            onClick={() => fetchAllData(false)}
                            className={`px-2.5 py-1.5 rounded-xl border text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${subBg}`}
                        >
                            <RefreshCw className={`w-3.5 h-3.5 text-teal-500 shrink-0 ${loading ? 'animate-spin' : ''}`} /> Sync
                        </button>
                        <button
                            type="button"
                            onClick={handlePrintExecutiveReport}
                            className={`p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 ${subBg}`}
                            title="Print Executive PDF Report"
                        >
                            <Printer className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                            <span className="hidden sm:inline">Report</span>
                        </button>
                        {renderThemePicker(true)}
                        <span
                            className={`px-2 py-1.5 rounded-xl border text-[10px] sm:text-[11px] font-mono font-bold inline-flex items-center gap-1 shrink-0 ${adminLockRemainingSec <= 60 ? 'border-rose-500/50 text-rose-500 bg-rose-500/10' : subBg
                                }`}
                            title="Auto-locks after 10 minutes of inactivity"
                        >
                            <Clock className="w-3 h-3 shrink-0" />
                            {String(Math.floor(adminLockRemainingSec / 60)).padStart(2, '0')}:{String(adminLockRemainingSec % 60).padStart(2, '0')}
                        </span>
                        <button
                            type="button"
                            onClick={handleLockAdmin}
                            className="bg-rose-600 hover:bg-rose-700 text-white px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                        >
                            <LogOut className="w-3.5 h-3.5 shrink-0" /> Lock
                        </button>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-5 space-y-4 sm:space-y-5">
                {/* GLOBAL OMNI-SEARCH + DATE RANGE BAR */}
                <div className={`rounded-2xl p-3 sm:p-4 border shadow-xs space-y-3 ${cardBg}`}>
                    <div className="flex flex-col md:flex-row md:items-center gap-2.5">
                        <div className="relative flex-1">
                            <Search className="w-4 h-4 opacity-50 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={globalQuery}
                                onChange={(e) => setGlobalQuery(e.target.value)}
                                placeholder="Global Search: Booking ID, UTR, Farmer Phone, Hatchery, Batch ID, Zone..."
                                className={`w-full border rounded-xl pl-10 pr-8 py-2.5 text-xs sm:text-sm ${inputCls}`}
                            />
                            {globalQuery && (
                                <button
                                    type="button"
                                    onClick={() => setGlobalQuery('')}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs opacity-60 hover:opacity-100 cursor-pointer font-bold"
                                >
                                    ✕
                                </button>
                            )}
                        </div>
                        <div className="flex items-center gap-1.5 overflow-x-auto">
                            <Filter className="w-3.5 h-3.5 opacity-60 shrink-0" />
                            {[
                                { id: 'ALL', label: 'All Time' },
                                { id: 'TODAY', label: 'Today' },
                                { id: '7D', label: '7 Days' },
                                { id: '30D', label: '30 Days' },
                            ].map((dr) => (
                                <button
                                    key={dr.id}
                                    type="button"
                                    onClick={() => setDateRange(dr.id)}
                                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${dateRange === dr.id ? 'bg-teal-600 text-white border-teal-600' : subBg
                                        }`}
                                >
                                    {dr.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* LIVE OMNI-SEARCH DROPDOWN RESULTS */}
                    {omniResults && (
                        <div className={`border rounded-xl p-3 space-y-2.5 text-xs ${subBg}`}>
                            <div className="flex items-center justify-between font-bold">
                                <span className="text-teal-500">Instant Search Results ({omniResults.total})</span>
                                <span className="opacity-60 text-[11px]">Click any item to inspect full details</span>
                            </div>
                            {omniResults.total === 0 ? (
                                <p className="opacity-60 text-center py-2">No matching records found for "{globalQuery}".</p>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                                    {omniResults.matchedBookings.length > 0 && (
                                        <div className="space-y-1.5">
                                            <span className="text-[10px] font-extrabold uppercase opacity-60">Bookings</span>
                                            {omniResults.matchedBookings.map((bk) => (
                                                <button
                                                    key={bk.bookingId}
                                                    type="button"
                                                    onClick={() => setSelectedBooking(bk)}
                                                    className={`w-full text-left p-2 rounded-lg border hover:border-teal-500 cursor-pointer ${cardBg}`}
                                                >
                                                    <div className="font-mono font-bold text-teal-500">{bk.bookingId}</div>
                                                    <div className="truncate font-bold">{bk.farmerName} • {bk.batch?.realName}</div>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {omniResults.matchedBatches.length > 0 && (
                                        <div className="space-y-1.5">
                                            <span className="text-[10px] font-extrabold uppercase opacity-60">Hatcheries & Batches</span>
                                            {omniResults.matchedBatches.map((b) => (
                                                <button
                                                    key={b.id}
                                                    type="button"
                                                    onClick={() => setSelectedBatch(b)}
                                                    className={`w-full text-left p-2 rounded-lg border hover:border-teal-500 cursor-pointer ${cardBg}`}
                                                >
                                                    <div className="font-mono font-bold text-teal-500">{b.id}</div>
                                                    <div className="truncate font-bold">{b.realName || b.hatcheryCode} • {b.zone}</div>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {omniResults.matchedUsers.length > 0 && (
                                        <div className="space-y-1.5">
                                            <span className="text-[10px] font-extrabold uppercase opacity-60">Users</span>
                                            {omniResults.matchedUsers.map((u, idx) => (
                                                <button
                                                    key={`${u.rawKey || u.phone}-${idx}`}
                                                    type="button"
                                                    onClick={() => { setSelectedUser(u); setRevealLegacyPass(false); setResetPassInput(''); setLastIssuedPass(''); }}
                                                    className={`w-full text-left p-2 rounded-lg border hover:border-teal-500 cursor-pointer ${cardBg}`}
                                                >
                                                    <div className="font-bold truncate">{u.name}</div>
                                                    {u.role === 'seller' && getSellerHatcheryName(u) && (
                                                        <div className="text-[11px] font-bold text-teal-500 truncate">{getSellerHatcheryName(u)}</div>
                                                    )}
                                                    <div className="font-mono text-[11px] opacity-70">{u.role} • {String(u.phone || '').replace(/^(buyer|seller|mediator)_/, '').replace(/_(buyer|seller|mediator)$/, '')}</div>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* CLICKABLE KPI SUMMARY CARDS (TAP TO DRILL DOWN) */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
                    <button
                        type="button"
                        onClick={() => setActiveTab('live')}
                        className={`text-left rounded-2xl p-3.5 sm:p-4 border transition shadow-xs cursor-pointer ${activeTab === 'live' ? 'border-emerald-500 ring-1 ring-emerald-500/40' : 'hover:border-emerald-500'
                            } ${cardBg}`}
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-emerald-500 inline-flex items-center gap-1.5">
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                </span>
                                Live Now
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 opacity-40" />
                        </div>
                        <div className="text-xl sm:text-2xl font-black text-emerald-500 mt-1">
                            {liveVisitors.length}
                        </div>
                        <p className="text-[11px] opacity-65 mt-0.5 truncate">
                            {liveVisitors.filter((v) => v.isLoggedIn).length} Users • {liveVisitors.filter((v) => !v.isLoggedIn).length} Guests
                        </p>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('analytics')}
                        className={`text-left rounded-2xl p-3.5 sm:p-4 border hover:border-emerald-500 transition shadow-xs cursor-pointer ${cardBg}`}
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-emerald-500 inline-flex items-center gap-1">
                                <Wallet className="w-3.5 h-3.5" /> AquaMark 2% Share
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 opacity-40" />
                        </div>
                        <div className="text-xl sm:text-2xl font-black text-emerald-500 mt-1">
                            ₹{stats.platform2Pct.toLocaleString('en-IN')}
                        </div>
                        <p className="text-[11px] opacity-65 mt-0.5 truncate">GMV: ₹{stats.totalGmv.toLocaleString('en-IN')}</p>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('bookings')}
                        className={`text-left rounded-2xl p-3.5 sm:p-4 border hover:border-teal-500 transition shadow-xs cursor-pointer ${cardBg}`}
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-teal-500 inline-flex items-center gap-1">
                                <Package className="w-3.5 h-3.5" /> Bookings ({stats.totalBookings})
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 opacity-40" />
                        </div>
                        <div className="text-xl sm:text-2xl font-black mt-1">
                            {(stats.totalPlBooked / 100000).toFixed(1).replace(/\.0$/, '')}L <span className="text-xs opacity-60 font-bold">PL</span>
                        </div>
                        <p className="text-[11px] opacity-65 mt-0.5 truncate">
                            {stats.settledCount} Settled • {stats.activeCount - stats.settledCount} Pending • {stats.cancelledCount} Cancel
                        </p>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('users')}
                        className={`text-left rounded-2xl p-3.5 sm:p-4 border hover:border-indigo-500 transition shadow-xs cursor-pointer ${cardBg}`}
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-indigo-500 inline-flex items-center gap-1">
                                <Users className="w-3.5 h-3.5" /> Total Users
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 opacity-40" />
                        </div>
                        <div className="text-xl sm:text-2xl font-black mt-1">{usersList.length}</div>
                        <p className="text-[11px] opacity-65 mt-0.5 truncate">
                            {stats.buyers} Buyers • {stats.sellers} Sellers • {stats.brokers} Mediators
                        </p>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('hatcheries')}
                        className={`text-left rounded-2xl p-3.5 sm:p-4 border hover:border-amber-500 transition shadow-xs cursor-pointer ${cardBg}`}
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-amber-500 inline-flex items-center gap-1">
                                <Layers className="w-3.5 h-3.5" /> Live Batches
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 opacity-40" />
                        </div>
                        <div className="text-xl sm:text-2xl font-black mt-1">
                            {stats.liveBatches} <span className="text-xs opacity-60 font-bold">/ {stats.totalBatches}</span>
                        </div>
                        <p className="text-[11px] opacity-65 mt-0.5 truncate">
                            Stock: {(stats.totalStockPl / 100000).toFixed(1).replace(/\.0$/, '')}L PL • Bal: ₹{stats.totalPendingBalance.toLocaleString('en-IN')}
                        </p>
                    </button>
                </div>

                {/* NAVIGATION TABS — SCROLLABLE PILLS ON MOBILE, CLEAN BAR ON LAPTOP */}
                <div className={`p-1.5 rounded-2xl border flex items-center gap-1.5 overflow-x-auto ${cardBg}`}>
                    {[
                        { id: 'live', label: `Live Now (${liveVisitors.length})`, icon: Activity },
                        { id: 'bookings', label: `Bookings (${filteredBookings.length})`, icon: TrendingUp },
                        { id: 'dispatch', label: `Dispatch (${dispatchQueue.todayList.length + dispatchQueue.tmrList.length})`, icon: Calendar },
                        { id: 'hatcheries', label: `Hatcheries (${batchesList.length})`, icon: Building2 },
                        { id: 'brokers', label: `Mediators (${brokerLedger.length})`, icon: Award },
                        { id: 'users', label: `Users (${usersList.length})`, icon: Users },
                        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
                        { id: 'security', label: `Security (${securityAlerts.length})`, icon: ShieldAlert },
                        { id: 'broadcast', label: 'Broadcast', icon: Megaphone },
                        { id: 'support', label: `Support (${(Array.isArray(kvStore.support_tickets) ? kvStore.support_tickets : []).filter((t) => t.status !== 'RESOLVED').length})`, icon: PhoneCall },
                    ].map((tab) => {
                        const Icon = tab.icon;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition ${activeTab === tab.id ? 'bg-teal-600 text-white shadow-xs' : 'opacity-75 hover:opacity-100'
                                    }`}
                            >
                                <Icon className="w-3.5 h-3.5 shrink-0" /> {tab.label}
                            </button>
                        );
                    })}
                </div>

                {/* ================================================================
            TAB 1: BOOKINGS & PAYMENTS (CLICK ANY CARD FOR FULL DETAILS)
           ================================================================ */}
                {/* ================================================================
            TAB 0: REAL-TIME LIVE VISITORS, USERS & DEVICES
           ================================================================ */}
                {activeTab === 'live' && (() => {
                    const loggedInCount = liveVisitors.filter((v) => v.isLoggedIn).length;
                    const guestCount = liveVisitors.length - loggedInCount;
                    const mobileCount = liveVisitors.filter((v) => v.deviceType === 'Mobile').length;
                    const tabletCount = liveVisitors.filter((v) => v.deviceType === 'Tablet').length;
                    const desktopCount = liveVisitors.filter((v) => v.deviceType === 'Desktop').length;
                    const appCount = liveVisitors.filter((v) => v.isApp).length;

                    const filteredLive = liveVisitors.filter((v) => {
                        if (liveFilter === 'LOGGED_IN') return v.isLoggedIn;
                        if (liveFilter === 'GUEST') return !v.isLoggedIn;
                        if (liveFilter === 'MOBILE') return v.deviceType === 'Mobile';
                        if (liveFilter === 'DESKTOP') return v.deviceType === 'Desktop';
                        if (liveFilter === 'APP') return v.isApp;
                        return true;
                    });

                    const renderDeviceIcon = (dtype) => {
                        if (dtype === 'Mobile') return <Smartphone className="w-4 h-4 text-teal-500 shrink-0" />;
                        if (dtype === 'Tablet') return <Tablet className="w-4 h-4 text-indigo-500 shrink-0" />;
                        return <Monitor className="w-4 h-4 text-sky-500 shrink-0" />;
                    };

                    return (
                        <div className="space-y-4">
                            {/* Live Header */}
                            <div className={`rounded-2xl p-4 sm:p-5 border flex flex-wrap items-center justify-between gap-3 ${cardBg}`}>
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <Activity className="w-4 h-4 text-emerald-500" />
                                        <h2 className="text-sm sm:text-base font-extrabold">Live Site Visitors (Real-Time)</h2>
                                        <span
                                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${liveConnStatus === 'live'
                                                    ? 'bg-emerald-500/15 text-emerald-500'
                                                    : liveConnStatus === 'error'
                                                        ? 'bg-rose-500/15 text-rose-500'
                                                        : 'bg-amber-500/15 text-amber-500'
                                                }`}
                                        >
                                            <span className={`w-1.5 h-1.5 rounded-full ${liveConnStatus === 'live' ? 'bg-emerald-500 animate-pulse' : liveConnStatus === 'error' ? 'bg-rose-500' : 'bg-amber-500'}`} />
                                            {liveConnStatus === 'live' ? 'LIVE CONNECTED' : liveConnStatus === 'error' ? 'DISCONNECTED' : 'CONNECTING...'}
                                        </span>
                                    </div>
                                    <p className="text-xs opacity-70">
                                        Updates instantly when anyone opens, switches tabs, logs in, or leaves AquaMark. Powered by Supabase Realtime Presence (0 DB writes).
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 text-xs font-bold">
                                    <span className={`px-3 py-1.5 rounded-xl border ${subBg}`}>
                                        📱 Mobile: <strong>{mobileCount}</strong>
                                    </span>
                                    <span className={`px-3 py-1.5 rounded-xl border ${subBg}`}>
                                        💻 Desktop: <strong>{desktopCount}</strong>
                                    </span>
                                    {tabletCount > 0 && (
                                        <span className={`px-3 py-1.5 rounded-xl border ${subBg}`}>
                                            Tablet: <strong>{tabletCount}</strong>
                                        </span>
                                    )}
                                    <span className={`px-3 py-1.5 rounded-xl border ${subBg}`}>
                                        📲 App (PWA): <strong>{appCount}</strong>
                                    </span>
                                </div>
                            </div>

                            {/* Filter Pills */}
                            <div className="flex flex-wrap gap-2">
                                {[
                                    { id: 'ALL', label: `All Live (${liveVisitors.length})` },
                                    { id: 'LOGGED_IN', label: `Logged In (${loggedInCount})` },
                                    { id: 'GUEST', label: `Guests (${guestCount})` },
                                    { id: 'MOBILE', label: `Mobile (${mobileCount})` },
                                    { id: 'DESKTOP', label: `Desktop (${desktopCount})` },
                                    { id: 'APP', label: `Installed App (${appCount})` },
                                ].map((f) => (
                                    <button
                                        key={f.id}
                                        type="button"
                                        onClick={() => setLiveFilter(f.id)}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${liveFilter === f.id ? 'bg-emerald-600 text-white border-emerald-600' : `${cardBg} opacity-80 hover:opacity-100`
                                            }`}
                                    >
                                        {f.label}
                                    </button>
                                ))}
                            </div>

                            {/* Visitor Cards */}
                            {filteredLive.length === 0 ? (
                                <div className={`rounded-2xl p-10 border text-center space-y-2 ${cardBg}`}>
                                    <Globe className="w-8 h-8 mx-auto opacity-35" />
                                    <p className="text-sm font-bold opacity-80">No active visitors matching this filter right now</p>
                                    <p className="text-xs opacity-60">As soon as someone opens https://aquamark.pages.dev, they will appear here live.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                    {filteredLive.map((v) => {
                                        const roleBadgeCls =
                                            v.role === 'buyer'
                                                ? 'bg-teal-500/15 text-teal-500'
                                                : v.role === 'seller'
                                                    ? 'bg-indigo-500/15 text-indigo-500'
                                                    : v.role === 'mediator'
                                                        ? 'bg-amber-500/15 text-amber-500'
                                                        : 'bg-slate-500/15 opacity-75';
                                        const roleLabel =
                                            v.role === 'buyer' ? 'BUYER' : v.role === 'seller' ? 'SELLER' : v.role === 'mediator' ? 'MEDIATOR' : 'GUEST';
                                        const cleanPh = String(v.phone || '').replace(/\D/g, '').slice(-10);

                                        return (
                                            <div
                                                key={v.sessionKey}
                                                onClick={() => setSelectedLiveVisitor(v)}
                                                className={`rounded-2xl p-4 border space-y-3 cursor-pointer hover:border-emerald-500 transition ${cardBg}`}
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                                                            <span className="font-extrabold text-sm truncate">{v.name || 'Guest Visitor'}</span>
                                                            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${roleBadgeCls}`}>
                                                                {roleLabel}
                                                            </span>
                                                        </div>
                                                        <p className="text-[11px] opacity-70 mt-1 truncate">
                                                            {v.isLoggedIn
                                                                ? `+91 ${cleanPh}${v.email ? ` • ${v.email}` : ''}`
                                                                : 'Not logged in (browsing public page)'}
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        <span className="text-[11px] font-mono font-bold text-emerald-500 inline-flex items-center gap-1">
                                                            <Clock className="w-3.5 h-3.5" /> {formatOnlineDuration(v.onlineSince)}
                                                        </span>
                                                        <ChevronRight className="w-4 h-4 opacity-50" />
                                                    </div>
                                                </div>

                                                <div className={`rounded-xl p-2.5 border grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] ${subBg}`}>
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        {renderDeviceIcon(v.deviceType)}
                                                        <div className="min-w-0">
                                                            <div className="font-bold truncate">{v.deviceModel || v.deviceType || 'Unknown'} • {v.os || 'OS'}</div>
                                                            <div className="opacity-70 truncate">
                                                                {v.browser || 'Browser'}{v.screen ? ` • ${v.screen}` : ''}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center justify-between sm:justify-end gap-1.5 flex-wrap">
                                                        <span className="px-2 py-0.5 rounded-lg font-bold text-[10px] bg-violet-500/15 text-violet-400 inline-flex items-center gap-1">
                                                            <Wifi className="w-3 h-3" /> {v.netType || 'Online'}{v.downlink ? ` • ${v.downlink}` : ''}
                                                        </span>
                                                        <span className={`px-2 py-0.5 rounded-lg font-bold text-[10px] ${v.isApp ? 'bg-emerald-500/15 text-emerald-500' : 'bg-sky-500/15 text-sky-500'}`}>
                                                            {v.isApp ? 'App (PWA)' : 'Browser'}
                                                        </span>
                                                        <span className="px-2 py-0.5 rounded-lg font-bold text-[10px] bg-slate-500/15 truncate max-w-[160px]" title={v.currentView || 'Site'}>
                                                            {v.currentView || 'AquaMark'}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        {v.isLoggedIn && cleanPh.length === 10 && (
                                                            <>
                                                                <a
                                                                    href={`tel:+91${cleanPh}`}
                                                                    onClick={(e) => e.stopPropagation()}
                                                                    className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 ${subBg}`}
                                                                >
                                                                    <PhoneCall className="w-3.5 h-3.5 text-emerald-500" /> Call
                                                                </a>
                                                                <a
                                                                    href={`https://wa.me/91${cleanPh}?text=${encodeURIComponent(`Hello ${v.name || ''}, this is AquaMark Support.`)}`}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    onClick={(e) => e.stopPropagation()}
                                                                    className="px-3 py-1.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5"
                                                                >
                                                                    <Send className="w-3.5 h-3.5" /> WhatsApp
                                                                </a>
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => handleForceLogoutVisitor(v, e)}
                                                                    disabled={kickingSessionKey === v.sessionKey}
                                                                    className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-500 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
                                                                >
                                                                    <LogOut className="w-3.5 h-3.5" /> {kickingSessionKey === v.sessionKey ? 'Logging out...' : 'Force Logout'}
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                    <span className="text-[10px] font-bold text-emerald-500/80 ml-auto">Tap for full details →</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    );
                })()}

                {activeTab === 'bookings' && (
                    <div className={`rounded-2xl p-4 sm:p-6 border shadow-xs space-y-4 ${cardBg}`}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="relative flex-1 max-w-md">
                                <Search className="w-4 h-4 opacity-50 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={bookingSearch}
                                    onChange={(e) => setBookingSearch(e.target.value)}
                                    placeholder="Filter bookings by ID, Farmer, Hatchery, UTR..."
                                    className={`w-full border rounded-xl pl-9 pr-3 py-2 text-xs ${inputCls}`}
                                />
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs ${subBg}`}>
                                    <ArrowUpDown className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                                    <select
                                        value={bookingSort}
                                        onChange={(e) => setBookingSort(e.target.value)}
                                        className="bg-transparent font-bold text-xs outline-none cursor-pointer"
                                        aria-label="Sort Bookings"
                                    >
                                        <option value="newest" className="text-slate-900">Sort: Newest First</option>
                                        <option value="oldest" className="text-slate-900">Sort: Oldest First</option>
                                        <option value="amount_desc" className="text-slate-900">Sort: Amount High → Low</option>
                                        <option value="amount_asc" className="text-slate-900">Sort: Amount Low → High</option>
                                        <option value="qty_desc" className="text-slate-900">Sort: Qty PL High → Low</option>
                                        <option value="qty_asc" className="text-slate-900">Sort: Qty PL Low → High</option>
                                        <option value="farmer_az" className="text-slate-900">Sort: Farmer A–Z</option>
                                        <option value="hatchery_az" className="text-slate-900">Sort: Hatchery A–Z</option>
                                    </select>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        exportCsv(
                                            `AquaMark_Bookings_${new Date().toISOString().slice(0, 10)}.csv`,
                                            ['Booking ID', 'Date', 'Farmer', 'Phone', 'Hatchery', 'Qty PL', 'Total INR', 'Paid INR', 'Balance INR', 'AquaMark 2%', 'Mode', 'UTR / Ref', 'Status'],
                                            filteredBookings.map((b) => [
                                                b.bookingId, b.date, b.farmerName, b.farmerPhone, b.batch?.realName,
                                                b.quantity, b.totalSeedCost, b.tokenAdvance, b.balanceAtPacking,
                                                b.settlement?.platform2Pct || 0, b.paymentMode, b.paymentId, b.settlement?.status
                                            ])
                                        )
                                    }
                                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${subBg}`}
                                >
                                    <Download className="w-3.5 h-3.5 text-teal-500" /> Export CSV
                                </button>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                            {[
                                { id: 'ALL', label: `All (${dateFilteredBookings.length})` },
                                { id: 'ADVANCE', label: `Advance Hold (${stats.activeCount - stats.settledCount})` },
                                { id: 'SETTLED', label: `Settled (${stats.settledCount})` },
                                { id: 'CANCELLED', label: `Cancelled (${stats.cancelledCount})` },
                            ].map((f) => (
                                <button
                                    key={f.id}
                                    type="button"
                                    onClick={() => setBookingFilter(f.id)}
                                    className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${bookingFilter === f.id ? 'bg-teal-600 text-white border-teal-600' : subBg
                                        }`}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>

                        <div className="max-h-[65vh] overflow-y-auto space-y-3 pr-1">
                            {filteredBookings.length === 0 ? (
                                <p className="text-xs opacity-60 text-center py-8">No matching bookings found.</p>
                            ) : (
                                filteredBookings.map((bk) => {
                                    const isSettled = bk.settlement?.status === 'BALANCE_CLEARED';
                                    const isCancelled = bk.packingStatus === 'CANCELLED' || bk.settlement?.status === 'CANCELLED_NON_REFUNDABLE';
                                    return (
                                        <div
                                            key={bk.bookingId}
                                            onClick={() => setSelectedBooking(bk)}
                                            className={`border hover:border-teal-500 rounded-xl p-3.5 text-xs space-y-2 cursor-pointer transition ${subBg}`}
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="font-mono font-bold text-teal-500 bg-teal-500/10 px-2 py-0.5 rounded">{bk.bookingId}</span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${isSettled ? 'bg-emerald-500/15 text-emerald-500' : isCancelled ? 'bg-rose-500/15 text-rose-500' : 'bg-amber-500/15 text-amber-500'
                                                        }`}>
                                                        {bk.settlement?.status || 'ADVANCE_HOLD'}
                                                    </span>
                                                    <span className="opacity-60">{bk.date} {bk.time}</span>
                                                </div>
                                                <span className="font-extrabold text-emerald-500 inline-flex items-center gap-1">
                                                    2%: ₹{(bk.settlement?.platform2Pct || 0).toLocaleString('en-IN')} <ChevronRight className="w-3.5 h-3.5" />
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                                <div>
                                                    <span className="opacity-60 block text-[10px]">Farmer</span>
                                                    <b>{bk.farmerName}</b> (+91 {bk.farmerPhone})
                                                </div>
                                                <div>
                                                    <span className="opacity-60 block text-[10px]">Hatchery & Packing</span>
                                                    <b>{bk.batch?.realName}</b> • {(bk.quantity || 0).toLocaleString('en-IN')} PL ({bk.packingDate})
                                                </div>
                                                <div>
                                                    <span className="opacity-60 block text-[10px]">Payment & Ref</span>
                                                    <b>₹{(bk.tokenAdvance || 0).toLocaleString('en-IN')}</b> / ₹{(bk.totalSeedCost || 0).toLocaleString('en-IN')}
                                                    <div className="font-mono text-[10px] text-teal-500 truncate">Ref: {bk.paymentId}</div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                )}

                {/* ================================================================
            TAB 2: TODAY & TOMORROW LIVE PACKING DISPATCH + VIDEO REQUESTS
           ================================================================ */}
                {activeTab === 'dispatch' && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        <div className={`lg:col-span-2 rounded-2xl p-4 sm:p-5 border shadow-xs space-y-4 ${cardBg}`}>
                            <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                                <Calendar className="w-5 h-5 text-teal-500" /> Live Packing Dispatch Queue
                            </h3>
                            {[
                                { title: `Today (${dispatchQueue.todayStr})`, list: dispatchQueue.todayList, badge: 'bg-rose-500/15 text-rose-500' },
                                { title: `Tomorrow (${dispatchQueue.tmrStr})`, list: dispatchQueue.tmrList, badge: 'bg-amber-500/15 text-amber-500' },
                                { title: 'Upcoming Scheduled', list: dispatchQueue.upcomingList.slice(0, 12), badge: 'bg-teal-500/15 text-teal-500' },
                            ].map((grp) => (
                                <div key={grp.title} className="space-y-2">
                                    <div className="flex items-center justify-between text-xs font-extrabold">
                                        <span>{grp.title}</span>
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] ${grp.badge}`}>{grp.list.length} Orders</span>
                                    </div>
                                    {grp.list.length === 0 ? (
                                        <p className="text-xs opacity-50 italic pl-1">No packings scheduled.</p>
                                    ) : (
                                        <div className="space-y-2">
                                            {grp.list.map((bk) => (
                                                <div
                                                    key={bk.bookingId}
                                                    onClick={() => setSelectedBooking(bk)}
                                                    className={`border hover:border-teal-500 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs cursor-pointer ${subBg}`}
                                                >
                                                    <div className="min-w-0">
                                                        <span className="font-mono font-bold text-teal-500">{bk.bookingId}</span> • <b>{bk.batch?.realName}</b>
                                                        <div className="opacity-75 text-[11px]">{bk.farmerName} • {(bk.quantity || 0).toLocaleString('en-IN')} PL • {bk.packingDate} ({bk.packingTimeSlot})</div>
                                                    </div>
                                                    <span className="font-bold text-amber-500">Bal: ₹{(bk.balanceAtPacking || 0).toLocaleString('en-IN')}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>

                        <div className={`rounded-2xl p-4 sm:p-5 border shadow-xs space-y-3 ${cardBg}`}>
                            <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                                <Video className="w-5 h-5 text-indigo-500" /> Live Video Requests ({liveVideoReqs.length})
                            </h3>
                            <div className="max-h-[55vh] overflow-y-auto space-y-2.5 pr-1 text-xs">
                                {liveVideoReqs.length === 0 ? (
                                    <p className="opacity-60 text-center py-6">No live video requests yet.</p>
                                ) : (
                                    liveVideoReqs.map((r) => (
                                        <div key={r.id} className={`border rounded-xl p-3 space-y-1 ${subBg}`}>
                                            <div className="flex items-center justify-between">
                                                <span className="font-mono font-bold text-teal-500">{r.batchId}</span>
                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${r.status === 'COMPLETED' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'}`}>
                                                    {r.status === 'COMPLETED' ? 'Done' : 'Pending'}
                                                </span>
                                            </div>
                                            <p className="font-bold">{r.farmerName} (+91 {r.farmerWhatsapp || r.farmerPhone})</p>
                                            <p className="opacity-65 text-[11px]">Hatchery: +91 {r.hatcheryOwnerPhone} • {r.requestedAt}</p>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* ================================================================
            TAB 3: HATCHERIES & BATCHES CONTROL (CLICK FOR FULL DETAILS)
           ================================================================ */}
                {activeTab === 'hatcheries' && (
                    <div className={`rounded-2xl p-4 sm:p-6 border shadow-xs space-y-4 ${cardBg}`}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="relative flex-1 max-w-md">
                                <Search className="w-4 h-4 opacity-50 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={batchSearch}
                                    onChange={(e) => setBatchSearch(e.target.value)}
                                    placeholder="Search Batch ID, Hatchery Name, Zone, Phone..."
                                    className={`w-full border rounded-xl pl-9 pr-3 py-2 text-xs ${inputCls}`}
                                />
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs ${subBg}`}>
                                    <ArrowUpDown className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                                    <select
                                        value={batchSort}
                                        onChange={(e) => setBatchSort(e.target.value)}
                                        className="bg-transparent font-bold text-xs outline-none cursor-pointer"
                                        aria-label="Sort Batches"
                                    >
                                        <option value="newest" className="text-slate-900">Sort: Default</option>
                                        <option value="stock_desc" className="text-slate-900">Sort: Stock High → Low</option>
                                        <option value="stock_asc" className="text-slate-900">Sort: Stock Low → High</option>
                                        <option value="price_asc" className="text-slate-900">Sort: Price Low → High</option>
                                        <option value="price_desc" className="text-slate-900">Sort: Price High → Low</option>
                                        <option value="name_az" className="text-slate-900">Sort: Hatchery A–Z</option>
                                    </select>
                                </div>
                                {['ALL', 'LIVE', 'PAUSED', 'SOLD'].map((st) => (
                                    <button
                                        key={st}
                                        type="button"
                                        onClick={() => setBatchStatusFilter(st)}
                                        className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${batchStatusFilter === st ? 'bg-teal-600 text-white border-teal-600' : subBg
                                            }`}
                                    >
                                        {st}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="max-h-[65vh] overflow-y-auto space-y-3 pr-1">
                            {filteredBatches.length === 0 ? (
                                <p className="text-xs opacity-60 text-center py-8">No matching batches found.</p>
                            ) : (
                                filteredBatches.map((b) => (
                                    <div
                                        key={b.id}
                                        onClick={() => setSelectedBatch(b)}
                                        className={`border hover:border-teal-500 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs cursor-pointer transition ${subBg}`}
                                    >
                                        <div className="space-y-1 min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="font-mono font-bold text-teal-500">{b.id}</span>
                                                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${b.paused ? 'bg-amber-500/20 text-amber-500' : 'bg-emerald-500/15 text-emerald-500'}`}>
                                                    {b.paused ? 'PAUSED' : 'LIVE'}
                                                </span>
                                                <span className="inline-flex items-center gap-0.5 text-emerald-500 font-bold text-[10px]">
                                                    <ShieldCheck className="w-3 h-3" /> {b.caaLicense || 'CAA'}
                                                </span>
                                            </div>
                                            <p className="font-extrabold text-sm">{b.realName || b.hatcheryCode} • +91 {b.ownerPhone}</p>
                                            <p className="opacity-75">
                                                {b.zone} • {b.species} ({b.plStage}) • ₹{b.pricePer1000}/seed • Stock: <b>{(b.availableStock || 0).toLocaleString('en-IN')} PL</b>
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                                            <button
                                                type="button"
                                                onClick={() => handleTogglePauseBatch(b)}
                                                className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${b.paused ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-500' : 'bg-amber-500/15 border-amber-500/30 text-amber-500'
                                                    }`}
                                            >
                                                {b.paused ? <><PlayCircle className="w-3.5 h-3.5" /> Resume</> : <><PauseCircle className="w-3.5 h-3.5" /> Pause</>}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteBatch(b)}
                                                className="bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-500 px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" /> Delete
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* ================================================================
            TAB 4: BROKER COMMISSION & PAYOUT LEDGER
           ================================================================ */}
                {activeTab === 'brokers' && (
                    <div className={`rounded-2xl p-4 sm:p-6 border shadow-xs space-y-4 ${cardBg}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                                <Award className="w-5 h-5 text-indigo-500" /> Mediator Commission & Payout Ledger
                            </h3>
                            <div className="flex flex-wrap items-center gap-2">
                                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs ${subBg}`}>
                                    <ArrowUpDown className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                                    <select
                                        value={brokerSort}
                                        onChange={(e) => setBrokerSort(e.target.value)}
                                        className="bg-transparent font-bold text-xs outline-none cursor-pointer"
                                        aria-label="Sort Mediators"
                                    >
                                        <option value="orders_desc" className="text-slate-900">Sort: Most Orders</option>
                                        <option value="cleared_desc" className="text-slate-900">Sort: Cleared Comm High → Low</option>
                                        <option value="held_desc" className="text-slate-900">Sort: Held Comm High → Low</option>
                                        <option value="margin_desc" className="text-slate-900">Sort: Extra Margin High → Low</option>
                                        <option value="name_az" className="text-slate-900">Sort: Name A–Z</option>
                                    </select>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        exportCsv(
                                            `AquaMark_Mediator_Payouts_${new Date().toISOString().slice(0, 10)}.csv`,
                                            ['Mediator Name', 'Phone', 'Orders', 'Held 2% INR', 'Cleared 2% INR', 'Extra Margin INR', 'UPI ID', 'Account No', 'IFSC'],
                                            brokerLedger.map((b) => [b.name, b.phone, b.orders, b.heldComm, b.clearedComm, b.extraMargin, b.bank?.upiId || '', b.bank?.accountNo || '', b.bank?.ifsc || ''])
                                        )
                                    }
                                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${subBg}`}
                                >
                                    <Download className="w-3.5 h-3.5 text-teal-500" /> Export Payouts CSV
                                </button>
                            </div>
                        </div>

                        {brokerLedger.length === 0 ? (
                            <p className="text-xs opacity-60 text-center py-8">No mediators registered yet.</p>
                        ) : (
                            <div className="space-y-3">
                                {sortedBrokerLedger.map((br) => (
                                    <div key={br.phone} className={`border rounded-xl p-4 space-y-2.5 text-xs ${subBg}`}>
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <p className="font-extrabold text-sm">{br.name} • +91 {br.phone}</p>
                                                <p className="opacity-70 font-mono text-[11px]">
                                                    UPI: {br.bank?.upiId || 'Not set'} • IFSC: {br.bank?.ifsc || '-'}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                {br.bank?.upiId && (
                                                    <button type="button" onClick={() => copyText(br.bank.upiId, 'Mediator UPI')} className={`px-2.5 py-1.5 rounded-lg border font-bold inline-flex items-center gap-1 cursor-pointer ${cardBg}`}>
                                                        <Copy className="w-3 h-3" /> Copy UPI
                                                    </button>
                                                )}
                                                <button type="button" onClick={() => openWhatsApp(br.phone, `Hello ${br.name}, AquaMark Admin here regarding your mediator payout.`)} className="bg-green-600 text-white px-2.5 py-1.5 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer">
                                                    <Send className="w-3 h-3" /> WhatsApp
                                                </button>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-300/20">
                                            <div><span className="opacity-60 block text-[10px]">Total Orders</span><b>{br.orders}</b></div>
                                            <div><span className="opacity-60 block text-[10px]">Held 2% Comm</span><b className="text-amber-500">₹{br.heldComm.toLocaleString('en-IN')}</b></div>
                                            <div><span className="opacity-60 block text-[10px]">Cleared 2% Comm</span><b className="text-emerald-500">₹{br.clearedComm.toLocaleString('en-IN')}</b></div>
                                            <div><span className="opacity-60 block text-[10px]">Extra Margin</span><b className="text-indigo-400">₹{br.extraMargin.toLocaleString('en-IN')}</b></div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* ================================================================
            TAB 5: USERS DIRECTORY (CLICK ANY USER FOR FULL DETAILS)
           ================================================================ */}
                {activeTab === 'users' && (
                    <div className={`rounded-2xl p-4 sm:p-6 border shadow-xs space-y-4 ${cardBg}`}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="relative flex-1 max-w-md">
                                <Search className="w-4 h-4 opacity-50 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={userSearch}
                                    onChange={(e) => setUserSearch(e.target.value)}
                                    placeholder="Search user by Name, Hatchery Name, or Mobile..."
                                    className={`w-full border rounded-xl pl-9 pr-3 py-2 text-xs ${inputCls}`}
                                />
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs ${subBg}`}>
                                    <ArrowUpDown className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                                    <select
                                        value={userSort}
                                        onChange={(e) => setUserSort(e.target.value)}
                                        className="bg-transparent font-bold text-xs outline-none cursor-pointer"
                                        aria-label="Sort Users"
                                    >
                                        <option value="signup_newest" className="text-slate-900">Sort: Newest Signups</option>
                                        <option value="signup_oldest" className="text-slate-900">Sort: Oldest Signups</option>
                                        <option value="latest_login" className="text-slate-900">Sort: Latest Login</option>
                                        <option value="oldest_login" className="text-slate-900">Sort: Oldest Login</option>
                                        <option value="name_az" className="text-slate-900">Sort: Name A–Z</option>
                                        <option value="name_za" className="text-slate-900">Sort: Name Z–A</option>
                                        <option value="role_az" className="text-slate-900">Sort: Role A–Z</option>
                                        <option value="phone_az" className="text-slate-900">Sort: Mobile No.</option>
                                    </select>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        exportCsv(
                                            `AquaMark_Users_${new Date().toISOString().slice(0, 10)}.csv`,
                                            ['Name', 'Hatchery Name', 'Phone', 'Role', 'Security', 'Account Created', 'Last Login'],
                                            filteredUsers.map((u) => [u.name, getSellerHatcheryName(u) || '', String(u.phone || '').replace(/^(buyer|seller|mediator)_/, '').replace(/_(buyer|seller|mediator)$/, ''), u.role, String(u.password || '').startsWith('pbkdf2_v1$') ? 'PBKDF2 Hashed' : 'Legacy', getUserCreatedIso(u).iso || '', u.last_login || ''])
                                        )
                                    }
                                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${subBg}`}
                                >
                                    <Download className="w-3.5 h-3.5 text-teal-500" /> Export Users CSV
                                </button>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                            {[
                                { id: 'ALL', label: `All (${usersList.length})` },
                                { id: 'buyer', label: `Buyers (${stats.buyers})` },
                                { id: 'seller', label: `Sellers (${stats.sellers})` },
                                { id: 'mediator', label: `Mediators (${stats.brokers})` },
                            ].map((r) => (
                                <button
                                    key={r.id}
                                    type="button"
                                    onClick={() => setUserRoleFilter(r.id)}
                                    className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${userRoleFilter === r.id ? 'bg-teal-600 text-white border-teal-600' : subBg
                                        }`}
                                >
                                    {r.label}
                                </button>
                            ))}
                        </div>

                        <div className="max-h-[65vh] overflow-y-auto space-y-2.5 pr-1">
                            {filteredUsers.map((u, idx) => {
                                const cleanPh = String(u.phone || '').replace(/^(buyer|seller|mediator)_/, '').replace(/_(buyer|seller|mediator)$/, '');
                                const isHashed = String(u.password || '').startsWith('pbkdf2_v1$');
                                return (
                                    <div
                                        key={`${u.rawKey || u.phone}-${idx}`}
                                        onClick={() => setSelectedUser(u)}
                                        className={`border hover:border-teal-500 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs cursor-pointer transition ${subBg}`}
                                    >
                                        <div className="min-w-0">
                                            <p className="font-extrabold text-sm truncate">{u.name || 'Unnamed User'}</p>
                                            {(() => {
                                                const hName = getSellerHatcheryName(u);
                                                if (!hName) return null;
                                                return (
                                                    <p className="text-[11px] font-bold text-teal-500 flex items-center gap-1 truncate mt-0.5">
                                                        <Building2 className="w-3 h-3 shrink-0" /> {hName}
                                                    </p>
                                                );
                                            })()}
                                            <p className="font-mono opacity-75">+91 {cleanPh}</p>
                                            {(() => {
                                                const createdInfo = getUserCreatedIso(u);
                                                if (!createdInfo.iso) return null;
                                                return (
                                                    <p className="text-[10px] opacity-65 mt-0.5">
                                                        Signed up: {new Date(createdInfo.iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                        {!createdInfo.exact ? ' (est.)' : ''}
                                                    </p>
                                                );
                                            })()}
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${isHashed ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'}`}>
                                                <KeyRound className="w-3 h-3" /> {isHashed ? 'Encrypted • Reset' : 'Legacy Pass'}
                                            </span>
                                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${u.role === 'seller' ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400' : u.role === 'mediator' ? 'bg-indigo-500/15 text-indigo-500' : 'bg-emerald-500/15 text-emerald-500'
                                                }`}>
                                                {u.role}
                                            </span>
                                            <ChevronRight className="w-4 h-4 opacity-50" />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* ================================================================
            TAB 6: ZONE ANALYTICS & TOP HATCHERIES LEADERBOARD
           ================================================================ */}
                {activeTab === 'analytics' && (
                    <div className="space-y-4">
                        {/* DETAILED AQUAMARK SHARE & REFUND STATEMENT (BANK-STYLE LEDGER) */}
                        <div className={`rounded-2xl p-4 sm:p-6 border shadow-xs space-y-4 ${cardBg}`}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                                        <Wallet className="w-5 h-5 text-emerald-500" /> AquaMark Share &amp; Refund Statement
                                    </h3>
                                    <p className="text-[11px] opacity-70">Complete incoming collections, 2% platform share &amp; outgoing buyer refunds. Tap any row for full details.</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        exportCsv(
                                            `AquaMark_Share_Statement_${new Date().toISOString().slice(0, 10)}.csv`,
                                            ['Date/Time', 'Type', 'Booking ID', 'Farmer', 'Farmer Phone', 'Hatchery', 'Quantity PL', 'Amount INR', 'AquaMark 2% Share', 'Payment/Refund Ref', 'Status', 'Reason'],
                                            statementData.entries.map((e) => [
                                                e.dateTime, e.type, e.bookingId, e.farmerName, e.farmerPhone, e.hatcheryName, e.quantity,
                                                e.type === 'REFUND' ? -e.paidInr : e.paidInr, e.share2Pct, e.refId, e.status, e.reason
                                            ])
                                        )
                                    }
                                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${subBg}`}
                                >
                                    <Download className="w-3.5 h-3.5 text-teal-500" /> Export Statement CSV
                                </button>
                            </div>

                            {/* Statement Summary Strip */}
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                                <div className={`rounded-xl p-3 border ${subBg}`}>
                                    <div className="text-[10px] font-bold uppercase opacity-65">AquaMark 2% Share</div>
                                    <div className="text-base sm:text-lg font-black text-emerald-500 mt-0.5">₹{statementData.totalGrossShare.toLocaleString('en-IN')}</div>
                                    <div className="text-[10px] opacity-65">From active bookings</div>
                                </div>
                                <div className={`rounded-xl p-3 border ${subBg}`}>
                                    <div className="text-[10px] font-bold uppercase opacity-65">Total Credits (Paid In)</div>
                                    <div className="text-base sm:text-lg font-black text-teal-500 mt-0.5">+₹{statementData.totalCollectedInr.toLocaleString('en-IN')}</div>
                                    <div className="text-[10px] opacity-65">{statementData.creditCount} booking entries</div>
                                </div>
                                <div className={`rounded-xl p-3 border ${subBg}`}>
                                    <div className="text-[10px] font-bold uppercase opacity-65">Total Refunds (Sent Out)</div>
                                    <div className="text-base sm:text-lg font-black text-rose-500 mt-0.5">-₹{statementData.totalRefundedInr.toLocaleString('en-IN')}</div>
                                    <div className="text-[10px] opacity-65">{statementData.refundCount} buyer refunds</div>
                                </div>
                                <div className={`rounded-xl p-3 border ${subBg}`}>
                                    <div className="text-[10px] font-bold uppercase opacity-65">Net Retained Flow</div>
                                    <div className="text-base sm:text-lg font-black mt-0.5">₹{statementData.netCollectedInr.toLocaleString('en-IN')}</div>
                                    <div className="text-[10px] opacity-65">Credits minus refunds</div>
                                </div>
                            </div>

                            {/* Filters + Search */}
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    {[
                                        { id: 'ALL', label: `All (${statementData.allCount})` },
                                        { id: 'CREDIT', label: `Credits (${statementData.creditCount})` },
                                        { id: 'REFUND', label: `Refunds (${statementData.refundCount})` },
                                    ].map((f) => (
                                        <button
                                            key={f.id}
                                            type="button"
                                            onClick={() => setStatementFilter(f.id)}
                                            className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${statementFilter === f.id
                                                    ? (f.id === 'REFUND' ? 'bg-rose-600 text-white border-rose-600' : 'bg-teal-600 text-white border-teal-600')
                                                    : subBg
                                                }`}
                                        >
                                            {f.label}
                                        </button>
                                    ))}
                                </div>
                                <div className="relative sm:w-72">
                                    <Search className="w-3.5 h-3.5 opacity-50 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        value={statementSearch}
                                        onChange={(e) => setStatementSearch(e.target.value)}
                                        placeholder="Search ID, Farmer, Hatchery, UTR, Refund..."
                                        className={`w-full border rounded-xl pl-8 pr-3 py-1.5 text-xs ${inputCls}`}
                                    />
                                </div>
                            </div>

                            {/* Statement Rows */}
                            {statementData.entries.length === 0 ? (
                                <p className="text-xs opacity-60 py-8 text-center">No matching statement transactions found.</p>
                            ) : (
                                <div className="max-h-[55vh] overflow-y-auto overscroll-contain space-y-2 pr-1">
                                    {statementData.entries.map((entry) => {
                                        const isRef = entry.type === 'REFUND';
                                        return (
                                            <div
                                                key={entry.id}
                                                onClick={() => setSelectedBooking(entry.booking)}
                                                className={`border rounded-xl p-3 flex flex-wrap items-start justify-between gap-2.5 text-xs cursor-pointer transition ${isRef
                                                        ? 'border-rose-500/30 bg-rose-500/5 hover:border-rose-500'
                                                        : `hover:border-teal-500 ${subBg}`
                                                    }`}
                                            >
                                                <div className="min-w-0 flex-1 space-y-0.5">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${isRef ? 'bg-rose-500/15 text-rose-500' : 'bg-emerald-500/15 text-emerald-500'
                                                            }`}>
                                                            {isRef ? 'REFUND OUT' : 'CREDIT IN'}
                                                        </span>
                                                        <span className="font-mono font-extrabold text-teal-500">{entry.bookingId}</span>
                                                        <span className="text-[10px] opacity-65">• {entry.dateTime}</span>
                                                    </div>
                                                    <div className="font-bold truncate">
                                                        {isRef
                                                            ? `Refunded to ${entry.farmerName} (+91 ${entry.farmerPhone}) • ${entry.hatcheryName}`
                                                            : `From ${entry.farmerName} (+91 ${entry.farmerPhone}) → ${entry.hatcheryName}`}
                                                    </div>
                                                    <div className="text-[11px] opacity-75 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                                        <span>{(entry.quantity || 0).toLocaleString('en-IN')} PL</span>
                                                        <span>•</span>
                                                        <span className="font-mono">{isRef ? 'Refund Ref:' : `${entry.paymentMode}:`} {entry.refId}</span>
                                                        <span>•</span>
                                                        <span className="font-bold">{entry.status}</span>
                                                    </div>
                                                    {entry.reason && (
                                                        <div className="text-[10px] opacity-75 italic">Reason: {entry.reason}</div>
                                                    )}
                                                </div>
                                                <div className="text-right shrink-0 flex items-center gap-2">
                                                    <div>
                                                        <div className={`font-black text-sm ${isRef ? 'text-rose-500' : 'text-emerald-500'}`}>
                                                            {isRef ? `-₹${entry.paidInr.toLocaleString('en-IN')}` : `+₹${entry.paidInr.toLocaleString('en-IN')}`}
                                                        </div>
                                                        {!isRef && (
                                                            <div className="text-[10px] font-bold text-teal-500">
                                                                2% Share: ₹{entry.share2Pct.toLocaleString('en-IN')}
                                                            </div>
                                                        )}
                                                        {isRef && (
                                                            <div className="text-[10px] opacity-65">To Original Source</div>
                                                        )}
                                                    </div>
                                                    <ChevronRight className="w-4 h-4 opacity-50 shrink-0" />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            <div className={`rounded-2xl p-4 sm:p-6 border shadow-xs space-y-4 ${cardBg}`}>
                                <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                                    <BarChart3 className="w-5 h-5 text-teal-500" /> Coastal Zone-Wise GMV &amp; Demand
                                </h3>
                                {analyticsData.zones.length === 0 ? (
                                    <p className="text-xs opacity-60 py-6 text-center">No zone data yet.</p>
                                ) : (
                                    <div className="space-y-3">
                                        {analyticsData.zones.map((z) => {
                                            const pct = Math.max(8, Math.round((z.gmv / analyticsData.maxZoneGmv) * 100));
                                            return (
                                                <div key={z.zone} className="space-y-1 text-xs">
                                                    <div className="flex items-center justify-between font-bold">
                                                        <span>{z.zone} ({z.orders} orders)</span>
                                                        <span className="text-emerald-500">₹{z.gmv.toLocaleString('en-IN')}</span>
                                                    </div>
                                                    <div className="h-2.5 rounded-full bg-slate-500/20 overflow-hidden">
                                                        <div className="h-full bg-teal-500 rounded-full" style={{ width: `${pct}%` }} />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div className={`rounded-2xl p-4 sm:p-6 border shadow-xs space-y-4 ${cardBg}`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                                            <Award className="w-5 h-5 text-amber-500" /> Top Hatcheries Leaderboard
                                        </h3>
                                        <p className="text-[10px] opacity-65">Click any hatchery to view full transaction statement</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            exportCsv(
                                                `AquaMark_Hatchery_Revenue_${new Date().toISOString().slice(0, 10)}.csv`,
                                                ['Hatchery', 'Zone', 'Phone', 'Orders', 'Settled', 'Total PL', 'GMV INR'],
                                                analyticsData.topHatcheries.map((h) => [h.name, h.zone, h.phone, h.orders, h.settled, h.pl, h.gmv])
                                            )
                                        }
                                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${subBg}`}
                                    >
                                        <Download className="w-3 h-3" /> CSV
                                    </button>
                                </div>
                                {analyticsData.topHatcheries.length === 0 ? (
                                    <p className="text-xs opacity-60 py-6 text-center">No hatchery sales data yet.</p>
                                ) : (
                                    <div className="space-y-2.5">
                                        {analyticsData.topHatcheries.map((h, i) => (
                                            <div
                                                key={`${h.phone}-${i}`}
                                                onClick={() => setSelectedHatcheryStatement({ phone: h.phone, name: h.name, zone: h.zone })}
                                                className={`border hover:border-teal-500 rounded-xl p-3 flex items-center justify-between gap-2 text-xs cursor-pointer transition ${subBg}`}
                                            >
                                                <div className="min-w-0">
                                                    <div className="font-extrabold text-sm truncate">#{i + 1} {h.name}</div>
                                                    <div className="opacity-70 text-[11px]">{h.zone} • {h.orders} orders ({h.settled} settled) • {(h.pl / 100000).toFixed(1)}L PL</div>
                                                </div>
                                                <div className="text-right shrink-0 flex items-center gap-2">
                                                    <div>
                                                        <div className="font-black text-emerald-500">₹{h.gmv.toLocaleString('en-IN')}</div>
                                                        <div className="text-[10px] opacity-65">2%: ₹{Math.round(h.gmv * 0.02).toLocaleString('en-IN')}</div>
                                                    </div>
                                                    <ChevronRight className="w-4 h-4 opacity-50 shrink-0" />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* ================================================================
            TAB 7: SECURITY & DUPLICATE UTR FRAUD WATCHDOG
           ================================================================ */}
                {activeTab === 'security' && (
                    <div className={`rounded-2xl p-4 sm:p-6 border shadow-xs space-y-4 ${cardBg}`}>
                        <div>
                            <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
                                <ShieldAlert className="w-5 h-5 text-rose-500" /> Payment Fraud & Security Watchdog
                            </h3>
                            <p className="text-xs opacity-65 mt-0.5">Automatically detects duplicate UTRs, ₹80k+ UPI violations, missing payment refs & legacy passwords.</p>
                        </div>
                        {securityAlerts.length === 0 ? (
                            <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 p-4 rounded-xl text-xs font-bold flex items-center gap-2">
                                <CheckCircle2 className="w-5 h-5 shrink-0" /> All bookings, UTR references & accounts passed integrity checks!
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {securityAlerts.map((al, idx) => (
                                    <div
                                        key={idx}
                                        onClick={() => al.booking && setSelectedBooking(al.booking)}
                                        className={`border rounded-xl p-3.5 text-xs space-y-1 ${al.booking ? 'cursor-pointer hover:border-teal-500' : ''} ${al.severity === 'high' ? 'border-rose-500/40 bg-rose-500/10' : al.severity === 'medium' ? 'border-amber-500/40 bg-amber-500/10' : subBg
                                            }`}
                                    >
                                        <div className="font-extrabold flex items-center justify-between gap-2">
                                            <span>{al.title}</span>
                                            <span className="uppercase text-[10px] px-2 py-0.5 rounded-full bg-slate-900/40">{al.severity}</span>
                                        </div>
                                        <p className="opacity-85">{al.detail}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* ================================================================
            TAB 8: GLOBAL BROADCAST & DIRECT NOTIFICATIONS
           ================================================================ */}
                {activeTab === 'broadcast' && (
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
                        <form onSubmit={handleSendBroadcast} className={`lg:col-span-3 rounded-2xl p-4 sm:p-6 border shadow-xs space-y-4 ${cardBg}`}>
                            <div>
                                <h3 className="font-extrabold text-base flex items-center gap-2">
                                    <Megaphone className="w-5 h-5 text-teal-500" /> Super Admin Notifications & Top Banner
                                </h3>
                                <p className="text-xs opacity-65 mt-0.5">
                                    Send instant Notification Bell alerts to users AND pin a live announcement banner at the top of Buyer, Seller & Mediator portals.
                                </p>
                            </div>

                            <div className="space-y-3.5 text-xs">
                                {/* Delivery Mode */}
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setBroadcastMode('role')}
                                        className={`py-2 px-3 rounded-xl border font-bold cursor-pointer ${broadcastMode === 'role' ? 'bg-teal-600 text-white border-teal-600' : subBg
                                            }`}
                                    >
                                        📢 Broadcast to Portal(s)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setBroadcastMode('single')}
                                        className={`py-2 px-3 rounded-xl border font-bold cursor-pointer ${broadcastMode === 'single' ? 'bg-teal-600 text-white border-teal-600' : subBg
                                            }`}
                                    >
                                        👤 Direct User Notification
                                    </button>
                                </div>

                                {broadcastMode === 'role' ? (
                                    <div>
                                        <label className="font-bold opacity-75 block mb-1">Target Audience</label>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                            {[
                                                { id: 'ALL', label: 'All Users' },
                                                { id: 'buyer', label: 'All Buyers' },
                                                { id: 'seller', label: 'All Sellers' },
                                                { id: 'mediator', label: 'All Mediators' },
                                            ].map((opt) => (
                                                <button
                                                    key={opt.id}
                                                    type="button"
                                                    onClick={() => setBroadcastRole(opt.id)}
                                                    className={`py-2 px-3 rounded-xl border font-bold cursor-pointer ${broadcastRole === opt.id ? 'bg-teal-600 text-white border-teal-600' : subBg
                                                        }`}
                                                >
                                                    {opt.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                ) : (
                                    <div>
                                        <label className="font-bold opacity-75 block mb-1">User 10-Digit Mobile Number</label>
                                        <input
                                            required
                                            type="tel"
                                            maxLength={10}
                                            value={broadcastTargetPhone}
                                            onChange={(e) => setBroadcastTargetPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                            placeholder="Enter 10-digit mobile"
                                            className={`w-full border rounded-xl px-3.5 py-2.5 text-sm font-mono ${inputCls}`}
                                        />
                                    </div>
                                )}

                                <div>
                                    <label className="font-bold opacity-75 block mb-1">Alert Style / Priority</label>
                                    <div className="grid grid-cols-3 gap-2">
                                        {[
                                            { id: 'info', label: 'Teal Official', activeCls: 'bg-teal-600 text-white border-teal-600' },
                                            { id: 'warning', label: 'Amber Advisory', activeCls: 'bg-amber-600 text-white border-amber-600' },
                                            { id: 'urgent', label: 'Red Urgent', activeCls: 'bg-rose-600 text-white border-rose-600' },
                                        ].map((p) => (
                                            <button
                                                key={p.id}
                                                type="button"
                                                onClick={() => setBroadcastPriority(p.id)}
                                                className={`py-2 px-2.5 rounded-xl border font-bold cursor-pointer ${broadcastPriority === p.id ? p.activeCls : subBg
                                                    }`}
                                            >
                                                {p.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div>
                                    <label className="font-bold opacity-75 block mb-1">Notice Title</label>
                                    <input
                                        required
                                        type="text"
                                        value={broadcastTitle}
                                        onChange={(e) => setBroadcastTitle(e.target.value)}
                                        placeholder="e.g., Peak Season Hatchery Verification Update"
                                        className={`w-full border rounded-xl px-3.5 py-2.5 text-sm ${inputCls}`}
                                    />
                                </div>

                                <div>
                                    <label className="font-bold opacity-75 block mb-1">Message (English / Telugu)</label>
                                    <textarea
                                        required
                                        rows={4}
                                        value={broadcastMsg}
                                        onChange={(e) => setBroadcastMsg(e.target.value)}
                                        placeholder="Write your announcement in English or Telugu..."
                                        className={`w-full border rounded-xl px-3.5 py-2.5 text-sm ${inputCls}`}
                                    />
                                </div>

                                {broadcastMode === 'role' ? (
                                    <label className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer ${subBg}`}>
                                        <input
                                            type="checkbox"
                                            checked={broadcastPinBanner}
                                            onChange={(e) => setBroadcastPinBanner(e.target.checked)}
                                            className="w-4 h-4 accent-teal-600 rounded"
                                        />
                                        <span className="text-xs font-bold">
                                            Also display as a pinned Top Announcement Banner on user portals
                                        </span>
                                    </label>
                                ) : (
                                    <label className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer ${subBg}`}>
                                        <input
                                            type="checkbox"
                                            checked={broadcastPinUserAlert}
                                            onChange={(e) => setBroadcastPinUserAlert(e.target.checked)}
                                            className="w-4 h-4 accent-teal-600 rounded"
                                        />
                                        <span className="text-xs font-bold">
                                            Also show as a pinned Direct Alert Banner at the top of this user&apos;s Dashboard
                                        </span>
                                    </label>
                                )}

                                <button
                                    type="submit"
                                    disabled={sendingBroadcast}
                                    className="bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-extrabold px-5 py-3 rounded-xl inline-flex items-center gap-2 cursor-pointer"
                                >
                                    <Send className="w-4 h-4" /> {sendingBroadcast ? 'Sending...' : (broadcastMode === 'single' ? 'Send Direct Notification' : 'Send Broadcast & Pin Banner')}
                                </button>
                            </div>
                        </form>

                        {/* Right Column: Live Top Banner Control + Recent Admin Broadcasts */}
                        <div className="lg:col-span-2 space-y-4">
                            <div className={`rounded-2xl p-4 sm:p-5 border shadow-xs space-y-3 ${cardBg}`}>
                                <div className="flex items-center justify-between gap-2">
                                    <h4 className="font-extrabold text-sm flex items-center gap-1.5">
                                        <Megaphone className="w-4 h-4 text-teal-500" /> Live Top Portal Banner
                                    </h4>
                                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${kvStore.admin_broadcast?.active ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/15 opacity-60'
                                        }`}>
                                        {kvStore.admin_broadcast?.active ? 'LIVE' : 'OFF'}
                                    </span>
                                </div>

                                {kvStore.admin_broadcast?.active ? (
                                    <div className="space-y-3">
                                        <div className={`rounded-xl p-3.5 border text-xs space-y-1 ${kvStore.admin_broadcast.priority === 'urgent'
                                                ? 'bg-rose-500/10 border-rose-500/40'
                                                : kvStore.admin_broadcast.priority === 'warning'
                                                    ? 'bg-amber-500/10 border-amber-500/40'
                                                    : 'bg-teal-500/10 border-teal-500/40'
                                            }`}>
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-extrabold">{kvStore.admin_broadcast.title}</span>
                                                <span className="text-[10px] font-bold uppercase opacity-75">
                                                    {kvStore.admin_broadcast.targetRole === 'ALL' ? 'All Portals' : kvStore.admin_broadcast.targetRole}
                                                </span>
                                            </div>
                                            <p className="opacity-85 leading-relaxed">{kvStore.admin_broadcast.message}</p>
                                            <p className="text-[10px] opacity-60">{kvStore.admin_broadcast.createdAt}</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleClearBanner}
                                            disabled={sendingBroadcast}
                                            className="w-full py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" /> Remove Top Banner from Portals
                                        </button>
                                    </div>
                                ) : (
                                    <p className="text-xs opacity-60 py-2">
                                        No active top banner right now. Send a broadcast with &quot;Top Announcement Banner&quot; checked to pin a live notice across portals.
                                    </p>
                                )}
                            </div>

                            {/* Live Direct User Dashboard Alerts */}
                            <div className={`rounded-2xl p-4 sm:p-5 border shadow-xs space-y-2.5 ${cardBg}`}>
                                <div className="flex items-center justify-between gap-2">
                                    <h4 className="font-extrabold text-sm flex items-center gap-1.5">
                                        <ShieldAlert className="w-4 h-4 text-amber-500" /> Active Direct User Alerts
                                    </h4>
                                    <span className="text-[10px] font-bold opacity-60">
                                        {(Array.isArray(kvStore.admin_user_alerts) ? kvStore.admin_user_alerts.filter(a => a.active !== false) : []).length} live
                                    </span>
                                </div>
                                {(() => {
                                    const activeUserAlerts = (Array.isArray(kvStore.admin_user_alerts) ? kvStore.admin_user_alerts : []).filter((a) => a.active !== false);
                                    if (activeUserAlerts.length === 0) {
                                        return <p className="text-xs opacity-60">No active direct user dashboard alerts. Switch to &quot;Direct User Notification&quot; to pin an alert on a specific user&apos;s dashboard.</p>;
                                    }
                                    return (
                                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                                            {activeUserAlerts.map((a) => (
                                                <div key={a.id} className={`p-2.5 rounded-xl border text-xs space-y-1 ${subBg}`}>
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <span className="text-[10px] font-mono font-black text-teal-500 block">+91 {a.targetPhone}</span>
                                                            <span className="font-bold block truncate">{a.title}</span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteUserAlert(a.id)}
                                                            disabled={sendingBroadcast}
                                                            className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 shrink-0 cursor-pointer"
                                                            title="Delete this user dashboard alert"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                    <p className="opacity-80 line-clamp-2">{a.message}</p>
                                                    <p className="text-[10px] opacity-55">{a.createdAt}</p>
                                                </div>
                                            ))}
                                        </div>
                                    );
                                })()}
                            </div>

                            {/* Recent Admin Announcements (with 1-Click Delete) */}
                            <div className={`rounded-2xl p-4 sm:p-5 border shadow-xs space-y-2.5 ${cardBg}`}>
                                <h4 className="font-extrabold text-sm">Recent Admin Announcements</h4>
                                {(() => {
                                    const allNotifs = Array.isArray(kvStore.notifications) ? kvStore.notifications : [];
                                    const seenKeys = new Set();
                                    const recentAdmin = [];
                                    for (const n of allNotifs) {
                                        if (String(n.id || '').startsWith('ADMIN-')) {
                                            const k = `${n.title}|${n.createdAt || n.time || ''}`;
                                            if (!seenKeys.has(k)) {
                                                seenKeys.add(k);
                                                recentAdmin.push(n);
                                            }
                                            if (recentAdmin.length >= 10) break;
                                        }
                                    }
                                    if (recentAdmin.length === 0) {
                                        return <p className="text-xs opacity-60">No admin broadcasts sent yet.</p>;
                                    }
                                    return (
                                        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                                            {recentAdmin.map((n) => (
                                                <div key={n.id} className={`p-2.5 rounded-xl border text-xs space-y-1 ${subBg}`}>
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <span className="font-bold block truncate">{n.title}</span>
                                                            <span className="text-[10px] opacity-60 block">{n.createdAt || n.time || ''}</span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteAnnouncement(n)}
                                                            disabled={sendingBroadcast}
                                                            className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 shrink-0 cursor-pointer"
                                                            title="Delete announcement"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                    <p className="opacity-75 line-clamp-2">{n.message}</p>
                                                </div>
                                            ))}
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>
                    </div>
                )}

                {/* ================================================================
            TAB 9: 2-TIER SUPPORT TICKETS & 3-DAY PHONE ESCALATION CONTROL
           ================================================================ */}

                {activeTab === 'support' && (() => {
                    const ESC_MS = 3 * 24 * 60 * 60 * 1000;
                    const allTickets = Array.isArray(kvStore.support_tickets) ? kvStore.support_tickets : [];
                    const escalatedTickets = allTickets.filter((t) => t.status !== 'RESOLVED' && (Date.now() - Number(t.createdAt || 0)) >= ESC_MS);
                    const openTickets = allTickets.filter((t) => t.status !== 'RESOLVED');
                    const resolvedTickets = allTickets.filter((t) => t.status === 'RESOLVED');
                    const rawVisibleTickets =
                        supportFilter === 'ESCALATED'
                            ? escalatedTickets
                            : supportFilter === 'OPEN'
                                ? openTickets
                                : supportFilter === 'RESOLVED'
                                    ? resolvedTickets
                                    : allTickets;
                    const visibleTickets = [...rawVisibleTickets].sort((a, b) => {
                        if (supportSort === 'oldest') return Number(a.createdAt || 0) - Number(b.createdAt || 0);
                        if (supportSort === 'open_first') {
                            const aRes = a.status === 'RESOLVED' ? 1 : 0;
                            const bRes = b.status === 'RESOLVED' ? 1 : 0;
                            if (aRes !== bRes) return aRes - bRes;
                            return Number(a.createdAt || 0) - Number(b.createdAt || 0);
                        }
                        return Number(b.createdAt || 0) - Number(a.createdAt || 0);
                    });
                    const kycModeOn = Boolean(kvStore.support_config?.publicPhoneKycMode);

                    return (
                        <div className="space-y-4">
                            <div className={`rounded-2xl p-4 sm:p-5 border flex flex-wrap items-center justify-between gap-3 ${cardBg}`}>
                                <div>
                                    <h2 className="text-sm sm:text-base font-extrabold flex items-center gap-2">
                                        <PhoneCall className="w-4 h-4 text-teal-500" /> Support Desk &amp; 3-Day Phone Escalation
                                    </h2>
                                    <p className="text-xs opacity-70 mt-0.5">
                                        Official Email: <strong className="font-mono">aquamark.support@gmail.com</strong> • Escalation Phone (unlocks after 72h if unresolved): <strong className="font-mono">+91 9491529224</strong>
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    disabled={updatingSupport}
                                    onClick={handleTogglePublicPhoneKycMode}
                                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 ${kycModeOn
                                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-600'
                                            : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-600'
                                        }`}
                                >
                                    {kycModeOn ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                    {kycModeOn ? 'Public Phone (KYC Mode): ON' : 'Public Phone: HIDDEN (3-Day Rule Active)'}
                                </button>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap gap-2">
                                    {[
                                        { id: 'ALL', label: `All (${allTickets.length})` },
                                        { id: 'ESCALATED', label: `Escalated >3d (${escalatedTickets.length})` },
                                        { id: 'OPEN', label: `Open (${openTickets.length})` },
                                        { id: 'RESOLVED', label: `Resolved (${resolvedTickets.length})` },
                                    ].map((f) => (
                                        <button
                                            key={f.id}
                                            type="button"
                                            onClick={() => setSupportFilter(f.id)}
                                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${supportFilter === f.id ? 'bg-teal-600 text-white border-teal-600' : `${cardBg} opacity-80 hover:opacity-100`
                                                }`}
                                        >
                                            {f.label}
                                        </button>
                                    ))}
                                </div>
                                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs ${subBg}`}>
                                    <ArrowUpDown className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                                    <select
                                        value={supportSort}
                                        onChange={(e) => setSupportSort(e.target.value)}
                                        className="bg-transparent font-bold text-xs outline-none cursor-pointer"
                                        aria-label="Sort Support Tickets"
                                    >
                                        <option value="newest" className="text-slate-900">Sort: Newest First</option>
                                        <option value="oldest" className="text-slate-900">Sort: Oldest First</option>
                                        <option value="open_first" className="text-slate-900">Sort: Open / Escalated First</option>
                                    </select>
                                </div>
                            </div>

                            {visibleTickets.length === 0 ? (
                                <div className={`rounded-2xl p-8 border text-center text-xs opacity-70 ${cardBg}`}>
                                    No support tickets in this view.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                    {visibleTickets.map((tk) => {
                                        const isResolved = tk.status === 'RESOLVED';
                                        const ageHrs = Math.floor((Date.now() - Number(tk.createdAt || 0)) / (60 * 60 * 1000));
                                        const isEscalated = !isResolved && ageHrs >= 72;
                                        return (
                                            <div key={tk.id} className={`rounded-2xl p-4 border space-y-2.5 ${cardBg}`}>
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="font-mono font-extrabold text-xs text-teal-600">{tk.id}</span>
                                                            <span className="text-xs font-bold">{tk.category}</span>
                                                            <span
                                                                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${isResolved
                                                                        ? 'bg-emerald-500/15 text-emerald-500'
                                                                        : isEscalated
                                                                            ? 'bg-rose-500/15 text-rose-500'
                                                                            : 'bg-amber-500/15 text-amber-500'
                                                                    }`}
                                                            >
                                                                {isResolved ? 'RESOLVED' : isEscalated ? `ESCALATED (${Math.floor(ageHrs / 24)}d)` : `OPEN (${ageHrs}h ago)`}
                                                            </span>
                                                        </div>
                                                        <p className="text-[11px] opacity-75 mt-1">
                                                            {tk.userName} ({tk.userRole}) • +91 {tk.userPhone}{tk.userEmail ? ` • ${tk.userEmail}` : ''}
                                                        </p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        disabled={updatingSupport}
                                                        onClick={() => handleDeleteSupportTicket(tk.id)}
                                                        className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 cursor-pointer"
                                                        title="Delete ticket"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>

                                                {tk.bookingId && (
                                                    <div className="text-[11px] font-mono opacity-80">Booking ID: <strong>{tk.bookingId}</strong></div>
                                                )}
                                                <p className="text-xs opacity-90 whitespace-pre-line">{tk.message}</p>

                                                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-500/15">
                                                    {!isResolved ? (
                                                        <button
                                                            type="button"
                                                            disabled={updatingSupport}
                                                            onClick={() => handleToggleTicketStatus(tk.id, 'RESOLVED')}
                                                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                                                        >
                                                            <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            disabled={updatingSupport}
                                                            onClick={() => handleToggleTicketStatus(tk.id, 'OPEN')}
                                                            className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-600 border border-amber-500/30 text-xs font-bold cursor-pointer"
                                                        >
                                                            Reopen Ticket
                                                        </button>
                                                    )}
                                                    {tk.userEmail && (
                                                        <a
                                                            href={`mailto:${tk.userEmail}?subject=${encodeURIComponent(`Re: AquaMark Support [${tk.id}]`)}`}
                                                            className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${subBg}`}
                                                        >
                                                            <Send className="w-3.5 h-3.5 text-teal-600" /> Email User
                                                        </a>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    );
                })()}
            </main>

            {/* ================================================================
          MODAL 1: BOOKING FULL-DETAIL INSPECTOR & DISPUTE RESOLUTION
         ================================================================ */}
            {selectedBooking && (
                <div data-aqm-modal="true" className="fixed inset-0 overscroll-contain bg-slate-950/75 backdrop-blur-xs z-[60] flex items-center justify-center p-3 sm:p-4">
                    <div className={`rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border space-y-4 max-h-[88vh] overflow-y-auto overscroll-contain ${cardBg}`}>
                        <div className="flex items-start justify-between gap-2 border-b border-slate-500/20 pb-3">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="font-mono font-black text-teal-500 text-sm">{selectedBooking.bookingId}</span>
                                    <button type="button" onClick={() => copyText(selectedBooking.bookingId, 'Booking ID')} className="opacity-70 hover:opacity-100 cursor-pointer"><Copy className="w-3.5 h-3.5" /></button>
                                </div>
                                <p className="text-[11px] opacity-65">{selectedBooking.date} • {selectedBooking.time}</p>
                            </div>
                            <button type="button" onClick={() => setSelectedBooking(null)} className="opacity-60 hover:opacity-100 font-bold cursor-pointer p-1">✕</button>
                        </div>

                        <div className="text-xs space-y-2">
                            <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Status:</span><b className="text-teal-500">{selectedBooking.settlement?.status}</b></div>
                            <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Farmer:</span><b>{selectedBooking.farmerName} (+91 {selectedBooking.farmerPhone})</b></div>
                            <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Hatchery:</span><b>{selectedBooking.batch?.realName} ({selectedBooking.batch?.id})</b></div>
                            <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Quantity + Bonus:</span><b>{(selectedBooking.quantity || 0).toLocaleString('en-IN')} + {(selectedBooking.bonusSeeds || 0).toLocaleString('en-IN')} PL</b></div>
                            <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Packing Slot:</span><b>{selectedBooking.packingDate} ({selectedBooking.packingTimeSlot})</b></div>
                            <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Total Cost:</span><b>₹{(selectedBooking.totalSeedCost || 0).toLocaleString('en-IN')}</b></div>
                            <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Paid Now / Advance:</span><b className="text-emerald-500">₹{(selectedBooking.tokenAdvance || 0).toLocaleString('en-IN')}</b></div>
                            <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Balance at Packing:</span><b className="text-amber-500">₹{(selectedBooking.balanceAtPacking || 0).toLocaleString('en-IN')}</b></div>
                            <div className="flex justify-between py-1 border-b border-slate-500/15"><span>AquaMark 2% Share:</span><b className="text-emerald-500">₹{(selectedBooking.settlement?.platform2Pct || 0).toLocaleString('en-IN')}</b></div>
                            <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Gate-Pass PIN:</span><b className="font-mono">{selectedBooking.gatePassPin} {selectedBooking.gatePassCleared ? '✓ Cleared' : '(Pending)'}</b></div>
                            <div className="py-1">
                                <span className="opacity-70 block">Payment Ref / UTR ({selectedBooking.paymentMode}):</span>
                                <div className="flex items-center justify-between gap-2 mt-1">
                                    <b className="font-mono text-teal-500 break-all">{selectedBooking.paymentId}</b>
                                    <button type="button" onClick={() => copyText(selectedBooking.paymentId, 'UTR')} className={`px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer shrink-0 ${subBg}`}>Copy</button>
                                </div>
                                {selectedBooking.balancePaymentRef && (
                                    <div className="font-mono text-[11px] text-emerald-500 mt-1 break-all">Balance Ref: {selectedBooking.balancePaymentRef}</div>
                                )}
                                {selectedBooking.sellerFeeSettlement && (
                                    <div className="mt-2 p-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 space-y-0.5 text-[11px]">
                                        <div className="font-extrabold text-amber-500 flex items-center justify-between">
                                            <span>✓ Hatchery Paid AquaMark 2% Cancel Fee</span>
                                            <span>+₹{(selectedBooking.sellerFeeSettlement.amountInr || 0).toLocaleString('en-IN')}</span>
                                        </div>
                                        <div className="font-mono text-[10px] opacity-85 break-all">
                                            Fee Payment ID: <b>{selectedBooking.sellerFeeSettlement.paymentId}</b> • {selectedBooking.sellerFeeSettlement.paidAt}
                                        </div>
                                    </div>
                                )}
                                {selectedBooking.refundDetails && (
                                    <div className="mt-2 p-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 space-y-1 text-[11px]">
                                        <div className="font-extrabold text-emerald-500 flex items-center justify-between">
                                            <span>✓ Razorpay Refund Initiated</span>
                                            <span>₹{(selectedBooking.refundDetails.totalRefundedInr || 0).toLocaleString('en-IN')}</span>
                                        </div>
                                        {Array.isArray(selectedBooking.refundDetails.refunds) && selectedBooking.refundDetails.refunds.map((rf, idx) => (
                                            <div key={idx} className="font-mono text-[10px] opacity-85 break-all">
                                                Refund ID: <b>{rf.refundId}</b> ({rf.speedProcessed || rf.status})
                                            </div>
                                        ))}
                                        <div className="text-[10px] opacity-75">
                                            {selectedBooking.refundDetails.refundedAt} {selectedBooking.refundDetails.reason ? `• ${selectedBooking.refundDetails.reason}` : ''}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {renderDirectBannerCollapsible([
                            { key: 'buyer', label: 'Farmer (Buyer)', shortLabel: 'Farmer', phone: selectedBooking.farmerPhone, role: 'buyer', name: selectedBooking.farmerName || 'Farmer' },
                            { key: 'seller', label: 'Hatchery (Seller)', shortLabel: 'Hatchery', phone: selectedBooking.hatcheryOwnerPhone, role: 'seller', name: selectedBooking.batch?.realName || 'Hatchery' },
                            ...(selectedBooking.brokerPhone ? [{ key: 'mediator', label: 'Mediator', shortLabel: 'Mediator', phone: selectedBooking.brokerPhone, role: 'mediator', name: selectedBooking.brokerName || 'Mediator' }] : []),
                        ])}

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-500/20 text-xs">
                            <a href={`tel:+91${selectedBooking.farmerPhone}`} className={`py-2 px-3 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 ${subBg}`}>
                                <PhoneCall className="w-3.5 h-3.5 text-teal-500" /> Call Farmer
                            </a>
                            <button type="button" onClick={() => openWhatsApp(selectedBooking.hatcheryOwnerPhone, `Hello from AquaMark Admin regarding Booking ${selectedBooking.bookingId}.`)} className="bg-green-600 text-white py-2 px-3 rounded-xl font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                                <Send className="w-3.5 h-3.5" /> WhatsApp Hatchery
                            </button>
                            {selectedBooking.packingStatus !== 'CANCELLED' && (
                                <>
                                    {selectedBooking.settlement?.status !== 'BALANCE_CLEARED' && (
                                        <button type="button" onClick={() => handleAdminMarkSettled(selectedBooking)} className="col-span-2 bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-3 rounded-xl font-bold cursor-pointer">
                                            Mark 100% Cleared
                                        </button>
                                    )}
                                    <button type="button" onClick={() => openAdminCancelModal(selectedBooking, 'refund')} className="bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-500 py-2 px-3 rounded-xl font-bold cursor-pointer">
                                        Cancel & Refund
                                    </button>
                                    <button type="button" onClick={() => openAdminCancelModal(selectedBooking, 'no_refund')} className="bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-500 py-2 px-3 rounded-xl font-bold cursor-pointer">
                                        Cancel Without Refund
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ================================================================
          MODAL 2: HATCHERY & BATCH FULL-DETAIL INSPECTOR
         ================================================================ */}
            {selectedBatch && (() => {
                const prof = hatcheryProfilesMap[selectedBatch.ownerPhone] || {};
                const batchBks = bookingsList.filter((b) => b.batch?.id === selectedBatch.id && b.packingStatus !== 'CANCELLED');
                const batchGmv = batchBks.reduce((s, b) => s + (Number(b.totalSeedCost) || 0), 0);
                return (
                    <div data-aqm-modal="true" className="fixed inset-0 overscroll-contain bg-slate-950/75 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
                        <div className={`rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border space-y-4 max-h-[88vh] overflow-y-auto overscroll-contain ${cardBg}`}>
                            <div className="flex items-start justify-between gap-2 border-b border-slate-500/20 pb-3">
                                <div>
                                    <span className="font-mono text-xs font-bold text-teal-500">{selectedBatch.id}</span>
                                    <h3 className="font-extrabold text-base">{selectedBatch.realName || selectedBatch.hatcheryCode}</h3>
                                </div>
                                <button type="button" onClick={() => setSelectedBatch(null)} className="opacity-60 hover:opacity-100 font-bold cursor-pointer p-1">✕</button>
                            </div>

                            <div className="text-xs space-y-2">
                                <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Owner Mobile:</span><b className="font-mono">+91 {selectedBatch.ownerPhone}</b></div>
                                <div className="flex justify-between py-1 border-b border-slate-500/15"><span>CAA License:</span><b className="font-mono">{selectedBatch.caaLicense || prof.caaLicense || '-'}</b></div>
                                <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Coastal Zone:</span><b>{selectedBatch.zone}</b></div>
                                <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Species / Stage:</span><b>{selectedBatch.species} ({selectedBatch.plStage})</b></div>
                                <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Rate / Bonus / Salinity:</span><b>₹{selectedBatch.pricePer1000} • +{selectedBatch.bonusPercent}% • {selectedBatch.salinity} PPT</b></div>
                                <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Available Stock:</span><b>{(selectedBatch.availableStock || 0).toLocaleString('en-IN')} PL</b></div>
                                <div className="flex justify-between py-1 border-b border-slate-500/15">
                                    <span>Batch Orders / GMV:</span>
                                    <b className="text-emerald-500">{batchBks.length} Orders • ₹{batchGmv.toLocaleString('en-IN')}</b>
                                </div>
                                {(() => {
                                    const allHatcheryBks = bookingsList.filter((b) =>
                                        (selectedBatch.ownerPhone && b.hatcheryOwnerPhone === selectedBatch.ownerPhone) || b.batch?.id === selectedBatch.id
                                    );
                                    const activeHBks = allHatcheryBks.filter((b) => b.packingStatus !== 'CANCELLED' && b.settlement?.status !== 'CANCELLED_REFUNDED' && b.settlement?.status !== 'CANCELLED_NON_REFUNDABLE');
                                    const hGmv = activeHBks.reduce((s, b) => s + (Number(b.totalSeedCost) || 0), 0);
                                    const hShare = activeHBks.reduce((s, b) => s + (Number(b.settlement?.platform2Pct) || Math.round((Number(b.totalSeedCost) || 0) * 0.02)), 0);
                                    const hRefunded = allHatcheryBks
                                        .filter((b) => b.settlement?.status === 'CANCELLED_REFUNDED' || b.refundDetails)
                                        .reduce((s, b) => s + (Number(b.refundDetails?.totalRefundedInr) || Number(b.tokenAdvance) || 0), 0);
                                    return (
                                        <div className={`mt-2 rounded-xl border overflow-hidden ${subBg}`}>
                                            <button
                                                type="button"
                                                onClick={() => setShowBatchTxList((v) => !v)}
                                                className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-teal-500/5 transition cursor-pointer"
                                            >
                                                <span className="font-extrabold flex items-center gap-1.5 min-w-0">
                                                    <Wallet className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                                    <span className="truncate">Hatchery Transactions ({allHatcheryBks.length})</span>
                                                    <span className="text-[10px] font-bold text-emerald-500 shrink-0">2%: ₹{hShare.toLocaleString('en-IN')}</span>
                                                </span>
                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold opacity-70 shrink-0">
                                                    {showBatchTxList ? 'Hide' : 'View'}
                                                    <ChevronRight className={`w-3.5 h-3.5 transition-transform duration-200 ${showBatchTxList ? 'rotate-90' : ''}`} />
                                                </span>
                                            </button>
                                            {showBatchTxList && (
                                                <div className="p-3 pt-2 border-t border-slate-500/20 space-y-2">
                                                    <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                                                        <div className="p-1.5 rounded-lg border border-slate-500/20">
                                                            <div className="opacity-65">Total GMV</div>
                                                            <div className="font-black text-emerald-500">₹{hGmv.toLocaleString('en-IN')}</div>
                                                        </div>
                                                        <div className="p-1.5 rounded-lg border border-slate-500/20">
                                                            <div className="opacity-65">AquaMark 2%</div>
                                                            <div className="font-black text-teal-500">₹{hShare.toLocaleString('en-IN')}</div>
                                                        </div>
                                                        <div className="p-1.5 rounded-lg border border-slate-500/20">
                                                            <div className="opacity-65">Refunded</div>
                                                            <div className="font-black text-rose-500">₹{hRefunded.toLocaleString('en-IN')}</div>
                                                        </div>
                                                    </div>
                                                    {allHatcheryBks.length === 0 ? (
                                                        <p className="text-[11px] opacity-65 text-center py-2">No transactions yet for this hatchery.</p>
                                                    ) : (
                                                        <div className="max-h-52 overflow-y-auto overscroll-contain space-y-1.5 pr-0.5">
                                                            {allHatcheryBks.map((bk) => {
                                                                const isRef = bk.settlement?.status === 'CANCELLED_REFUNDED' || Boolean(bk.refundDetails);
                                                                const isCan = bk.packingStatus === 'CANCELLED' || bk.settlement?.status === 'CANCELLED_NON_REFUNDABLE' || isRef;
                                                                const sh = isCan ? 0 : (Number(bk.settlement?.platform2Pct) || Math.round((Number(bk.totalSeedCost) || 0) * 0.02));
                                                                return (
                                                                    <div
                                                                        key={bk.bookingId}
                                                                        onClick={() => setSelectedBooking(bk)}
                                                                        className={`p-2 rounded-lg border flex items-center justify-between gap-2 text-[11px] cursor-pointer transition ${isRef ? 'border-rose-500/30 bg-rose-500/5 hover:border-rose-500' : 'border-slate-500/20 hover:border-teal-500'
                                                                            }`}
                                                                    >
                                                                        <div className="min-w-0">
                                                                            <div className="font-mono font-extrabold text-teal-500 truncate">{bk.bookingId} <span className="opacity-65 font-sans font-normal">• {bk.date}</span></div>
                                                                            <div className="font-bold truncate">{bk.farmerName} • {(bk.quantity || 0).toLocaleString('en-IN')} PL</div>
                                                                            <div className="text-[10px] opacity-70">{isRef ? `Refunded ₹${(Number(bk.refundDetails?.totalRefundedInr) || Number(bk.tokenAdvance) || 0).toLocaleString('en-IN')}` : (bk.settlement?.status || 'ADVANCE_PAID')}</div>
                                                                        </div>
                                                                        <div className="text-right shrink-0 flex items-center gap-1">
                                                                            <div>
                                                                                <div className={`font-black ${isRef ? 'text-rose-500' : 'text-emerald-500'}`}>
                                                                                    {isRef ? `-₹${(Number(bk.refundDetails?.totalRefundedInr) || Number(bk.tokenAdvance) || 0).toLocaleString('en-IN')}` : `₹${(Number(bk.totalSeedCost) || 0).toLocaleString('en-IN')}`}
                                                                                </div>
                                                                                {!isCan && <div className="text-[9px] text-teal-500 font-bold">2%: ₹{sh.toLocaleString('en-IN')}</div>}
                                                                            </div>
                                                                            <ChevronRight className="w-3.5 h-3.5 opacity-50" />
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => setSelectedHatcheryStatement({
                                                            phone: selectedBatch.ownerPhone,
                                                            name: selectedBatch.realName || selectedBatch.hatcheryCode || 'Hatchery',
                                                            zone: selectedBatch.zone || prof.zone || '-',
                                                        })}
                                                        className="w-full py-1.5 rounded-lg border border-teal-500/35 text-teal-500 font-bold text-[11px] hover:bg-teal-500/10 cursor-pointer"
                                                    >
                                                        Open Full Hatchery Statement View
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}
                                {prof.bankDetails?.upiId && (
                                    <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Hatchery UPI:</span><b className="font-mono text-teal-500">{prof.bankDetails.upiId}</b></div>
                                )}
                                {(selectedBatch.googleMapsLink || prof.googleMapsLink) && (
                                    <a href={selectedBatch.googleMapsLink || prof.googleMapsLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-emerald-500 font-bold hover:underline pt-1">
                                        <MapPin className="w-3.5 h-3.5" /> Open Hatchery Google Maps <ExternalLink className="w-3 h-3" />
                                    </a>
                                )}
                            </div>

                            {renderDirectBannerCollapsible([
                                { key: 'seller', label: 'Hatchery Owner', shortLabel: 'Hatchery', phone: selectedBatch.ownerPhone, role: 'seller', name: selectedBatch.realName || selectedBatch.hatcheryCode || 'Hatchery Owner' },
                            ])}

                            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-500/20 text-xs">
                                <button type="button" onClick={() => openWhatsApp(selectedBatch.ownerPhone, `Hello ${selectedBatch.realName}, AquaMark Admin here.`)} className="bg-green-600 text-white py-2 px-3 rounded-xl font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                                    <Send className="w-3.5 h-3.5" /> WhatsApp Owner
                                </button>
                                <button type="button" onClick={() => handleTogglePauseBatch(selectedBatch)} className="bg-amber-500/15 border border-amber-500/30 text-amber-500 py-2 px-3 rounded-xl font-bold cursor-pointer">
                                    {selectedBatch.paused ? 'Resume Live' : 'Pause Batch'}
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ================================================================
          MODAL 3: USER FULL-DETAIL INSPECTOR & PASSWORD MANAGEMENT
         ================================================================ */}
            {selectedUser && (() => {
                const cleanPh = String(selectedUser.phone || '').replace(/^(buyer|seller|mediator)_/, '').replace(/_(buyer|seller|mediator)$/, '');
                const userBks = bookingsList.filter(
                    (b) => b.farmerPhone === cleanPh || b.hatcheryOwnerPhone === cleanPh || b.brokerPhone === cleanPh
                );
                const totalVol = userBks.filter((b) => b.packingStatus !== 'CANCELLED').reduce((s, b) => s + (Number(b.totalSeedCost) || 0), 0);
                const isHashed = String(selectedUser.password || '').startsWith('pbkdf2_v1$');
                const liveMatch = liveVisitors.find(
                    (v) => String(v.phone || '').replace(/\D/g, '').slice(-10) === cleanPh && v.role === selectedUser.role
                );
                return (
                    <div data-aqm-modal="true" className="fixed inset-0 overscroll-contain bg-slate-950/75 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
                        <div className={`rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border space-y-4 max-h-[90vh] overflow-y-auto overscroll-contain ${cardBg}`}>
                            <div className="flex items-start justify-between gap-2 border-b border-slate-500/20 pb-3">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className={`uppercase text-[10px] font-extrabold px-2 py-0.5 rounded-full ${selectedUser.role === 'seller'
                                                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                                                : selectedUser.role === 'mediator'
                                                    ? 'bg-indigo-500/15 text-indigo-500'
                                                    : 'bg-emerald-500/15 text-emerald-500'
                                            }`}>{selectedUser.role}</span>
                                        {liveMatch && (
                                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 inline-flex items-center gap-1">
                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> LIVE NOW
                                            </span>
                                        )}
                                    </div>
                                    <h3 className="font-extrabold text-base">{selectedUser.name || 'Unnamed User'}</h3>
                                </div>
                                <button type="button" onClick={() => setSelectedUser(null)} className="opacity-60 hover:opacity-100 font-bold cursor-pointer p-1">✕</button>
                            </div>

                            <div className="text-xs space-y-2">
                                <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Mobile:</span><b className="font-mono">+91 {cleanPh}</b></div>
                                {selectedUser.role === 'seller' && (() => {
                                    const hProf = getSellerHatcheryProfile(selectedUser);
                                    return (
                                        <>
                                            <div className="flex justify-between gap-2 py-1 border-b border-slate-500/15">
                                                <span>Hatchery Name:</span>
                                                <b className={`text-right ${hProf?.realName ? 'text-teal-500' : 'opacity-60'}`}>
                                                    {hProf?.realName || 'Not Registered Yet'}
                                                </b>
                                            </div>
                                            {hProf?.zone && (
                                                <div className="flex justify-between gap-2 py-1 border-b border-slate-500/15">
                                                    <span>Coastal Zone:</span>
                                                    <b className="text-right">{hProf.zone}</b>
                                                </div>
                                            )}
                                            {hProf?.caaLicense && (
                                                <div className="flex justify-between gap-2 py-1 border-b border-slate-500/15">
                                                    <span>CAA License:</span>
                                                    <b className="font-mono text-right">{hProf.caaLicense}</b>
                                                </div>
                                            )}
                                        </>
                                    );
                                })()}
                                <div className="flex justify-between py-1 border-b border-slate-500/15">
                                    <span>Password Security:</span>
                                    <b className={isHashed ? 'text-emerald-500' : 'text-amber-500'}>
                                        {isHashed ? '🔒 PBKDF2-SHA256 Encrypted' : '⚠️ Legacy Unhashed'}
                                    </b>
                                </div>
                                {!isHashed && selectedUser.password && (
                                    <div className="flex items-center justify-between py-1.5 px-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25">
                                        <span className="font-bold text-amber-500">Legacy Password:</span>
                                        <div className="flex items-center gap-2">
                                            <code className="font-mono font-extrabold text-xs">
                                                {revealLegacyPass ? selectedUser.password : '••••••••'}
                                            </code>
                                            <button
                                                type="button"
                                                onClick={() => setRevealLegacyPass((v) => !v)}
                                                className="opacity-75 hover:opacity-100 cursor-pointer"
                                                title={revealLegacyPass ? 'Hide' : 'Show'}
                                            >
                                                {revealLegacyPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                            </button>
                                        </div>
                                    </div>
                                )}
                                {(() => {
                                    const userEmail = (kvStore?.user_emails && typeof kvStore.user_emails === 'object') ? kvStore.user_emails[selectedUser.rawKey || selectedUser.phone] : '';
                                    const createdInfo = getUserCreatedIso(selectedUser);
                                    return (
                                        <>
                                            {userEmail && (
                                                <div className="flex justify-between gap-2 py-1 border-b border-slate-500/15">
                                                    <span>Email:</span>
                                                    <b className="font-mono truncate max-w-[210px]" title={userEmail}>{userEmail}</b>
                                                </div>
                                            )}
                                            <div className="flex justify-between gap-2 py-1 border-b border-slate-500/15">
                                                <span>Account Created:</span>
                                                <b className="text-right">
                                                    {createdInfo.iso
                                                        ? `${new Date(createdInfo.iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}${!createdInfo.exact ? ' (est.)' : ''}`
                                                        : '-'}
                                                </b>
                                            </div>
                                        </>
                                    );
                                })()}
                                <div className="flex justify-between py-1 border-b border-slate-500/15"><span>Related Bookings:</span><b>{userBks.length} Orders (₹{totalVol.toLocaleString('en-IN')})</b></div>
                                <div className="flex justify-between py-1"><span>Last Login:</span><b>{selectedUser.last_login ? new Date(selectedUser.last_login).toLocaleString('en-IN') : '-'}</b></div>
                            </div>

                            {/* Direct Pinned Top Banner for This User (Collapsible) */}
                            {renderDirectBannerCollapsible([
                                { key: selectedUser.role || 'user', label: selectedUser.name || 'User', shortLabel: 'User', phone: selectedUser.phone, role: selectedUser.role || 'ALL', name: selectedUser.name || 'User' },
                            ])}

                            {/* Admin Reset Password Box (Secure PBKDF2-SHA256) */}
                            <div className={`rounded-xl p-3 border space-y-2.5 text-xs ${subBg}`}>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-extrabold flex items-center gap-1.5">
                                        <KeyRound className="w-3.5 h-3.5 text-teal-500" /> Admin Password Reset
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const rnd = `AQM${Math.floor(1000 + Math.random() * 9000)}`;
                                            setResetPassInput(rnd);
                                            setShowResetPassInput(true);
                                        }}
                                        className="text-[10px] font-bold text-teal-500 hover:underline cursor-pointer"
                                    >
                                        Generate Random
                                    </button>
                                </div>
                                <p className="text-[11px] opacity-70 leading-relaxed">
                                    {isHashed
                                        ? 'Passwords are one-way encrypted (PBKDF2-SHA256) for user privacy and cannot be decoded. Set a new temporary password below if the user needs help logging in.'
                                        : 'Set a new password below to upgrade this legacy account to PBKDF2-SHA256 encryption.'}
                                </p>
                                <div className="flex items-center gap-2">
                                    <div className="relative flex-1">
                                        <input
                                            type={showResetPassInput ? 'text' : 'password'}
                                            value={resetPassInput}
                                            onChange={(e) => setResetPassInput(e.target.value)}
                                            placeholder="New password (min 6 chars)"
                                            className={`w-full rounded-lg border px-2.5 py-1.5 pr-8 text-xs font-mono ${cardBg}`}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowResetPassInput((v) => !v)}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
                                        >
                                            {showResetPassInput ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                        </button>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={resettingPass || resetPassInput.trim().length < 6}
                                        onClick={() => handleAdminResetUserPassword(selectedUser)}
                                        className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-45 text-white font-bold text-xs cursor-pointer shrink-0"
                                    >
                                        {resettingPass ? 'Saving...' : 'Set'}
                                    </button>
                                </div>
                                {lastIssuedPass && (
                                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 text-[11px]">
                                        <span>New Password: <b className="font-mono">{lastIssuedPass}</b></span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                navigator.clipboard?.writeText(lastIssuedPass);
                                                flash('Temporary password copied!');
                                            }}
                                            className="inline-flex items-center gap-1 font-bold underline cursor-pointer"
                                        >
                                            <Copy className="w-3 h-3" /> Copy
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-500/20 text-xs">
                                <a href={`tel:+91${cleanPh}`} className={`py-2 px-3 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 ${subBg}`}>
                                    <PhoneCall className="w-3.5 h-3.5 text-teal-500" /> Call User
                                </a>
                                <button type="button" onClick={() => openWhatsApp(cleanPh, lastIssuedPass ? `Hello ${selectedUser.name}, your temporary AquaMark password is: ${lastIssuedPass} (please change it after login).` : `Hello ${selectedUser.name}, AquaMark Support here.`)} className="bg-green-600 text-white py-2 px-3 rounded-xl font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                                    <Send className="w-3.5 h-3.5" /> WhatsApp
                                </button>
                                {liveMatch && (
                                    <button
                                        type="button"
                                        onClick={(e) => handleForceLogoutVisitor(liveMatch, e)}
                                        className="col-span-2 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-500 py-2 px-3 rounded-xl font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <LogOut className="w-3.5 h-3.5" /> Force Logout Active Session
                                    </button>
                                )}
                                <button type="button" onClick={() => handleDeleteUser(selectedUser)} className="col-span-2 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-500 py-2 px-3 rounded-xl font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                                    <Trash2 className="w-3.5 h-3.5" /> Remove Account
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ================================================================
          MODAL 4: LIVE VISITOR FULL-DETAIL INSPECTOR (DEVICE + NETWORK + FORCE LOGOUT)
         ================================================================ */}
            {selectedLiveVisitor && (() => {
                const liveFresh = liveVisitors.find((v) => v.sessionKey === selectedLiveVisitor.sessionKey);
                const v = liveFresh || selectedLiveVisitor;
                const isStillOnline = Boolean(liveFresh);
                const cleanPh = String(v.phone || '').replace(/\D/g, '').slice(-10);
                const matchedAccount = v.isLoggedIn
                    ? usersList.find((u) => String(u.phone || '').replace(/^(buyer|seller|mediator)_/, '').replace(/_(buyer|seller|mediator)$/, '') === cleanPh && u.role === v.role)
                    : null;

                return (
                    <div data-aqm-modal="true" className="fixed inset-0 overscroll-contain bg-slate-950/75 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4">
                        <div className={`rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border space-y-4 max-h-[90vh] overflow-y-auto overscroll-contain ${cardBg}`}>
                            <div className="flex items-start justify-between gap-2 border-b border-slate-500/20 pb-3">
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${isStillOnline ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'}`}>
                                            <span className={`w-1.5 h-1.5 rounded-full ${isStillOnline ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                                            {isStillOnline ? 'ONLINE NOW' : 'WENT OFFLINE'}
                                        </span>
                                        <span className="uppercase text-[10px] font-extrabold text-teal-500">{v.role || 'guest'}</span>
                                    </div>
                                    <h3 className="font-extrabold text-base mt-1 truncate">{v.name || 'Guest Visitor'}</h3>
                                    <p className="text-[11px] opacity-70 truncate">
                                        {v.isLoggedIn ? `+91 ${cleanPh}${v.email ? ` • ${v.email}` : ''}` : 'Browsing without login (Guest Session)'}
                                    </p>
                                </div>
                                <button type="button" onClick={() => setSelectedLiveVisitor(null)} className="opacity-60 hover:opacity-100 font-bold cursor-pointer p-1">✕</button>
                            </div>

                            {/* Session & Current Page */}
                            <div className={`rounded-xl p-3 border text-xs space-y-1.5 ${subBg}`}>
                                <div className="font-extrabold text-[11px] uppercase tracking-wider opacity-60 mb-1">Live Activity</div>
                                <div className="flex justify-between gap-2"><span className="opacity-70">Current Screen / Tab:</span><b className="text-right text-teal-500">{v.currentView || 'AquaMark'}</b></div>
                                <div className="flex justify-between gap-2"><span className="opacity-70">Online Duration:</span><b className="font-mono text-emerald-500">{formatOnlineDuration(v.onlineSince)}</b></div>
                                <div className="flex justify-between gap-2"><span className="opacity-70">Last Activity:</span><b>{v.lastSeenAt ? new Date(v.lastSeenAt).toLocaleTimeString('en-IN') : '-'}</b></div>
                                <div className="flex justify-between gap-2"><span className="opacity-70">Session ID:</span><b className="font-mono text-[10px] opacity-80">{v.sessionKey}</b></div>
                            </div>

                            {/* Mobile & Hardware Details */}
                            <div className={`rounded-xl p-3 border text-xs space-y-1.5 ${subBg}`}>
                                <div className="font-extrabold text-[11px] uppercase tracking-wider opacity-60 mb-1">Device & Mobile Hardware</div>
                                <div className="flex justify-between gap-2"><span className="opacity-70">Device Type & Model:</span><b className="text-right">{v.deviceType || 'Unknown'} • {v.deviceModel || 'Device'}</b></div>
                                <div className="flex justify-between gap-2"><span className="opacity-70">Operating System:</span><b>{v.os || 'Unknown'}</b></div>
                                <div className="flex justify-between gap-2"><span className="opacity-70">Browser / App Mode:</span><b>{v.browser || 'Browser'} ({v.isApp ? 'Installed App PWA' : 'Web Browser'})</b></div>
                                <div className="flex justify-between gap-2"><span className="opacity-70">Screen Resolution:</span><b className="font-mono">{v.screen || 'Not reported'}</b></div>
                                {(v.ram || v.cores) && (
                                    <div className="flex justify-between gap-2"><span className="opacity-70">Hardware (RAM / CPU):</span><b>{[v.ram, v.cores].filter(Boolean).join(' • ')}</b></div>
                                )}
                                {v.timezone && (
                                    <div className="flex justify-between gap-2"><span className="opacity-70">Timezone:</span><b>{v.timezone}</b></div>
                                )}
                            </div>

                            {/* Network Connection Details */}
                            <div className={`rounded-xl p-3 border text-xs space-y-1.5 ${subBg}`}>
                                <div className="font-extrabold text-[11px] uppercase tracking-wider opacity-60 mb-1 flex items-center gap-1.5">
                                    <Wifi className="w-3.5 h-3.5 text-violet-400" /> Network Connection
                                </div>
                                <div className="flex justify-between gap-2"><span className="opacity-70">Connection Type:</span><b className="text-violet-400">{v.netType || 'Online'}</b></div>
                                <div className="flex justify-between gap-2"><span className="opacity-70">Est. Download Speed:</span><b className="font-mono">{v.downlink || 'Browser restricted (iOS/Safari)'}</b></div>
                                <div className="flex justify-between gap-2"><span className="opacity-70">Network Latency (RTT):</span><b className="font-mono">{v.rtt || 'Not reported'}</b></div>
                                <div className="flex justify-between gap-2"><span className="opacity-70">Data Saver Mode:</span><b>{v.saveData ? 'ON (Low Data)' : 'OFF'}</b></div>
                            </div>

                            {/* Admin Controls */}
                            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-500/20 text-xs">
                                {v.isLoggedIn && cleanPh.length === 10 && (
                                    <>
                                        <a href={`tel:+91${cleanPh}`} className={`py-2 px-3 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 ${subBg}`}>
                                            <PhoneCall className="w-3.5 h-3.5 text-emerald-500" /> Call
                                        </a>
                                        <button
                                            type="button"
                                            onClick={() => openWhatsApp(cleanPh, `Hello ${v.name || ''}, this is AquaMark Support.`)}
                                            className="bg-green-600 text-white py-2 px-3 rounded-xl font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                            <Send className="w-3.5 h-3.5" /> WhatsApp
                                        </button>
                                    </>
                                )}
                                {matchedAccount && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSelectedLiveVisitor(null);
                                            setSelectedUser(matchedAccount);
                                            setRevealLegacyPass(false);
                                            setResetPassInput('');
                                            setLastIssuedPass('');
                                        }}
                                        className={`col-span-2 py-2 px-3 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${subBg}`}
                                    >
                                        <KeyRound className="w-3.5 h-3.5 text-teal-500" /> Open Account & Password Controls
                                    </button>
                                )}
                                {v.isLoggedIn && isStillOnline && (
                                    <button
                                        type="button"
                                        onClick={(e) => handleForceLogoutVisitor(v, e)}
                                        disabled={kickingSessionKey === v.sessionKey}
                                        className="col-span-2 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-500 py-2.5 px-3 rounded-xl font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <LogOut className="w-4 h-4" /> {kickingSessionKey === v.sessionKey ? 'Sending Force Logout...' : 'Force Logout This User Now'}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })()}
            {/* ADMIN PAUSE BATCH REASON MODAL */}
            {/* ================================================================
          MODAL 5A: FULL HATCHERY TRANSACTION STATEMENT
         ================================================================ */}
            {selectedHatcheryStatement && (() => {
                const hPh = String(selectedHatcheryStatement.phone || '').replace(/\D/g, '').slice(-10);
                const hProf = hatcheryProfilesMap[hPh] || {};
                const hBookings = bookingsList.filter((b) => {
                    const bPh = String(b.hatcheryOwnerPhone || '').replace(/\D/g, '').slice(-10);
                    return (hPh && bPh === hPh) || (selectedHatcheryStatement.name && b.batch?.realName === selectedHatcheryStatement.name);
                });
                const activeBks = hBookings.filter((b) => b.packingStatus !== 'CANCELLED' && b.settlement?.status !== 'CANCELLED_REFUNDED' && b.settlement?.status !== 'CANCELLED_NON_REFUNDABLE');
                const refundedBks = hBookings.filter((b) => b.settlement?.status === 'CANCELLED_REFUNDED' || Boolean(b.refundDetails));
                const totalGmv = activeBks.reduce((s, b) => s + (Number(b.totalSeedCost) || 0), 0);
                const totalPaid = hBookings.reduce((s, b) => s + (Number(b.tokenAdvance) || 0), 0);
                const totalShare = activeBks.reduce((s, b) => s + (Number(b.settlement?.platform2Pct) || Math.round((Number(b.totalSeedCost) || 0) * 0.02)), 0);
                const totalRefunded = refundedBks.reduce((s, b) => s + (Number(b.refundDetails?.totalRefundedInr) || Number(b.tokenAdvance) || 0), 0);

                return (
                    <div
                        data-aqm-modal="true"
                        className="fixed inset-0 overscroll-contain bg-slate-950/75 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4"
                        onClick={(e) => { if (e.target === e.currentTarget) setSelectedHatcheryStatement(null); }}
                    >
                        <div className={`rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border space-y-4 max-h-[88vh] flex flex-col ${cardBg}`}>
                            <div className="flex items-start justify-between gap-2 border-b border-slate-500/20 pb-3 shrink-0">
                                <div className="min-w-0">
                                    <span className="uppercase text-[10px] font-extrabold text-teal-500">Hatchery Revenue &amp; Transaction Statement</span>
                                    <h3 className="font-extrabold text-base truncate">{selectedHatcheryStatement.name}</h3>
                                    <p className="text-[11px] opacity-70">
                                        {selectedHatcheryStatement.zone || hProf.zone || 'Coastal Zone'} {hPh ? `• +91 ${hPh}` : ''} {hProf.caaLicense ? `• ${hProf.caaLicense}` : ''}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            exportCsv(
                                                `Hatchery_Statement_${(selectedHatcheryStatement.name || 'Hatchery').replace(/\s+/g, '_')}.csv`,
                                                ['Date', 'Time', 'Booking ID', 'Farmer', 'Phone', 'Quantity PL', 'Total INR', 'Paid INR', 'AquaMark 2%', 'Refund INR', 'Status', 'Payment/Refund Ref'],
                                                hBookings.map((bk) => {
                                                    const isRef = bk.settlement?.status === 'CANCELLED_REFUNDED' || Boolean(bk.refundDetails);
                                                    const isCan = bk.packingStatus === 'CANCELLED' || bk.settlement?.status === 'CANCELLED_NON_REFUNDABLE' || isRef;
                                                    return [
                                                        bk.date || '', bk.time || '', bk.bookingId, bk.farmerName, bk.farmerPhone, bk.quantity || 0,
                                                        bk.totalSeedCost || 0, bk.tokenAdvance || 0,
                                                        isCan ? 0 : (Number(bk.settlement?.platform2Pct) || Math.round((Number(bk.totalSeedCost) || 0) * 0.02)),
                                                        isRef ? (Number(bk.refundDetails?.totalRefundedInr) || Number(bk.tokenAdvance) || 0) : 0,
                                                        bk.settlement?.status || '', bk.paymentId || ''
                                                    ];
                                                })
                                            )
                                        }
                                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${subBg}`}
                                    >
                                        <Download className="w-3 h-3 text-teal-500" /> CSV
                                    </button>
                                    <button type="button" onClick={() => setSelectedHatcheryStatement(null)} className="opacity-60 hover:opacity-100 font-bold cursor-pointer p-1">✕</button>
                                </div>
                            </div>

                            {/* 4 Summary Boxes */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs shrink-0">
                                <div className={`rounded-xl p-2.5 border ${subBg}`}>
                                    <div className="text-[10px] opacity-65 font-bold uppercase">Total GMV</div>
                                    <div className="font-black text-emerald-500 text-sm sm:text-base">₹{totalGmv.toLocaleString('en-IN')}</div>
                                    <div className="text-[10px] opacity-65">{activeBks.length} active orders</div>
                                </div>
                                <div className={`rounded-xl p-2.5 border ${subBg}`}>
                                    <div className="text-[10px] opacity-65 font-bold uppercase">AquaMark 2%</div>
                                    <div className="font-black text-teal-500 text-sm sm:text-base">₹{totalShare.toLocaleString('en-IN')}</div>
                                    <div className="text-[10px] opacity-65">Platform share</div>
                                </div>
                                <div className={`rounded-xl p-2.5 border ${subBg}`}>
                                    <div className="text-[10px] opacity-65 font-bold uppercase">Total Paid In</div>
                                    <div className="font-black text-sm sm:text-base">₹{totalPaid.toLocaleString('en-IN')}</div>
                                    <div className="text-[10px] opacity-65">{hBookings.length} total bookings</div>
                                </div>
                                <div className={`rounded-xl p-2.5 border ${subBg}`}>
                                    <div className="text-[10px] opacity-65 font-bold uppercase">Refunded Out</div>
                                    <div className="font-black text-rose-500 text-sm sm:text-base">₹{totalRefunded.toLocaleString('en-IN')}</div>
                                    <div className="text-[10px] opacity-65">{refundedBks.length} refunds</div>
                                </div>
                            </div>

                            {/* Transaction List */}
                            <div className="overflow-y-auto overscroll-contain space-y-2 pr-1 flex-1">
                                {hBookings.length === 0 ? (
                                    <p className="text-xs opacity-60 text-center py-8">No transactions recorded for this hatchery yet.</p>
                                ) : (
                                    hBookings.map((bk) => {
                                        const isRef = bk.settlement?.status === 'CANCELLED_REFUNDED' || Boolean(bk.refundDetails);
                                        const isCan = bk.packingStatus === 'CANCELLED' || bk.settlement?.status === 'CANCELLED_NON_REFUNDABLE' || isRef;
                                        const sh = isCan ? 0 : (Number(bk.settlement?.platform2Pct) || Math.round((Number(bk.totalSeedCost) || 0) * 0.02));
                                        const refAmt = Number(bk.refundDetails?.totalRefundedInr) || Number(bk.tokenAdvance) || 0;
                                        const refIds = Array.isArray(bk.refundDetails?.refunds) ? bk.refundDetails.refunds.map((r) => r.refundId).filter(Boolean).join(', ') : '';
                                        return (
                                            <div
                                                key={bk.bookingId}
                                                onClick={() => setSelectedBooking(bk)}
                                                className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs cursor-pointer transition ${isRef ? 'border-rose-500/30 bg-rose-500/5 hover:border-rose-500' : `hover:border-teal-500 ${subBg}`
                                                    }`}
                                            >
                                                <div className="min-w-0 space-y-0.5">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="font-mono font-extrabold text-teal-500">{bk.bookingId}</span>
                                                        <span className="text-[10px] opacity-65">• {bk.date} {bk.time}</span>
                                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${isRef ? 'bg-rose-500/15 text-rose-500' : isCan ? 'bg-amber-500/15 text-amber-500' : 'bg-emerald-500/15 text-emerald-500'
                                                            }`}>
                                                            {bk.settlement?.status || 'ADVANCE_PAID'}
                                                        </span>
                                                    </div>
                                                    <div className="font-bold">{bk.farmerName} (+91 {bk.farmerPhone}) • {(bk.quantity || 0).toLocaleString('en-IN')} PL</div>
                                                    <div className="text-[10px] opacity-75 font-mono truncate">
                                                        UTR/Pay: {bk.paymentId || '-'} {refIds ? `• Refund: ${refIds}` : ''}
                                                    </div>
                                                    {isRef && bk.refundDetails?.refundedAt && (
                                                        <div className="text-[10px] text-rose-500 font-bold">
                                                            Refunded ₹{refAmt.toLocaleString('en-IN')} on {bk.refundDetails.refundedAt}
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="text-right shrink-0 flex items-center gap-2">
                                                    <div>
                                                        <div className="font-black text-emerald-500">₹{(Number(bk.totalSeedCost) || 0).toLocaleString('en-IN')}</div>
                                                        <div className="text-[10px] opacity-75">Paid: ₹{(Number(bk.tokenAdvance) || 0).toLocaleString('en-IN')}</div>
                                                        {!isCan && <div className="text-[10px] font-bold text-teal-500">2% Share: ₹{sh.toLocaleString('en-IN')}</div>}
                                                    </div>
                                                    <ChevronRight className="w-4 h-4 opacity-50" />
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ================================================================
          MODAL 5B: ADMIN CANCEL BOOKING (WITH INSTANT REFUND OR NO REFUND)
         ================================================================ */}
            {adminCancelModal?.booking && (() => {
                const bk = adminCancelModal.booking;
                const isRefund = adminCancelModal.mode === 'refund';
                const rzpPids = [bk.paymentId, bk.balancePaymentRef]
                    .map((x) => String(x || '').trim())
                    .filter((pid) => /^pay_[A-Za-z0-9]+$/.test(pid));
                return (
                    <div
                        data-aqm-modal="true"
                        className="fixed inset-0 overscroll-contain bg-slate-950/80 backdrop-blur-xs z-[70] flex items-center justify-center p-4"
                        onClick={(e) => { if (e.target === e.currentTarget && !adminCancelLoading) setAdminCancelModal(null); }}
                    >
                        <div className={`rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto overscroll-contain border space-y-4 ${cardBg}`}>
                            <div className="flex items-start justify-between gap-2 border-b border-slate-500/20 pb-3">
                                <div>
                                    <span className={`uppercase text-[10px] font-extrabold ${isRefund ? 'text-amber-500' : 'text-rose-500'}`}>
                                        {isRefund ? 'Instant Razorpay Refund + Cancel' : 'Cancel Booking (No Refund)'}
                                    </span>
                                    <h3 className="font-extrabold text-base mt-0.5">{bk.bookingId}</h3>
                                    <p className="text-[11px] opacity-70">{bk.farmerName} (+91 {bk.farmerPhone})</p>
                                </div>
                                <button
                                    type="button"
                                    disabled={adminCancelLoading}
                                    onClick={() => setAdminCancelModal(null)}
                                    className="opacity-60 hover:opacity-100 font-bold cursor-pointer p-1"
                                >✕</button>
                            </div>

                            {/* Mode Switcher */}
                            <div className="grid grid-cols-2 gap-2 text-xs">
                                <button
                                    type="button"
                                    disabled={adminCancelLoading}
                                    onClick={() => { setAdminCancelModal({ booking: bk, mode: 'refund' }); setAdminCancelError(''); }}
                                    className={`py-2 px-3 rounded-xl border font-extrabold cursor-pointer transition ${isRefund ? 'bg-amber-500 text-slate-950 border-amber-500' : subBg
                                        }`}
                                >
                                    Cancel & Refund
                                </button>
                                <button
                                    type="button"
                                    disabled={adminCancelLoading}
                                    onClick={() => { setAdminCancelModal({ booking: bk, mode: 'no_refund' }); setAdminCancelError(''); }}
                                    className={`py-2 px-3 rounded-xl border font-extrabold cursor-pointer transition ${!isRefund ? 'bg-rose-600 text-white border-rose-600' : subBg
                                        }`}
                                >
                                    Cancel Without Refund
                                </button>
                            </div>

                            <div className={`rounded-xl p-3 border text-xs space-y-1.5 ${subBg}`}>
                                <div className="flex justify-between"><span>Hatchery:</span><b>{bk.batch?.realName || '-'}</b></div>
                                <div className="flex justify-between"><span>Stock to Restore:</span><b>{(bk.quantity || 0).toLocaleString('en-IN')} PL</b></div>
                                <div className="flex justify-between">
                                    <span>Paid Amount:</span>
                                    <b className={isRefund ? 'text-emerald-500' : 'text-rose-500'}>₹{(bk.tokenAdvance || 0).toLocaleString('en-IN')}</b>
                                </div>
                                {isRefund && (
                                    <div className="pt-1.5 border-t border-slate-500/20 text-[11px]">
                                        {rzpPids.length > 0 ? (
                                            <p className="text-emerald-500 font-bold">
                                                ✓ Razorpay Payment Detected: <span className="font-mono">{rzpPids.join(', ')}</span> — Full instant refund (optimum speed) will be triggered to buyer&apos;s original payment source immediately.
                                            </p>
                                        ) : (
                                            <p className="text-amber-500 font-bold">
                                                ⚠️ No Razorpay Payment ID (pay_...) found on this booking. Instant API refund requires a Razorpay payment ID.
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="space-y-1.5 text-xs">
                                <label className="font-bold block">Cancellation Reason (shown to buyer in notification)</label>
                                <textarea
                                    rows={2}
                                    value={adminCancelReason}
                                    onChange={(e) => setAdminCancelReason(e.target.value)}
                                    placeholder={isRefund ? 'e.g. Hatchery stock issue — full refund initiated' : 'e.g. Buyer no-show / policy violation'}
                                    className={`w-full border rounded-xl px-3 py-2 text-xs resize-none ${inputCls}`}
                                />
                            </div>

                            {adminCancelError && (
                                <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 text-xs font-bold">
                                    {adminCancelError}
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                                <button
                                    type="button"
                                    disabled={adminCancelLoading}
                                    onClick={() => setAdminCancelModal(null)}
                                    className={`py-2.5 rounded-xl border font-bold cursor-pointer ${subBg}`}
                                >
                                    Back
                                </button>
                                <button
                                    type="button"
                                    disabled={adminCancelLoading || (isRefund && rzpPids.length === 0)}
                                    onClick={executeAdminCancelBooking}
                                    className={`py-2.5 rounded-xl font-extrabold text-white disabled:opacity-50 cursor-pointer ${isRefund ? 'bg-amber-600 hover:bg-amber-700' : 'bg-rose-600 hover:bg-rose-700'
                                        }`}
                                >
                                    {adminCancelLoading
                                        ? (isRefund ? 'Refunding...' : 'Cancelling...')
                                        : (isRefund ? 'Confirm Cancel & Refund' : 'Confirm Cancel (No Refund)')}
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {pauseReasonBatch && (
                <div data-aqm-modal="true"
                    className="fixed inset-0 overscroll-contain bg-slate-950/80 backdrop-blur-xs z-[70] flex items-center justify-center p-4"
                    onClick={(e) => { if (e.target === e.currentTarget && !pauseReasonSaving) setPauseReasonBatch(null); }}
                >
                    <form
                        onSubmit={handleConfirmAdminPauseBatch}
                        className={`rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-amber-500/40 space-y-4 ${cardBg}`}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                                    <PauseCircle className="w-5 h-5 text-amber-500" />
                                </div>
                                <div>
                                    <h3 className="font-extrabold text-base leading-tight">Pause Batch (Admin Lock)</h3>
                                    <p className="text-[11px] opacity-70 font-mono">{pauseReasonBatch.id} • {pauseReasonBatch.realName || pauseReasonBatch.hatcheryCode}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={pauseReasonSaving}
                                onClick={() => setPauseReasonBatch(null)}
                                className="p-1 rounded-lg opacity-65 hover:opacity-100 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <p className="text-xs opacity-80 leading-relaxed">
                            This reason will be shown as a <b>top warning banner</b> on the Seller&apos;s portal, and the Seller will <b>not</b> be able to resume this batch until you resume it from Super Admin.
                        </p>

                        <div className="flex flex-wrap gap-1.5">
                            {[
                                'PCR report verification pending',
                                'Buyer complaint under review',
                                'Stock / rate discrepancy audit',
                                'Hatchery CAA license check',
                            ].map((preset) => (
                                <button
                                    key={preset}
                                    type="button"
                                    onClick={() => setPauseReasonText(preset)}
                                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition ${pauseReasonText === preset ? 'bg-amber-500/20 border-amber-500 text-amber-500' : `${subBg} opacity-80 hover:opacity-100`
                                        }`}
                                >
                                    {preset}
                                </button>
                            ))}
                        </div>

                        <div>
                            <label className="text-xs font-bold block mb-1">Pause Reason <span className="text-rose-500">*</span></label>
                            <textarea
                                required
                                rows={3}
                                value={pauseReasonText}
                                onChange={(e) => setPauseReasonText(e.target.value)}
                                placeholder="Enter exact reason for pausing this batch..."
                                className={`w-full border rounded-xl px-3 py-2 text-xs resize-none ${inputCls}`}
                            />
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                                type="button"
                                disabled={pauseReasonSaving}
                                onClick={() => setPauseReasonBatch(null)}
                                className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${subBg}`}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={pauseReasonSaving || !pauseReasonText.trim()}
                                className="bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                                <PauseCircle className="w-3.5 h-3.5" /> {pauseReasonSaving ? 'Pausing...' : 'Pause Batch & Notify Seller'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}