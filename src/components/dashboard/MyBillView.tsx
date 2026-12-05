import { Check, ChevronLeft, Copy, Receipt } from 'lucide-react';
import { useState } from 'react';
import { DepositRecord, WithdrawalRecord } from '../../types/dashboard';

export type BillSubTab = 'withdrawals' | 'deposits';

interface MyBillViewProps {
  initialTab?: BillSubTab;
  withdrawals: WithdrawalRecord[];
  deposits: DepositRecord[];
  onTabChange?: (tab: BillSubTab) => void;
  onBack: () => void;
  onRequestWithdraw: () => void;
  onRequestRecharge: () => void;
}

function formatAmountPlain(amount: number): string {
  return `৳ ${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatSubmissionTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = pad(date.getDate());
  const month = pad(date.getMonth() + 1);
  const year = date.getFullYear();
  const hours = pad(date.getHours());
  const mins = pad(date.getMinutes());
  const secs = pad(date.getSeconds());
  return `${day}/${month}/${year} ${hours}:${mins}:${secs}`;
}

function mapWithdrawMethodLabel(method: string): string {
  if (method === 'ব্যাংক' || method === 'ব্যাংক কার্ড') {
    return 'ব্যাংক কার্ডে উত্তোলন';
  }
  if (method.includes('উত্তোলন')) {
    return method;
  }
  return `${method} অ্যাকাউন্টে উত্তোলন`;
}

export function MyBillView({
  initialTab = 'withdrawals',
  withdrawals,
  deposits,
  onTabChange,
  onBack,
  onRequestWithdraw,
  onRequestRecharge,
}: MyBillViewProps) {
  const [subTab, setSubTab] = useState<BillSubTab>(initialTab);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selectSubTab = (tab: BillSubTab) => {
    setSubTab(tab);
    onTabChange?.(tab);
  };

  const completedWithdrawals = withdrawals.filter(
    (record) =>
      record.auditStatus === 'successful' && record.accountStatus === 'deposit_successful'
  );
  const lifetimeWithdrawnTotal = completedWithdrawals.reduce(
    (sum, record) => sum + record.amount,
    0
  );

  const handleCopyOrder = async (id: string, orderNumber: string) => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(orderNumber);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = orderNumber;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      } catch {
        // Ignore if clipboard unavailable
      }
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((current) => (current === id ? null : current));
    }, 1800);
  };

  return (
    <div className="min-h-screen w-full bg-[#f3f8f4] text-[#10291a]">
      {/* Top App Bar with Back Chevron & Centered Title */}
      <header className="sticky top-0 z-30 bg-[#e8f3eb]/95 backdrop-blur-md">
        <div className="relative mx-auto flex h-[54px] w-full max-w-2xl items-center justify-center px-4">
          <button
            type="button"
            onClick={onBack}
            aria-label="পিছনে যান"
            className="absolute left-2 flex h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-full text-[#143320] transition-colors hover:bg-[#dcecdf]"
          >
            <ChevronLeft className="h-6 w-6" strokeWidth={2} />
          </button>

          <h1 className="text-[17px] font-bold text-[#10291a]">আমার বিল</h1>
        </div>

        {/* Clean Two-Tab Switcher: প্রত্যাহার রেকর্ড | আমানত রেকর্ড */}
        <div className="bg-white">
          <div className="mx-auto grid w-full max-w-2xl grid-cols-2">
            <button
              type="button"
              onClick={() => selectSubTab('withdrawals')}
              className={`relative flex h-[48px] cursor-pointer items-center justify-center text-[15px] font-bold transition-colors whitespace-nowrap ${
                subTab === 'withdrawals'
                  ? 'text-[#15945b]'
                  : 'text-[#5b7565] hover:text-[#10291a]'
              }`}
            >
              <span>প্রত্যাহার রেকর্ড</span>
              {subTab === 'withdrawals' && (
                <span className="absolute bottom-0 h-[3px] w-20 rounded-full bg-[#15945b]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => selectSubTab('deposits')}
              className={`relative flex h-[48px] cursor-pointer items-center justify-center text-[15px] font-bold transition-colors whitespace-nowrap ${
                subTab === 'deposits'
                  ? 'text-[#15945b]'
                  : 'text-[#5b7565] hover:text-[#10291a]'
              }`}
            >
              <span>আমানত রেকর্ড</span>
              {subTab === 'deposits' && (
                <span className="absolute bottom-0 h-[3px] w-20 rounded-full bg-[#15945b]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Records List */}
      <main className="mx-auto w-full max-w-2xl px-4 pb-10 pt-4 sm:px-5">
        {subTab === 'withdrawals' ? (
          <div className="space-y-4">
            {/* Lifetime Completed Withdrawal Summary Card */}
            <section
              aria-label="মোট সফল উত্তোলন"
              className="flex items-center justify-between gap-4 rounded-[14px] bg-white px-5 py-4 shadow-[0_6px_20px_-10px_rgba(12,48,26,0.1)]"
            >
              <span className="text-[15px] font-semibold text-[#10291a]">
                মোট সফল উত্তোলন
              </span>

              <span className="shrink-0 text-[19px] font-bold tabular-nums text-[#0d7a47]">
                {formatAmountPlain(lifetimeWithdrawnTotal)}
              </span>
            </section>

            {withdrawals.length === 0 ? (
              <div className="rounded-[18px] bg-white px-6 py-12 text-center shadow-[0_8px_24px_-10px_rgba(12,48,26,0.1)]">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#edf7ef] text-[#14945a]">
                  <Receipt className="h-7 w-7" />
                </div>
                <h2 className="text-lg font-bold text-[#10291a]">কোনো প্রত্যাহার রেকর্ড নেই</h2>
                <p className="mx-auto mt-1.5 max-w-xs text-sm text-[#587262]">
                  আপনি এখনো কোনো উত্তোলনের অনুরোধ করেননি। উত্তোলন করলে বিস্তারিত রেকর্ড এখানে দেখা
                  যাবে।
                </p>
                <button
                  type="button"
                  onClick={onRequestWithdraw}
                  className="mt-5 h-[46px] cursor-pointer rounded-full bg-[#15945b] px-7 text-sm font-bold text-white transition-colors hover:bg-[#117e4d]"
                >
                  নগদ উত্তোলন করুন
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {withdrawals.map((record) => {
                  const isAuditDone = record.auditStatus === 'successful';
                  const isAuditRejected = record.auditStatus === 'rejected';
                  const isDepositDone = record.accountStatus === 'deposit_successful';
                  const isDepositRejected = record.accountStatus === 'rejected';
                  const isCopied = copiedId === record.id;

                  return (
                    <article
                      key={record.id}
                      className="overflow-hidden rounded-[14px] bg-white shadow-[0_8px_24px_-10px_rgba(12,48,26,0.1)]"
                    >
                      <div className="border-b border-[#edf3ee] px-5 py-3.5">
                        <h2
                          className={`text-[16px] font-bold ${
                            isAuditDone
                              ? 'text-[#10291a]'
                              : isAuditRejected
                                ? 'text-rose-600'
                                : 'text-[#b98114]'
                          }`}
                        >
                          {isAuditDone
                            ? 'অডিট সফল হয়েছে'
                            : isAuditRejected
                              ? 'অনুরোধ বাতিল হয়েছে'
                              : 'অডিট প্রক্রিয়াধীন'}
                        </h2>
                      </div>

                    <dl className="space-y-3.5 px-5 py-4 text-[14.5px]">
                      <div className="flex items-center justify-between gap-4">
                        <dt className="shrink-0 font-semibold text-[#183322]">অর্ডার নম্বর</dt>
                        <dd className="flex min-w-0 items-center gap-1.5 text-right font-normal tabular-nums text-[#677d70]">
                          <span className="truncate">{record.orderNumber}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyOrder(record.id, record.orderNumber)}
                            aria-label="অর্ডার নম্বর কপি করুন"
                            className="flex h-[28px] w-[28px] shrink-0 cursor-pointer items-center justify-center rounded-md text-[#677d70] transition-colors hover:bg-[#edf6ef] hover:text-[#15945b]"
                          >
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5 text-[#15945b]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <dt className="shrink-0 font-semibold text-[#183322]">উত্তোলনের পরিমাণ</dt>
                        <dd className="font-semibold tabular-nums text-[#15945b]">
                          {formatAmountPlain(record.amount)}
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <dt className="shrink-0 font-semibold text-[#183322]">অ্যাকাউন্টের অবস্থা</dt>
                        <dd
                          className={`font-medium ${
                            isDepositDone
                              ? 'text-[#15945b]'
                              : isDepositRejected
                                ? 'text-rose-600'
                                : 'text-[#b98114]'
                          }`}
                        >
                          {isDepositDone
                            ? 'জমা সফল হয়েছে'
                            : isDepositRejected
                              ? 'রিফান্ড সম্পন্ন'
                              : 'প্রক্রিয়াধীন'}
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <dt className="shrink-0 font-semibold text-[#183322]">উত্তোলনের মাধ্যম</dt>
                        <dd className="text-right font-normal text-[#677d70]">
                          {mapWithdrawMethodLabel(record.method)}
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <dt className="shrink-0 font-semibold text-[#183322]">উত্তোলন অ্যাকাউন্ট</dt>
                        <dd className="text-right font-normal tabular-nums text-[#677d70]">
                          {record.accountNumber} ({record.accountHolder.toUpperCase()})
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <dt className="shrink-0 font-semibold text-[#183322]">জমা দেওয়ার সময়</dt>
                        <dd className="text-right font-normal tabular-nums text-[#677d70]">
                          {formatSubmissionTime(record.submittedAt)}
                        </dd>
                      </div>
                    </dl>
                  </article>
                );
              })}
            </div>
            )}
          </div>
        ) : deposits.length === 0 ? (
          <div className="rounded-[18px] bg-white px-6 py-12 text-center shadow-[0_8px_24px_-10px_rgba(12,48,26,0.1)]">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#edf7ef] text-[#14945a]">
              <Receipt className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-bold text-[#10291a]">কোনো আমানত রেকর্ড নেই</h2>
            <p className="mx-auto mt-1.5 max-w-xs text-sm text-[#587262]">
              আপনি এখনো কোনো রিচার্জ করেননি। রিচার্জ করলে বিস্তারিত রেকর্ড এখানে দেখা যাবে।
            </p>
            <button
              type="button"
              onClick={onRequestRecharge}
              className="mt-5 h-[46px] cursor-pointer rounded-full bg-[#15945b] px-7 text-sm font-bold text-white transition-colors hover:bg-[#117e4d]"
            >
              এখনই রিচার্জ করুন
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {deposits.map((record) => {
              const isSuccess = record.status === 'successful';
              const isRejected = record.status === 'rejected';
              const isCopied = copiedId === record.id;

              return (
                <article
                  key={record.id}
                  className="overflow-hidden rounded-[14px] bg-white shadow-[0_8px_24px_-10px_rgba(12,48,26,0.1)]"
                >
                  <div className="border-b border-[#edf3ee] px-5 py-3.5">
                    <h2
                      className={`text-[16px] font-bold tracking-tight ${
                        isSuccess
                          ? 'text-[#10291a]'
                          : isRejected
                            ? 'text-rose-600'
                            : 'text-[#b98114]'
                      }`}
                    >
                      {isSuccess
                        ? 'আমানত সফল হয়েছে'
                        : isRejected
                          ? 'আমানত বাতিল হয়েছে'
                          : 'আমানত প্রক্রিয়াধীন'}
                    </h2>
                  </div>

                  <dl className="space-y-3.5 px-5 py-4 text-[14.5px]">
                    <div className="flex items-center justify-between gap-4">
                      <dt className="shrink-0 font-semibold text-[#183322]">অর্ডার নম্বর</dt>
                      <dd className="flex min-w-0 items-center gap-1.5 text-right font-normal tabular-nums text-[#677d70]">
                        <span className="truncate">{record.orderNumber}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyOrder(record.id, record.orderNumber)}
                          aria-label="অর্ডার নম্বর কপি করুন"
                          className="flex h-[28px] w-[28px] shrink-0 cursor-pointer items-center justify-center rounded-md text-[#677d70] transition-colors hover:bg-[#edf6ef] hover:text-[#15945b]"
                        >
                          {isCopied ? (
                            <Check className="h-3.5 w-3.5 text-[#15945b]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <dt className="shrink-0 font-semibold text-[#183322]">আমানতের পরিমাণ</dt>
                      <dd className="font-semibold tabular-nums text-[#15945b]">
                        {formatAmountPlain(record.amount)}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <dt className="shrink-0 font-semibold text-[#183322]">অ্যাকাউন্টের অবস্থা</dt>
                      <dd
                        className={`font-medium ${
                          isSuccess
                            ? 'text-[#15945b]'
                            : isRejected
                              ? 'text-rose-600'
                              : 'text-[#b98114]'
                        }`}
                      >
                        {isSuccess
                          ? 'জমা সফল হয়েছে'
                          : isRejected
                            ? 'বাতিল হয়েছে'
                            : 'প্রক্রিয়াধীন'}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <dt className="shrink-0 font-semibold text-[#183322]">পেমেন্ট মাধ্যম</dt>
                      <dd className="text-right font-normal text-[#677d70]">{record.method}</dd>
                    </div>

                    {record.trxId && (
                      <div className="flex items-center justify-between gap-4">
                        <dt className="shrink-0 font-semibold text-[#183322]">TrxID</dt>
                        <dd className="text-right font-mono font-medium text-[#677d70]">
                          {record.trxId}
                        </dd>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-4">
                      <dt className="shrink-0 font-semibold text-[#183322]">জমা দেওয়ার সময়</dt>
                      <dd className="text-right font-normal tabular-nums text-[#677d70]">
                        {formatSubmissionTime(record.submittedAt)}
                      </dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
