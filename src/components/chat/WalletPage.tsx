import React, {useMemo, useRef, useState} from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  ChevronLeft,
  Plus,
  Trash2,
  X,
} from 'lucide-react';

export interface BankCard {
  id: string;
  name: string;
  typeLabel: string;
  bankLabel: string;
  last4: string;
  balance: number;
}

export interface WalletTransaction {
  id: string;
  title: string;
  subtitle: string;
  amount: number; // positive = income/in, negative = expense/out
  balanceAfter: number;
  timeText: string;
}

export interface WalletState {
  balance: number;
  cards: BankCard[];
  transactions: WalletTransaction[];
}

export const WALLET_STORAGE_KEY = 'mini-phone-wallet-v1';

const formatNowShort = (): string => {
  const now = new Date();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${m}/${d} ${hh}:${mm}`;
};

export const formatCurrency = (amount: number): string => {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `¥${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const createInitialWalletState = (): WalletState => ({
  balance: 10000,
  cards: [
    {
      id: 'card-default-0214',
      name: '储蓄卡',
      typeLabel: '储蓄',
      bankLabel: 'PAY',
      last4: '0214',
      balance: 0,
    },
  ],
  transactions: [
    {
      id: 'tx-init',
      title: '初始余额',
      subtitle: '系统自动创建余额账户',
      amount: 10000,
      balanceAfter: 10000,
      timeText: formatNowShort(),
    },
  ],
});

export function loadWalletState(): WalletState {
  try {
    const raw = window.localStorage.getItem(WALLET_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WalletState>;
      if (
        typeof parsed.balance === 'number' &&
        Array.isArray(parsed.cards) &&
        Array.isArray(parsed.transactions)
      ) {
        return parsed as WalletState;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  const initial = createInitialWalletState();
  saveWalletState(initial);
  return initial;
}

export function saveWalletState(state: WalletState): void {
  try {
    window.localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

const GoldWalletGlyph: React.FC = () => (
  <svg
    viewBox="0 0 28 24"
    fill="none"
    className="h-[22px] w-[26px] shrink-0 text-[#e0b84f]"
    aria-hidden="true"
  >
    <rect
      x="1.8"
      y="2.2"
      width="24.4"
      height="19.6"
      rx="5.5"
      stroke="currentColor"
      strokeWidth="2.1"
    />
    <path
      d="M2.2 8.2H25.8"
      stroke="currentColor"
      strokeWidth="1.9"
    />
    <path
      d="M8.8 8.2C8.8 11.4 11.1 13.8 14 13.8C16.9 13.8 19.2 11.4 19.2 8.2"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

const GoldChipSvg: React.FC = () => (
  <svg
    viewBox="0 0 46 34"
    fill="none"
    className="h-[32px] w-[42px] shrink-0"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="walletChipGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#ecd084" />
        <stop offset="50%" stopColor="#c49d46" />
        <stop offset="100%" stopColor="#94712a" />
      </linearGradient>
    </defs>
    <rect
      x="1"
      y="1"
      width="44"
      height="32"
      rx="6"
      fill="url(#walletChipGrad)"
      stroke="#f3dfa3"
      strokeWidth="0.8"
    />
    <path
      d="M1 12H15M31 12H45M1 22H15M31 22H45M15 1V33M31 1V33"
      stroke="#6d531d"
      strokeWidth="1.1"
      strokeOpacity="0.58"
    />
    <rect
      x="18"
      y="9"
      width="10"
      height="16"
      rx="3"
      stroke="#6d531d"
      strokeWidth="1.1"
      strokeOpacity="0.52"
    />
  </svg>
);

const ContactlessGlyph: React.FC = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className="h-[22px] w-[22px] text-[#c79e3c]"
    aria-hidden="true"
  >
    <path
      d="M7.5 8.5C9.3 10.6 9.3 13.4 7.5 15.5"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path
      d="M11.2 6.2C14.1 9.6 14.1 14.4 11.2 17.8"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path
      d="M15 3.8C19 8.4 19 15.6 15 20.2"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

type AmountModalMode =
  | 'deposit'
  | 'withdraw'
  | 'card-in'
  | 'card-out'
  | null;

interface SwipeableTransactionRowProps {
  tx: WalletTransaction;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (txId: string) => void;
}

const SWIPE_DELETE_WIDTH = 72;

const SwipeableTransactionRow: React.FC<SwipeableTransactionRowProps> = ({
  tx,
  isOpen,
  onOpenChange,
  onDelete,
}) => {
  const [dragOffset, setDragOffset] = useState<number | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const baseOffsetRef = useRef(0);
  const lockedAxisRef = useRef<'x' | 'y' | null>(null);
  const elRef = useRef<HTMLDivElement | null>(null);

  const offset = dragOffset !== null ? dragOffset : isOpen ? -SWIPE_DELETE_WIDTH : 0;
  const isPositive = tx.amount >= 0;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    baseOffsetRef.current = isOpen ? -SWIPE_DELETE_WIDTH : 0;
    lockedAxisRef.current = null;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;

    if (lockedAxisRef.current === null) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        lockedAxisRef.current = 'x';
        try {
          elRef.current?.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture errors
        }
      } else {
        lockedAxisRef.current = 'y';
        return;
      }
    }

    if (lockedAxisRef.current !== 'x') return;
    const next = Math.max(-SWIPE_DELETE_WIDTH - 12, Math.min(0, baseOffsetRef.current + dx));
    setDragOffset(next);
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    if (lockedAxisRef.current === 'x') {
      const dx = e.clientX - startXRef.current;
      const finalOffset = Math.max(-SWIPE_DELETE_WIDTH - 12, Math.min(0, baseOffsetRef.current + dx));
      onOpenChange(finalOffset <= -SWIPE_DELETE_WIDTH / 2);
      try {
        elRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    } else if (isOpen && lockedAxisRef.current === null) {
      onOpenChange(false);
    }
    setDragOffset(null);
    lockedAxisRef.current = null;
    pointerIdRef.current = null;
  };

  return (
    <div className="relative overflow-hidden rounded-[14px]">
      {/* Revealed Delete Action */}
      <button
        type="button"
        onClick={() => onDelete(tx.id)}
        aria-label={`删除流水 ${tx.title}`}
        className="absolute inset-y-0 right-0 flex w-[72px] items-center justify-center bg-[#eb4b44] text-[calc(13px*var(--os-font-scale,1))] font-semibold text-white transition hover:bg-[#d9413a] active:bg-[#c83932]"
      >
        删除
      </button>

      {/* Foreground Swipeable Row */}
      <div
        ref={elRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        style={{
          transform: `translateX(${offset}px)`,
          touchAction: 'pan-y',
        }}
        className={`relative flex select-none items-center justify-between gap-3 bg-white py-3 ${
          dragOffset === null ? 'transition-transform duration-200 ease-out' : ''
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full ${
              isPositive
                ? 'bg-[#e6f7ec] text-[#1ea456]'
                : 'bg-[#f3f4f6] text-[#555860]'
            }`}
          >
            {isPositive ? (
              <ArrowDownToLine className="h-[18px] w-[18px]" strokeWidth={2.1} />
            ) : (
              <ArrowUpFromLine className="h-[18px] w-[18px]" strokeWidth={2.1} />
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-[calc(14.5px*var(--os-font-scale,1))] font-semibold text-[#1c1d20]">
              {tx.title}
            </div>
            <div className="mt-0.5 truncate text-[calc(11.5px*var(--os-font-scale,1))] text-[#989aa1] tabular-nums">
              {tx.timeText} · {tx.subtitle}
            </div>
          </div>
        </div>

        <div className="shrink-0 text-right tabular-nums">
          <div
            className={`text-[calc(14.5px*var(--os-font-scale,1))] font-bold ${
              isPositive ? 'text-[#1ea456]' : 'text-[#2c2e33]'
            }`}
          >
            {isPositive ? '+' : '-'}
            {formatCurrency(Math.abs(tx.amount))}
          </div>
          <div className="mt-0.5 text-[calc(11px*var(--os-font-scale,1))] text-[#a2a4ab]">
            余 {formatCurrency(tx.balanceAfter)}
          </div>
        </div>
      </div>
    </div>
  );
};

interface WalletPageProps {
  wallet: WalletState;
  onUpdateWallet: (next: WalletState) => void;
  onBack: () => void;
}

export const WalletPage: React.FC<WalletPageProps> = ({
  wallet,
  onUpdateWallet,
  onBack,
}) => {
  const [selectedCardIdx, setSelectedCardIdx] = useState(0);
  const [amountModal, setAmountModal] = useState<AmountModalMode>(null);
  const [amountInput, setAmountInput] = useState('');
  const [amountError, setAmountError] = useState('');

  const [showAddCardModal, setShowAddCardModal] = useState(false);
  const [newCardName, setNewCardName] = useState('储蓄卡');
  const [newCardBank, setNewCardBank] = useState('PAY');
  const [newCardLast4, setNewCardLast4] = useState('');
  const [newCardBalance, setNewCardBalance] = useState('');

  const [confirmDeleteCardId, setConfirmDeleteCardId] = useState<string | null>(
    null,
  );
  const [openTxId, setOpenTxId] = useState<string | null>(null);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const safeCardIdx =
    wallet.cards.length > 0
      ? Math.min(selectedCardIdx, wallet.cards.length - 1)
      : 0;
  const activeCard = wallet.cards[safeCardIdx] ?? null;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 2000);
  };

  const commitWallet = (next: WalletState) => {
    saveWalletState(next);
    onUpdateWallet(next);
  };

  const modalTitle = useMemo(() => {
    switch (amountModal) {
      case 'deposit':
        return '转入余额';
      case 'withdraw':
        return '余额提现';
      case 'card-in':
        return '转入银行卡';
      case 'card-out':
        return '从银行卡转出';
      default:
        return '';
    }
  }, [amountModal]);

  const handleOpenAmountModal = (mode: AmountModalMode) => {
    setAmountInput('');
    setAmountError('');
    setAmountModal(mode);
  };

  const handleConfirmAmount = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number.parseFloat(amountInput);
    if (!Number.isFinite(num) || num <= 0) {
      setAmountError('请输入大于 0 的有效金额');
      return;
    }
    const value = Math.round(num * 100) / 100;
    const nowText = formatNowShort();

    if (amountModal === 'deposit') {
      const nextBalance = Math.round((wallet.balance + value) * 100) / 100;
      const tx: WalletTransaction = {
        id: `tx-${Date.now()}`,
        title: '余额转入',
        subtitle: '手动充值到余额账户',
        amount: value,
        balanceAfter: nextBalance,
        timeText: nowText,
      };
      commitWallet({
        ...wallet,
        balance: nextBalance,
        transactions: [tx, ...wallet.transactions],
      });
      setAmountModal(null);
      showToast('转入成功');
      return;
    }

    if (amountModal === 'withdraw') {
      if (value > wallet.balance) {
        setAmountError('当前可用余额不足');
        return;
      }
      const nextBalance = Math.round((wallet.balance - value) * 100) / 100;
      const tx: WalletTransaction = {
        id: `tx-${Date.now()}`,
        title: '余额提现',
        subtitle: activeCard
          ? `提现至 ${activeCard.name} (${activeCard.last4})`
          : '从余额账户提现',
        amount: -value,
        balanceAfter: nextBalance,
        timeText: nowText,
      };
      commitWallet({
        ...wallet,
        balance: nextBalance,
        transactions: [tx, ...wallet.transactions],
      });
      setAmountModal(null);
      showToast('提现成功');
      return;
    }

    if (amountModal === 'card-in' && activeCard) {
      if (value > wallet.balance) {
        setAmountError('余额不足，无法转入银行卡');
        return;
      }
      const nextBalance = Math.round((wallet.balance - value) * 100) / 100;
      const nextCards = wallet.cards.map((c) =>
        c.id === activeCard.id
          ? {...c, balance: Math.round((c.balance + value) * 100) / 100}
          : c,
      );
      const tx: WalletTransaction = {
        id: `tx-${Date.now()}`,
        title: `转入${activeCard.name}`,
        subtitle: `余额转入 · 尾号 ${activeCard.last4}`,
        amount: -value,
        balanceAfter: nextBalance,
        timeText: nowText,
      };
      commitWallet({
        balance: nextBalance,
        cards: nextCards,
        transactions: [tx, ...wallet.transactions],
      });
      setAmountModal(null);
      showToast('已转入银行卡');
      return;
    }

    if (amountModal === 'card-out' && activeCard) {
      if (value > activeCard.balance) {
        setAmountError('该银行卡余额不足');
        return;
      }
      const nextBalance = Math.round((wallet.balance + value) * 100) / 100;
      const nextCards = wallet.cards.map((c) =>
        c.id === activeCard.id
          ? {...c, balance: Math.round((c.balance - value) * 100) / 100}
          : c,
      );
      const tx: WalletTransaction = {
        id: `tx-${Date.now()}`,
        title: `${activeCard.name}转出`,
        subtitle: `转入余额账户 · 尾号 ${activeCard.last4}`,
        amount: value,
        balanceAfter: nextBalance,
        timeText: nowText,
      };
      commitWallet({
        balance: nextBalance,
        cards: nextCards,
        transactions: [tx, ...wallet.transactions],
      });
      setAmountModal(null);
      showToast('已转出至余额');
    }
  };

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedLast4 =
      newCardLast4.replace(/\D/g, '').slice(-4) ||
      String(Math.floor(1000 + Math.random() * 9000));
    const initBal = Number.parseFloat(newCardBalance);
    const safeBal =
      Number.isFinite(initBal) && initBal > 0
        ? Math.round(initBal * 100) / 100
        : 0;

    const card: BankCard = {
      id: `card-${Date.now()}`,
      name: newCardName.trim() || '储蓄卡',
      typeLabel: newCardName.includes('信用') ? '信用' : '储蓄',
      bankLabel: (newCardBank.trim() || 'PAY').toUpperCase(),
      last4: cleanedLast4,
      balance: safeBal,
    };
    const nextCards = [...wallet.cards, card];
    commitWallet({
      ...wallet,
      cards: nextCards,
    });
    setSelectedCardIdx(nextCards.length - 1);
    setNewCardName('储蓄卡');
    setNewCardBank('PAY');
    setNewCardLast4('');
    setNewCardBalance('');
    setShowAddCardModal(false);
    showToast('已新增银行卡');
  };

  const handleConfirmDeleteCard = () => {
    if (!confirmDeleteCardId) return;
    const nextCards = wallet.cards.filter((c) => c.id !== confirmDeleteCardId);
    commitWallet({
      ...wallet,
      cards: nextCards,
    });
    setSelectedCardIdx((idx) =>
      Math.max(0, Math.min(idx, nextCards.length - 1)),
    );
    setConfirmDeleteCardId(null);
    showToast('删除成功');
  };

  const handleDeleteTransaction = (txId: string) => {
    const nextTransactions = wallet.transactions.filter((t) => t.id !== txId);
    commitWallet({
      ...wallet,
      transactions: nextTransactions,
    });
    if (openTxId === txId) {
      setOpenTxId(null);
    }
    showToast('删除成功');
  };

  return (
    <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#f7f8fa] text-[#1c1c1e] px-5 pb-7 pt-11">
      {/* Header */}
      <header className="flex h-[48px] shrink-0 items-center justify-between px-4 -mx-5 -mt-11 pt-11 mb-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回微信主页"
          className="glass-surface flex min-h-[40px] items-center gap-1 rounded-full px-3.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#3d4753] transition hover:bg-white/75 active:scale-95"
        >
          <ChevronLeft className="h-[16px] w-[16px]" strokeWidth={2.2} />
          <span>返回</span>
        </button>

        <h1 className="text-[calc(18px*var(--os-font-scale,1))] font-semibold tracking-[0.02em] text-[#45484f]">
          余额管理
        </h1>

        <div className="h-[38px] w-[38px]" aria-hidden="true" />
      </header>

      {/* Scrollable Content */}
      <main className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-10 pt-2">
        {/* Top Blue Balance Card */}
        <section
          className="rounded-[26px] border border-white/80 p-5 shadow-[0_8px_24px_-14px_rgba(66,118,196,0.22)]"
          style={{
            background:
              'linear-gradient(155deg, #eef5ff 0%, #e5effd 55%, #eaf3ff 100%)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[calc(11.5px*var(--os-font-scale,1))] font-medium tracking-[0.14em] text-[#5e6a7c]">
              REAL BALANCE
            </span>
            <span className="text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#5e6a7c]">
              {wallet.cards.length}张银行卡
            </span>
          </div>

          <div className="mt-2 font-serif text-[calc(28px*var(--os-font-scale,1))] font-bold tracking-[0.01em] text-[#1a2230] tabular-nums">
            {formatCurrency(wallet.balance)}
          </div>

          <p className="mt-1.5 text-[calc(13px*var(--os-font-scale,1))] text-[#5d6878]">
            红包、转账与余额支付默认使用这里
          </p>

          <div className="mt-5 flex items-center justify-between gap-2">
            <span className="text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#5d6878]">
              {wallet.transactions.length} 条流水
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenAmountModal('deposit')}
                className="flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[calc(13px*var(--os-font-scale,1))] font-semibold text-[#2d6fe8] shadow-[0_2px_10px_rgba(45,111,232,0.08)] transition hover:bg-[#f8fbff] active:scale-95"
              >
                <ArrowDownToLine className="h-[14px] w-[14px]" strokeWidth={2.2} />
                <span>转入</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenAmountModal('withdraw')}
                className="flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[calc(13px*var(--os-font-scale,1))] font-semibold text-[#2d6fe8] shadow-[0_2px_10px_rgba(45,111,232,0.08)] transition hover:bg-[#f8fbff] active:scale-95"
              >
                <ArrowUpFromLine className="h-[14px] w-[14px]" strokeWidth={2.2} />
                <span>提现</span>
              </button>
            </div>
          </div>
        </section>

        {/* Bank Cards Header */}
        <div className="mt-6 flex items-center justify-between px-0.5">
          <h2 className="text-[calc(16.5px*var(--os-font-scale,1))] font-bold text-[#1c1d20]">银行卡</h2>
          <button
            type="button"
            onClick={() => setShowAddCardModal(true)}
            className="flex items-center gap-1.5 rounded-full bg-[#3a3a3d] px-4 py-2 text-[calc(12.5px*var(--os-font-scale,1))] font-semibold text-white shadow-[0_4px_12px_rgba(0,0,0,0.12)] transition hover:bg-[#2a2a2d] active:scale-95"
          >
            <Plus className="h-[14px] w-[14px]" strokeWidth={2.3} />
            <span>新增卡</span>
          </button>
        </div>

        {/* Dark Dotted Bank Card Carousel */}
        {wallet.cards.length > 0 ? (
          <div className="no-scrollbar mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 pr-4">
            {wallet.cards.map((card, idx) => {
              const isSelected = idx === safeCardIdx;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setSelectedCardIdx(idx)}
                  style={{
                    backgroundColor: '#1d1e20',
                    backgroundImage:
                      'radial-gradient(rgba(255,255,255,0.085) 1.5px, transparent 1.5px), radial-gradient(ellipse 80% 70% at 50% 42%, rgba(255,255,255,0.06), transparent 72%)',
                    backgroundSize: '12px 12px, 100% 100%',
                  }}
                  className={`relative w-[282px] shrink-0 snap-start rounded-[22px] p-5 text-left text-white transition active:scale-[0.99] ${
                    isSelected
                      ? 'shadow-[0_14px_30px_-10px_rgba(0,0,0,0.45)]'
                      : 'opacity-80 shadow-[0_8px_18px_-10px_rgba(0,0,0,0.28)]'
                  }`}
                >
                  {/* Top Row */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <GoldWalletGlyph />
                      <div>
                        <div className="font-serif text-[calc(16px*var(--os-font-scale,1))] font-bold tracking-[0.06em] text-white/95">
                          CHAT WALLET
                        </div>
                        <div className="mt-0.5 font-mono text-[calc(8.5px*var(--os-font-scale,1))] tracking-[0.14em] text-white/45">
                          REAL BALANCE
                        </div>
                      </div>
                    </div>
                    <span className="border-b border-[#b98a2c]/60 pb-0.5 text-[calc(11px*var(--os-font-scale,1))] font-medium text-[#d7a846]">
                      {card.typeLabel}
                    </span>
                  </div>

                  {/* Chip & Contactless */}
                  <div className="mt-4 flex items-center justify-between pr-1">
                    <GoldChipSvg />
                    <ContactlessGlyph />
                  </div>

                  {/* Card Number */}
                  <div className="mt-4 flex items-center gap-3.5 font-mono text-[calc(15px*var(--os-font-scale,1))] tracking-[0.16em] text-white/85 tabular-nums">
                    <span>****</span>
                    <span>****</span>
                    <span>****</span>
                    <span className="font-semibold text-white">{card.last4}</span>
                  </div>

                  {/* Bottom Info Strip */}
                  <div className="mt-4 flex items-end justify-between">
                    <div className="flex items-end gap-5">
                      <div>
                        <div className="font-mono text-[calc(8px*var(--os-font-scale,1))] tracking-[0.12em] text-white/45">
                          CARD NAME
                        </div>
                        <div className="mt-0.5 text-[calc(12px*var(--os-font-scale,1))] font-semibold text-white/95">
                          {card.name}
                        </div>
                      </div>
                      <div>
                        <div className="font-mono text-[calc(8px*var(--os-font-scale,1))] tracking-[0.12em] text-white/45">
                          BALANCE
                        </div>
                        <div className="mt-0.5 text-[calc(12.5px*var(--os-font-scale,1))] font-semibold text-white/95 tabular-nums">
                          {formatCurrency(card.balance)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-[calc(8px*var(--os-font-scale,1))] tracking-[0.12em] text-[#d7a846]/80">
                        BANK
                      </div>
                      <div className="mt-0.5 font-sans text-[calc(14px*var(--os-font-scale,1))] font-bold italic tracking-[0.06em] text-white">
                        {card.bankLabel}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 rounded-[22px] border border-dashed border-black/15 bg-white/70 px-5 py-9 text-center text-[calc(13px*var(--os-font-scale,1))] text-[#8a8b92]">
            暂无银行卡，点击右上角「+ 新增卡」添加
          </div>
        )}

        {/* Active Card Balance & Actions Card */}
        {activeCard && (
          <section className="mt-4 rounded-[26px] bg-white p-5 shadow-[0_2px_14px_rgba(0,0,0,0.03)]">
            <div className="text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#92949b]">
              当前银行卡余额
            </div>
            <div className="mt-1.5 text-[calc(24px*var(--os-font-scale,1))] font-bold text-[#1c1d20] tabular-nums">
              {formatCurrency(activeCard.balance)}
            </div>
            <div className="mt-1 text-[calc(12.5px*var(--os-font-scale,1))] text-[#8f9198] tabular-nums">
              {activeCard.name} · **** **** **** {activeCard.last4}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => handleOpenAmountModal('card-in')}
                className="flex h-[44px] items-center justify-center gap-1 rounded-[16px] bg-[#eaf9ee] text-[calc(12.5px*var(--os-font-scale,1))] font-semibold text-[#1e9e54] transition hover:bg-[#dff5e6] active:scale-[0.98]"
              >
                <ArrowDownToLine className="h-[14px] w-[14px]" strokeWidth={2.2} />
                <span>转入账户</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenAmountModal('card-out')}
                className="flex h-[44px] items-center justify-center gap-1 rounded-[16px] bg-[#f1f2f4] text-[calc(12.5px*var(--os-font-scale,1))] font-semibold text-[#2d2f34] transition hover:bg-[#e7e8ec] active:scale-[0.98]"
              >
                <ArrowUpFromLine className="h-[14px] w-[14px]" strokeWidth={2.2} />
                <span>转出账户</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmDeleteCardId(activeCard.id)}
                className="flex h-[44px] items-center justify-center gap-1 rounded-[16px] bg-[#fff0ef] text-[calc(12.5px*var(--os-font-scale,1))] font-semibold text-[#eb4b44] transition hover:bg-[#ffe5e3] active:scale-[0.98]"
              >
                <Trash2 className="h-[14px] w-[14px]" strokeWidth={2.1} />
                <span>删除</span>
              </button>
            </div>
          </section>
        )}

        {/* Transactions History Card */}
        <section className="mt-4 rounded-[26px] bg-white p-5 shadow-[0_2px_14px_rgba(0,0,0,0.03)]">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[calc(16px*var(--os-font-scale,1))] font-bold text-[#1c1d20]">流水</h2>
            <span className="truncate text-[calc(11.5px*var(--os-font-scale,1))] text-[#9b9da4]">
              余额、银行卡与购物付款实时同步
            </span>
          </div>

          <div className="mt-4 flex flex-col divide-y divide-[#f2f3f5]">
            {wallet.transactions.length > 0 ? (
              wallet.transactions.map((tx) => (
                <SwipeableTransactionRow
                  key={tx.id}
                  tx={tx}
                  isOpen={openTxId === tx.id}
                  onOpenChange={(open) =>
                    setOpenTxId((curr) =>
                      open ? tx.id : curr === tx.id ? null : curr,
                    )
                  }
                  onDelete={handleDeleteTransaction}
                />
              ))
            ) : (
              <div className="py-6 text-center text-[calc(13px*var(--os-font-scale,1))] text-[#9b9da4]">
                暂无流水记录
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Deposit / Withdraw / Transfer Modal */}
      {amountModal && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/30 p-5 backdrop-blur-[2px]"
          onClick={() => setAmountModal(null)}
        >
          <form
            onSubmit={handleConfirmAmount}
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in w-full max-w-[300px] rounded-[24px] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                {modalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setAmountModal(null)}
                aria-label="关闭"
                className="text-[#8a8a8f] hover:text-[#1d1d1f]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <div className="flex items-center rounded-[14px] bg-[#f4f5f7] px-3.5">
                <span className="text-[calc(18px*var(--os-font-scale,1))] font-bold text-[#1d1d1f]">¥</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  autoFocus
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    setAmountError('');
                  }}
                  placeholder="0.00"
                  className="h-[46px] w-full bg-transparent pl-2 text-[calc(20px*var(--os-font-scale,1))] font-bold text-[#1d1d1f] placeholder-[#b0b2b8] tabular-nums focus:outline-none"
                />
              </div>
              {amountError && (
                <p className="mt-2 text-[calc(12px*var(--os-font-scale,1))] text-[#e04f44]">{amountError}</p>
              )}
              <p className="mt-2 text-[calc(11.5px*var(--os-font-scale,1))] text-[#8f9198] tabular-nums">
                当前可用余额：{formatCurrency(wallet.balance)}
              </p>
            </div>

            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setAmountModal(null)}
                className="flex-1 rounded-[14px] bg-[#f2f3f5] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#525256]"
              >
                取消
              </button>
              <button
                type="submit"
                className="flex-1 rounded-[14px] bg-[#1f2024] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-semibold text-white"
              >
                确定
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Bank Card Modal */}
      {showAddCardModal && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/30 p-5 backdrop-blur-[2px]"
          onClick={() => setShowAddCardModal(false)}
        >
          <form
            onSubmit={handleAddCard}
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in w-full max-w-[300px] rounded-[24px] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
                新增银行卡
              </h3>
              <button
                type="button"
                onClick={() => setShowAddCardModal(false)}
                aria-label="关闭"
                className="text-[#8a8a8f] hover:text-[#1d1d1f]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3">
              <input
                type="text"
                value={newCardName}
                onChange={(e) => setNewCardName(e.target.value)}
                placeholder="卡名称（例如：储蓄卡）"
                className="h-[42px] w-full rounded-[14px] bg-[#f4f5f7] px-3.5 text-[calc(14px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newCardBank}
                  onChange={(e) => setNewCardBank(e.target.value)}
                  placeholder="标识（PAY）"
                  className="h-[42px] w-full rounded-[14px] bg-[#f4f5f7] px-3.5 text-[calc(14px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] focus:outline-none"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={newCardLast4}
                  onChange={(e) => setNewCardLast4(e.target.value)}
                  placeholder="尾号 4 位"
                  className="h-[42px] w-full rounded-[14px] bg-[#f4f5f7] px-3.5 text-[calc(14px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] tabular-nums focus:outline-none"
                />
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                value={newCardBalance}
                onChange={(e) => setNewCardBalance(e.target.value)}
                placeholder="初始卡内余额（默认 0.00）"
                className="h-[42px] w-full rounded-[14px] bg-[#f4f5f7] px-3.5 text-[calc(14px*var(--os-font-scale,1))] text-[#1d1d1f] placeholder-[#9a9aa0] tabular-nums focus:outline-none"
              />
            </div>

            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowAddCardModal(false)}
                className="flex-1 rounded-[14px] bg-[#f2f3f5] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#525256]"
              >
                取消
              </button>
              <button
                type="submit"
                className="flex-1 rounded-[14px] bg-[#1f2024] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-semibold text-white"
              >
                添加
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Bank Card Modal */}
      {confirmDeleteCardId && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/35 p-6 backdrop-blur-[2px]"
          onClick={() => setConfirmDeleteCardId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-os-fade-in w-full max-w-[280px] rounded-[22px] bg-white px-5 pb-4 pt-5 text-center shadow-2xl"
          >
            <h3 className="text-[calc(16.5px*var(--os-font-scale,1))] font-semibold text-[#1d1d1f]">
              确认删除
            </h3>
            <p className="mt-2 text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#6b6d74]">
              确定要删除这张银行卡吗？删除后无法恢复。
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteCardId(null)}
                className="flex-1 rounded-[12px] bg-[#f2f2f5] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#525256]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteCard}
                className="flex-1 rounded-[12px] bg-[#e04f44] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-semibold text-white"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* System Toast Feedback */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="animate-os-fade-in pointer-events-none absolute left-1/2 top-[76px] z-50 -translate-x-1/2"
        >
          <div className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#1f2024]/90 px-4 py-2 text-[calc(13px*var(--os-font-scale,1))] font-medium text-white shadow-[0_8px_22px_rgba(0,0,0,0.22)] backdrop-blur-md">
            <Check className="h-[14px] w-[14px] text-[#4ade80]" strokeWidth={2.5} />
            <span>{toastMsg}</span>
          </div>
        </div>
      )}
    </div>
  );
};
