import { useEffect } from 'react';
import { X, ShieldCheck } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { TranslationBundle } from '../i18n/translations';

interface TermsModalProps {
  open: boolean;
  onClose: () => void;
  onAccept: () => void;
  t: TranslationBundle['termsModal'];
}

export function TermsModal({ open, onClose, onAccept, t }: TermsModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="terms-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="glass-modal flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-[24px] text-white"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/15 px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/20 text-[#53f06a]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="terms-modal-title" className="text-xl font-bold tracking-tight">
                    {t.title}
                  </h2>
                  <p className="text-sm text-white/75">{t.subtitle}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t.closeBtn}
                className="flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ce83b]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 overflow-y-auto px-6 py-5">
              {t.sections.map((section) => (
                <div key={section.heading} className="space-y-1.5">
                  <h3 className="text-[15px] font-semibold text-[#8bf556]">{section.heading}</h3>
                  <p className="text-[14.5px] leading-relaxed text-white/85">{section.body}</p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-white/15 px-6 py-4">
              <button
                type="button"
                onClick={onClose}
                className="h-[44px] cursor-pointer rounded-xl border border-white/25 px-4 text-sm font-medium text-white/90 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ce83b] whitespace-nowrap shrink-0"
              >
                {t.closeBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  onAccept();
                  onClose();
                }}
                className="btn-emerald-gradient h-[44px] cursor-pointer rounded-xl px-5 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap shrink-0"
              >
                {t.acceptBtn}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
