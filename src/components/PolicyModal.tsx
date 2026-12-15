import { X } from 'lucide-react';
import { POLICIES, PolicyKey } from '../data/products';

interface PolicyModalProps {
  policyKey: PolicyKey | null;
  onClose: () => void;
}

export function PolicyModal({ policyKey, onClose }: PolicyModalProps) {
  if (!policyKey) return null;
  const doc = POLICIES[policyKey];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1D1D1F]/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="policy-modal-title"
    >
      <div className="policy-modal-panel w-full max-w-[640px] max-h-[85vh] overflow-y-auto rounded-3xl p-6 sm:p-8 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/75 pb-4">
          <div>
            <h2
              id="policy-modal-title"
              className="font-display text-2xl sm:text-3xl font-medium text-[#1D1D1F]"
            >
              {doc.title}
            </h2>
            <p className="text-[14px] text-[#57534E] mt-1">{doc.updated}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${doc.title}`}
            className="min-h-[48px] px-3.5 inline-flex items-center gap-1.5 rounded-full solid-surface-btn text-[15px] font-medium text-[#1D1D1F] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>

        <div className="mt-6 space-y-6">
          {doc.sections.map((section) => (
            <div key={section.heading}>
              <h3 className="text-[18px] font-semibold text-[#1D1D1F]">
                {section.heading}
              </h3>
              <p className="mt-1.5 text-[16px] leading-relaxed text-[#57534E]">
                {section.body}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8 pt-4 border-t border-[#E7E2D8] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-6 rounded-full solid-surface-btn text-[#1D1D1F] text-[16px] font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
