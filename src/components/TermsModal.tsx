import { useEffect } from 'react';
import { ShieldCheck, X } from 'lucide-react';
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="terms-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-[12px] border border-[#e5e7eb] bg-white text-[#111827] shadow-[0_20px_50px_rgba(0,0,0,0.16)]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#eceff4] px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#eef6fb] text-[#2994c1]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="terms-modal-title" className="text-[18px] font-bold tracking-tight">
                    {t.title}
                  </h2>
                  <p className="text-[13px] text-[#6b7280]">{t.subtitle}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={t.closeBtn}
                className="flex h-[40px] w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#6b7280] transition-colors hover:bg-[#f3f4f6] hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d192b]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto px-5 py-4">
              {t.sections.map((section) => (
                <div key={section.heading} className="space-y-1">
                  <h3 className="text-[14.5px] font-bold text-[#0d192b]">{section.heading}</h3>
                  <p className="text-[13.5px] leading-relaxed text-[#4b5563]">{section.body}</p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#eceff4] bg-[#f9fafb] px-5 py-3.5">
              <button
                type="button"
                onClick={onClose}
                className="h-[40px] cursor-pointer rounded-[8px] border border-[#d1d5db] bg-white px-4 text-sm font-medium text-[#374151] transition-colors hover:bg-[#f3f4f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d192b] whitespace-nowrap shrink-0"
              >
                {t.closeBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  onAccept();
                  onClose();
                }}
                className="h-[40px] cursor-pointer rounded-[8px] bg-[#0d192b] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#172740] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d192b] whitespace-nowrap shrink-0"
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
