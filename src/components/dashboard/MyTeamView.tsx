import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { UserAccount } from '../../types/auth';
import {
  deriveReferralCode,
  fetchMyTeamFromSupabase,
  isSupabaseConfigured,
  loadTeamClaimsFromSupabase,
  saveTeamClaimsToSupabase,
  submitTeamRewardClaimInSupabase,
  type RealTeamMember,
} from '../../lib/supabase';

import {
  TEAM_ABOUT_LINES,
  VIP_TIERS,
} from '../../lib/profileExtras';

export { VIP_TIERS, TEAM_ABOUT_LINES };

interface MyTeamViewProps {
  account: UserAccount;
  onClose: () => void;
}

function bn(n: number): string {
  return Number(n).toLocaleString('bn-BD');
}

function getClaimStorageKey(userId: string): string {
  return `evergreen_team_claims_v1_${userId}`;
}

function getTeamCacheKey(userId: string): string {
  return `equinix_team_cache_v1_${userId}`;
}

function loadCachedTeam(userId: string): { code?: string; members: RealTeamMember[] } | null {
  try {
    const raw = localStorage.getItem(getTeamCacheKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { code?: string; members?: RealTeamMember[] };
    if (Array.isArray(parsed.members)) {
      return { code: parsed.code, members: parsed.members };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function MyTeamView({ account, onClose }: MyTeamViewProps) {
  const [selectedVipIndex, setSelectedVipIndex] = useState<number | null>(null);
  const [filterTier, setFilterTier] = useState<1 | 2 | 3>(() => {
    try {
      const saved = Number(sessionStorage.getItem(`equinix_team_tier_v1_${account.id}`));
      return saved === 2 || saved === 3 ? saved : 1;
    } catch {
      return 1;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(`equinix_team_tier_v1_${account.id}`, String(filterTier));
    } catch {
      // Ignore storage errors
    }
  }, [account.id, filterTier]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSlide, setActiveSlide] = useState(0);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const [dialogState, setDialogState] = useState<{ open: boolean; msg: string; ok: boolean }>({
    open: false,
    msg: '',
    ok: false,
  });

  const [initialTeamCache] = useState(() => loadCachedTeam(account.id));
  const [referralCode, setReferralCode] = useState<string>(
    () => initialTeamCache?.code || account.referralCode || deriveReferralCode(account.id)
  );
  const [members, setMembers] = useState<RealTeamMember[]>(() => initialTeamCache?.members ?? []);
  const [isLoadingTeam, setIsLoadingTeam] = useState<boolean>(
    () => isSupabaseConfigured && !initialTeamCache
  );
  const [isSubmittingClaim, setIsSubmittingClaim] = useState(false);

  const [claimedRewards, setClaimedRewards] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(getClaimStorageKey(account.id));
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  const vsRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const dialogTimerRef = useRef<number | null>(null);
  const holdRef = useRef(false);
  const resumeTimerRef = useRef<number | null>(null);

  const inviteBase =
    typeof window !== 'undefined' && window.location
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://example.com/';
  const inviteLink = `${inviteBase}?invite=${encodeURIComponent(referralCode)}`;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [selectedVipIndex]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (dialogState.open) {
          setDialogState((prev) => ({ ...prev, open: false }));
          return;
        }
        if (selectedVipIndex !== null) {
          setSelectedVipIndex(null);
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialogState.open, selectedVipIndex, onClose]);

  const hydratedClaimsUserRef = useRef<string | null>(null);

  useEffect(() => {
    setReferralCode(account.referralCode || deriveReferralCode(account.id));

    let cancelled = false;

    const applyRemoteTeam = (res: { code: string; members: RealTeamMember[] } | null) => {
      if (cancelled || !res) return;
      if (res.code) setReferralCode(res.code);
      setMembers(res.members);
      try {
        localStorage.setItem(getTeamCacheKey(account.id), JSON.stringify(res));
      } catch {
        // Ignore storage quota errors
      }
    };

    const refreshTeam = () => {
      if (!isSupabaseConfigured) {
        setMembers([]);
        setIsLoadingTeam(false);
        return;
      }
      if (!loadCachedTeam(account.id)) {
        setIsLoadingTeam(true);
      }
      fetchMyTeamFromSupabase()
        .then(applyRemoteTeam)
        .finally(() => {
          if (!cancelled) setIsLoadingTeam(false);
        });
    };

    refreshTeam();

    const onWindowFocus = () => {
      if (isSupabaseConfigured) {
        fetchMyTeamFromSupabase().then(applyRemoteTeam);
      }
    };
    window.addEventListener('focus', onWindowFocus);

    let localClaims: Record<string, boolean> = {};
    try {
      const raw = localStorage.getItem(getClaimStorageKey(account.id));
      localClaims = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      localClaims = {};
    }

    hydratedClaimsUserRef.current = null;
    setClaimedRewards(localClaims);

    if (!isSupabaseConfigured) {
      hydratedClaimsUserRef.current = account.id;
      return;
    }

    loadTeamClaimsFromSupabase(account.id)
      .then((remote) => {
        if (cancelled) return;
        if (remote && Object.keys(remote).length > 0) {
          setClaimedRewards(remote);
          try {
            localStorage.setItem(getClaimStorageKey(account.id), JSON.stringify(remote));
          } catch {
            // Ignore storage errors
          }
        } else if (Object.keys(localClaims).length > 0) {
          void saveTeamClaimsToSupabase(account.id, localClaims);
        }
        hydratedClaimsUserRef.current = account.id;
      })
      .catch(() => {
        if (!cancelled) {
          hydratedClaimsUserRef.current = account.id;
        }
      });

    return () => {
      cancelled = true;
      window.removeEventListener('focus', onWindowFocus);
    };
  }, [account.id, account.referralCode]);

  useEffect(() => {
    try {
      localStorage.setItem(getClaimStorageKey(account.id), JSON.stringify(claimedRewards));
    } catch {
      // Ignore storage errors
    }

    if (!isSupabaseConfigured || hydratedClaimsUserRef.current !== account.id) {
      return;
    }

    const timer = window.setTimeout(() => {
      void saveTeamClaimsToSupabase(account.id, claimedRewards);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [account.id, claimedRewards]);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(inviteLink, {
      width: 244,
      margin: 0,
      color: {
        dark: '#1c2430',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [inviteLink]);

  useEffect(() => {
    if (selectedVipIndex !== null) return;
    const vs = vsRef.current;
    if (!vs) return;

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const onHoldStart = () => {
      holdRef.current = true;
      if (resumeTimerRef.current) {
        window.clearTimeout(resumeTimerRef.current);
        resumeTimerRef.current = null;
      }
    };

    const onHoldEnd = () => {
      if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = window.setTimeout(() => {
        holdRef.current = false;
      }, 2500);
    };

    const startEvents = ['touchstart', 'pointerdown', 'mouseenter'] as const;
    const endEvents = ['touchend', 'touchcancel', 'pointerup', 'mouseleave'] as const;

    startEvents.forEach((ev) => vs.addEventListener(ev, onHoldStart));
    endEvents.forEach((ev) => vs.addEventListener(ev, onHoldEnd));

    const intervalId = window.setInterval(() => {
      const count = vs.children.length;
      if (count < 2 || holdRef.current || !vs.clientWidth) return;
      const currentIdx = Math.round(vs.scrollLeft / vs.clientWidth);
      vs.scrollTo({
        left: ((currentIdx + 1) % count) * vs.clientWidth,
        behavior: 'smooth',
      });
    }, 3500);

    return () => {
      startEvents.forEach((ev) => vs.removeEventListener(ev, onHoldStart));
      endEvents.forEach((ev) => vs.removeEventListener(ev, onHoldEnd));
      window.clearInterval(intervalId);
      if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current);
    };
  }, [selectedVipIndex]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (dialogTimerRef.current) window.clearTimeout(dialogTimerRef.current);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 1800);
  };

  const fallbackCopy = (text: string): boolean => {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      textarea.remove();
      return ok;
    } catch {
      return false;
    }
  };

  const copyText = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
      return fallbackCopy(text);
    } catch {
      return fallbackCopy(text);
    }
  };

  const handleCopyCode = () => {
    copyText(referralCode).then((ok) => {
      showToast(ok ? 'রেফার কোড অনুলিপি হয়েছে' : 'অনুলিপি করা যায়নি');
    });
  };

  const handleInvite = () => {
    const msg = `আমার আমন্ত্রণ লিংক দিয়ে যোগ দিন: ${inviteLink}`;
    try {
      if (typeof navigator.share === 'function') {
        navigator.share({ text: msg }).catch(() => {});
        return;
      }
    } catch {
      // Fallback to clipboard
    }
    copyText(msg).then((ok) => {
      showToast(ok ? 'আমন্ত্রণ লিংক অনুলিপি হয়েছে' : 'অনুলিপি করা যায়নি');
    });
  };

  const handleCarouselScroll = () => {
    const vs = vsRef.current;
    if (!vs || !vs.clientWidth) return;
    const idx = Math.round(vs.scrollLeft / vs.clientWidth);
    setActiveSlide(idx);
  };

  const openDialog = (msg: string, ok: boolean) => {
    setDialogState({ open: true, msg, ok });
    if (dialogTimerRef.current) window.clearTimeout(dialogTimerRef.current);
    dialogTimerRef.current = window.setTimeout(() => {
      setDialogState((prev) => ({ ...prev, open: false }));
    }, 2800);
  };

  const closeDialog = () => {
    if (dialogTimerRef.current) window.clearTimeout(dialogTimerRef.current);
    setDialogState((prev) => ({ ...prev, open: false }));
  };

  const stats = useMemo(() => {
    const total = members.length;
    const active = members.filter((m) => m.active).length;
    const fresh = members.filter((m) => m.fresh).length;
    const totalAmount = members.reduce((sum, m) => sum + m.amount, 0);
    const tier1Count = members.filter((m) => m.lv === 1 && m.active).length;
    return { total, active, fresh, totalAmount, tier1Count };
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().replace(/^id\s*:?\s*/i, '');
    return members.filter((m) => m.lv === filterTier && (!q || m.id.includes(q)));
  }, [members, filterTier, searchQuery]);

  const handleClaim = async (vipIdx: number, kind: 'cash' | 'salary') => {
    const vip = VIP_TIERS[vipIdx];
    if (!vip || isSubmittingClaim) return;
    if (vip[kind] == null) {
      openDialog('শীঘ্রই ঘোষণা করা হবে।', false);
      return;
    }
    if (stats.tier1Count < vip.goal) {
      openDialog('এখনো পর্যাপ্ত সক্রিয় কর্মী নিয়োগ হয়নি।', false);
      return;
    }

    if (isSupabaseConfigured) {
      setIsSubmittingClaim(true);
      const res = await submitTeamRewardClaimInSupabase(vipIdx, kind);
      setIsSubmittingClaim(false);
      if (!res.ok) {
        openDialog(res.error ?? 'আবেদন জমা দেওয়া যায়নি।', false);
        return;
      }
    }

    openDialog('সফল ভাবে জমা দেওয়া হয়েছে', true);
    setClaimedRewards((prev) => ({ ...prev, [`${vipIdx}-${kind}`]: true }));
  };

  const selectedVip = selectedVipIndex !== null ? VIP_TIERS[selectedVipIndex] : null;

  return (
    <div className="min-h-screen w-full bg-[#f5f6f8] text-[15px] leading-[1.6] text-[#1c2430]">
      <div className="mx-auto max-w-[480px] px-[14px] pb-[36px] pt-[6px]">
        {selectedVip === null ? (
          <div>
            <header className="relative mb-[6px] flex h-[48px] items-center justify-center">
              <button
                type="button"
                onClick={onClose}
                aria-label="ফিরে যান"
                className="absolute left-0 top-[4px] grid h-[40px] w-[40px] cursor-pointer place-items-center border-0 bg-transparent text-[#1c2430]"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-[22px] w-[22px] fill-none stroke-current"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M15 5l-7 7 7 7" />
                </svg>
              </button>
              <h1 className="m-0 text-[18px] font-semibold text-[#1c2430]">আমার দল</h1>
            </header>

            <section className="mb-[12px] flex items-center gap-[14px] rounded-[14px] border border-[#eceff2] bg-white p-[12px]">
              <img
                src="./assets/team-banner.webp"
                alt="দলের ব্যানার"
                width={520}
                height={693}
                loading="eager"
                decoding="async"
                className="block h-auto w-[44%] shrink-0 basis-[44%] rounded-[8px] bg-[#eef5f0]"
              />
              <div className="flex min-w-0 flex-1 flex-col items-center justify-center gap-[6px]">
                <div className="grid h-[136px] w-[136px] place-items-center rounded-[10px] border border-[#eceff2] bg-white p-[6px] font-mono font-bold tracking-[2px]">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="QR কোড"
                      className="block h-[122px] w-[122px]"
                    />
                  ) : (
                    <span>{referralCode}</span>
                  )}
                </div>

                <div className="w-[136px]">
                  <span className="block text-center text-[12px] leading-[1.3] text-[#7a8491]">
                    রেফার কোড
                  </span>
                  <div className="flex items-center justify-between gap-[6px]">
                    <b className="font-mono text-[15px] font-bold tracking-[1px] text-[#1c2430]">
                      {referralCode}
                    </b>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="cursor-pointer rounded-[8px] border border-[#eceff2] bg-[#f5f6f8] px-[10px] py-[4px] text-[13px] text-[#1c2430]"
                    >
                      অনুলিপি
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleInvite}
                  className="block w-[136px] cursor-pointer rounded-[10px] border-0 bg-[#178a5a] px-[8px] py-[7px] text-[14px] font-semibold text-white active:bg-[#0e6b45]"
                >
                  আমন্ত্রণ
                </button>
              </div>
            </section>

            <section className="mb-[12px] grid grid-cols-2 rounded-[14px] border border-[#eceff2] bg-white">
              <div className="border-r border-[#eceff2] px-[14px] py-[13px]">
                <small className="block text-[13px] text-[#7a8491]">মোট সদস্য</small>
                <strong className="text-[20px] font-bold text-[#1c2430]">{bn(stats.total)}</strong>
              </div>
              <div className="px-[14px] py-[13px]">
                <small className="block text-[13px] text-[#7a8491]">সক্রিয় সদস্য</small>
                <strong className="text-[20px] font-bold text-[#1c2430]">{bn(stats.active)}</strong>
              </div>
              <div className="border-r border-t border-[#eceff2] px-[14px] py-[13px]">
                <small className="block text-[13px] text-[#7a8491]">এই সপ্তাহে নতুন</small>
                <strong className="text-[20px] font-bold text-[#1c2430]">{bn(stats.fresh)}</strong>
              </div>
              <div className="border-t border-[#eceff2] px-[14px] py-[13px]">
                <small className="block text-[13px] text-[#7a8491]">দলের মোট ক্রয়</small>
                <strong className="text-[20px] font-bold text-[#1c2430]">
                  ৳ {bn(stats.totalAmount)}
                </strong>
              </div>
            </section>

            <section className="mb-[12px] overflow-hidden rounded-[14px] border border-[#eceff2] bg-white pb-[12px] pt-[14px]">
              <div
                ref={vsRef}
                onScroll={handleCarouselScroll}
                className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {VIP_TIERS.map((v, idx) => {
                  const pct = Math.min(100, Math.round((stats.tier1Count / v.goal) * 100));
                  const ok = stats.tier1Count >= v.goal;
                  return (
                    <div key={v.name} className="w-full shrink-0 basis-full snap-center px-[14px]">
                      <div className="mb-[10px] flex items-center justify-between">
                        <h3 className="m-0 text-[16px] font-semibold text-[#1c2430]">দলের লক্ষ্য</h3>
                        <button
                          type="button"
                          onClick={() => setSelectedVipIndex(idx)}
                          className="cursor-pointer rounded-[6px] border border-[#178a5a] bg-transparent px-[8px] py-[1px] font-sans text-[12px] font-bold text-[#178a5a]"
                        >
                          {v.name} ›
                        </button>
                      </div>
                      <div className="h-[8px] overflow-hidden rounded-[4px] bg-[#e8f4ee]">
                        <div
                          className="h-full rounded-[4px] bg-[#178a5a]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-[6px] flex justify-between text-[13px] text-[#7a8491]">
                        <span>
                          {bn(stats.tier1Count)} / {bn(v.goal)} জন
                        </span>
                        <span className={ok ? 'font-semibold text-[#178a5a]' : ''}>
                          {ok ? 'লক্ষ্য অর্জিত' : `${bn(pct)}%`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-[10px] flex justify-center gap-[5px]">
                {VIP_TIERS.map((v, idx) => (
                  <i
                    key={v.name}
                    className={`block h-[6px] w-[6px] rounded-full transition-colors duration-300 ${
                      activeSlide === idx ? 'bg-[#178a5a]' : 'bg-[#d5dae0]'
                    }`}
                  />
                ))}
              </div>
            </section>

            <section className="mb-[12px] rounded-[14px] border border-[#eceff2] bg-white px-[14px] pb-[4px] pt-[14px]">
              <div className="mb-[10px] flex items-center justify-between gap-2">
                <h3 className="m-0 text-[16px] font-semibold text-[#1c2430]">সদস্য তালিকা</h3>
                {isSupabaseConfigured && (
                  <button
                    type="button"
                    disabled={isLoadingTeam}
                    onClick={() => {
                      setIsLoadingTeam(true);
                      fetchMyTeamFromSupabase()
                        .then((res) => {
                          if (!res) return;
                          if (res.code) setReferralCode(res.code);
                          setMembers(res.members);
                        })
                        .finally(() => setIsLoadingTeam(false));
                    }}
                    className="cursor-pointer rounded-[8px] border border-[#eceff2] bg-[#f5f6f8] px-[10px] py-[4px] text-[12.5px] font-medium text-[#178a5a] disabled:opacity-60"
                  >
                    {isLoadingTeam ? 'লোড হচ্ছে...' : 'রিফ্রেশ'}
                  </button>
                )}
              </div>
              <div className="-mx-[14px] mb-[12px] flex border-b border-[#eceff2] px-[14px]">
                {[
                  { lv: 1 as const, label: 'প্রথম স্তর' },
                  { lv: 2 as const, label: 'দ্বিতীয় স্তর' },
                  { lv: 3 as const, label: 'তৃতীয় স্তর' },
                ].map((tab) => {
                  const isActive = filterTier === tab.lv;
                  return (
                    <button
                      key={tab.lv}
                      type="button"
                      onClick={() => setFilterTier(tab.lv)}
                      className={`-mb-[1px] flex-1 cursor-pointer border-0 border-b-2 bg-transparent pb-[9px] pt-[8px] text-[14px] ${
                        isActive
                          ? 'border-[#178a5a] font-semibold text-[#178a5a]'
                          : 'border-transparent text-[#7a8491]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="আইডি দিয়ে খুঁজুন"
                inputMode="numeric"
                autoComplete="off"
                className="mb-[4px] w-full rounded-[8px] border border-[#eceff2] bg-[#f5f6f8] px-[12px] py-[9px] text-[15px] text-[#1c2430] placeholder:text-[#7a8491] focus:border-[#178a5a] focus:outline-none"
              />

              <div>
                {isLoadingTeam ? (
                  <div className="py-[22px] text-center text-[#7a8491]">তথ্য লোড হচ্ছে...</div>
                ) : filteredMembers.length > 0 ? (
                  filteredMembers.map((m, idx) => (
                    <div
                      key={`${m.lv}-${m.id}-${idx}`}
                      className={`flex items-center justify-between py-[12px] ${
                        idx > 0 ? 'border-t border-[#eceff2]' : ''
                      }`}
                    >
                      <div>
                        <b className="block text-[16px] font-bold text-[#1c2430]">ID:{m.id}</b>
                        <small className="text-[13px] text-[#7a8491]">যোগদান: {m.date}</small>
                      </div>
                      <div className="text-right font-semibold text-[#1c2430]">
                        ৳ {bn(m.amount)}
                        <small
                          className={`block text-[13px] font-medium ${
                            (m.recharged ?? m.active) ? 'text-[#178a5a]' : 'text-[#c0503a]'
                          }`}
                        >
                          {(m.recharged ?? m.active) ? 'উপস্থিত' : 'অনুপস্থিত'}
                        </small>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-[22px] text-center text-[#7a8491]">
                    এখনো কোনো সদস্য যুক্ত হয়নি
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : (
          selectedVipIndex !== null && (
            <div>
              <header className="relative mb-[6px] flex h-[48px] items-center justify-center">
                <button
                  type="button"
                  onClick={() => setSelectedVipIndex(null)}
                  aria-label="ফিরে যান"
                  className="absolute left-0 top-[4px] grid h-[40px] w-[40px] cursor-pointer place-items-center border-0 bg-transparent text-[#1c2430]"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-[22px] w-[22px] fill-none stroke-current"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M15 5l-7 7 7 7" />
                  </svg>
                </button>
                <h1 className="m-0 text-[18px] font-semibold text-[#1c2430]">
                  {selectedVip.name}
                </h1>
              </header>

              <section className="mb-[12px] rounded-[14px] border border-[#178a5a] bg-[#178a5a] px-[16px] py-[26px] text-center text-white">
                <div className="font-sans text-[38px] font-extrabold leading-[1.1] tracking-[1px]">
                  {selectedVip.name}
                </div>
                <p className="mt-[8px] text-[14px] text-white/90">
                  শুধুমাত্র আপনার প্রথম অধিনস্তর সক্রিয় সদস্য গণনা হবে।
                </p>
              </section>

              {(() => {
                const pct = Math.min(100, Math.round((stats.tier1Count / selectedVip.goal) * 100));
                const ok = stats.tier1Count >= selectedVip.goal;
                return (
                  <section className="mb-[12px] rounded-[14px] border border-[#eceff2] bg-white p-[14px]">
                    <div className="h-[8px] overflow-hidden rounded-[4px] bg-[#e8f4ee]">
                      <div
                        className="h-full rounded-[4px] bg-[#178a5a]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-[6px] flex justify-between text-[13px] text-[#7a8491]">
                      <span>
                        {bn(stats.tier1Count)} / {bn(selectedVip.goal)} জন
                      </span>
                      <span className={ok ? 'font-semibold text-[#178a5a]' : ''}>
                        {ok ? 'লক্ষ্য অর্জিত' : `${bn(pct)}%`}
                      </span>
                    </div>
                  </section>
                );
              })()}

              <section className="mb-[12px] grid grid-cols-2 rounded-[14px] border border-[#eceff2] bg-white">
                {(() => {
                  const cashClaimed = Boolean(claimedRewards[`${selectedVipIndex}-cash`]);
                  const salaryClaimed = Boolean(claimedRewards[`${selectedVipIndex}-salary`]);
                  return (
                    <>
                      <button
                        type="button"
                        disabled={cashClaimed || isSubmittingClaim}
                        onClick={() => void handleClaim(selectedVipIndex, 'cash')}
                        className={`w-full rounded-l-[14px] border-0 bg-transparent px-[14px] py-[16px] text-center ${
                          cashClaimed ? 'cursor-default' : 'cursor-pointer active:bg-[#e8f4ee]'
                        }`}
                      >
                        {cashClaimed && (
                          <span className="mb-[4px] block text-[12px] font-semibold leading-[1.4] text-[#178a5a]">
                            ইতিমধ্যে জমা দেওয়া হয়েছে
                          </span>
                        )}
                        <small className="mb-[2px] block text-[13px] text-[#7a8491]">
                          নগদ পুরষ্কার
                        </small>
                        <strong className="text-[26px] font-bold text-[#178a5a]">
                          {selectedVip.cash == null ? (
                            <em className="text-[14px] font-normal not-italic text-[#7a8491]">
                              শীঘ্রই জানানো হবে
                            </em>
                          ) : (
                            `৳ ${bn(selectedVip.cash)}`
                          )}
                        </strong>
                      </button>

                      <button
                        type="button"
                        disabled={salaryClaimed || isSubmittingClaim}
                        onClick={() => void handleClaim(selectedVipIndex, 'salary')}
                        className={`w-full rounded-r-[14px] border-0 border-l border-[#eceff2] bg-transparent px-[14px] py-[16px] text-center ${
                          salaryClaimed ? 'cursor-default' : 'cursor-pointer active:bg-[#e8f4ee]'
                        }`}
                      >
                        {salaryClaimed && (
                          <span className="mb-[4px] block text-[12px] font-semibold leading-[1.4] text-[#178a5a]">
                            ইতিমধ্যে জমা দেওয়া হয়েছে
                          </span>
                        )}
                        <small className="mb-[2px] block text-[13px] text-[#7a8491]">
                          মাসিক বেতন
                        </small>
                        <strong className="text-[26px] font-bold text-[#178a5a]">
                          {selectedVip.salary == null ? (
                            <em className="text-[14px] font-normal not-italic text-[#7a8491]">
                              শীঘ্রই জানানো হবে
                            </em>
                          ) : (
                            `৳ ${bn(selectedVip.salary)}`
                          )}
                        </strong>
                      </button>
                    </>
                  );
                })()}
              </section>

              <section className="mb-[12px] rounded-[14px] border border-[#eceff2] bg-white px-[16px] pb-[6px] pt-[16px]">
                <h3 className="m-0 mb-[10px] text-[16px] font-semibold text-[#1c2430]">দলের কথা</h3>
                {(selectedVip.about || TEAM_ABOUT_LINES).map((line, idx) => {
                  const prefix = line.slice(0, 2);
                  const text = line.slice(2);
                  if (prefix === '# ') {
                    return (
                      <h4
                        key={idx}
                        className={`mb-[8px] text-[16px] font-bold leading-[1.5] text-[#1c2430] ${
                          idx === 0 ? 'mt-[4px]' : 'mt-[18px]'
                        }`}
                      >
                        {text}
                      </h4>
                    );
                  }
                  if (prefix === '> ') {
                    return (
                      <p
                        key={idx}
                        className="mb-[12px] border-l-[3px] border-[#178a5a] pl-[12px] font-semibold leading-[1.8] text-[#178a5a]"
                      >
                        {text}
                      </p>
                    );
                  }
                  if (prefix === '~ ') {
                    return (
                      <p
                        key={idx}
                        className="mb-[12px] pb-[10px] pt-[6px] text-center font-sans text-[14px] font-bold tracking-[0.3px] text-[#178a5a]"
                      >
                        {text}
                      </p>
                    );
                  }
                  return (
                    <p key={idx} className="mb-[12px] leading-[1.8] text-[#1c2430]">
                      {line}
                    </p>
                  );
                })}
              </section>

              <div className="mt-[4px] flex justify-between">
                {selectedVipIndex > 0 ? (
                  <button
                    type="button"
                    onClick={() => setSelectedVipIndex(selectedVipIndex - 1)}
                    className="cursor-pointer rounded-[8px] border border-[#eceff2] bg-white px-[14px] py-[8px] text-[14px] font-semibold text-[#178a5a]"
                  >
                    ‹ {VIP_TIERS[selectedVipIndex - 1].name}
                  </button>
                ) : (
                  <span />
                )}

                {selectedVipIndex < VIP_TIERS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setSelectedVipIndex(selectedVipIndex + 1)}
                    className="cursor-pointer rounded-[8px] border border-[#eceff2] bg-white px-[14px] py-[8px] text-[14px] font-semibold text-[#178a5a]"
                  >
                    {VIP_TIERS[selectedVipIndex + 1].name} ›
                  </button>
                ) : (
                  <span />
                )}
              </div>
            </div>
          )
        )}
      </div>

      {dialogState.open && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDialog();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141c26]/40 p-[24px]"
        >
          <div className="w-full max-w-[300px] rounded-[14px] bg-white px-[20px] pb-[16px] pt-[24px] text-center">
            <p
              className={`mb-[16px] text-[17px] font-semibold leading-[1.6] ${
                dialogState.ok ? 'text-[#178a5a]' : 'text-[#1c2430]'
              }`}
            >
              {dialogState.msg}
            </p>
            <button
              type="button"
              onClick={closeDialog}
              className="cursor-pointer rounded-[8px] border-0 bg-[#178a5a] px-[28px] py-[8px] text-[15px] font-semibold text-white"
            >
              ঠিক আছে
            </button>
          </div>
        </div>
      )}

      <div
        className={`pointer-events-none fixed bottom-[24px] left-1/2 z-50 -translate-x-1/2 rounded-[8px] bg-[#1c2430] px-[16px] py-[7px] text-[14px] text-white transition-opacity duration-250 ${
          toastVisible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {toastMsg}
      </div>
    </div>
  );
}
