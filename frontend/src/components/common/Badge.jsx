const VARIANT_CLASSES = {
  sky: 'bg-[#F3F0FF] text-[#5B21B6] border-[#DDD6FE]',
  teal: 'bg-[#E6F8F5] text-[#0F766E] border-[#BDECE4]',
  navy: 'bg-[#EEF2FF] text-[#1E1B4B] border-[#C7D2FE]',
  amber: 'bg-[#FFF7E8] text-[#B45309] border-[#FDE2B8]',
  rose: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
  slate: 'bg-[#F6F7FB] text-[#475569] border-[#E4E6F1]',
};

const DOT_CLASSES = {
  sky: 'bg-[#6D28D9]',
  teal: 'bg-[#14B8A6]',
  navy: 'bg-[#1E1B4B]',
  amber: 'bg-[#F59E0B]',
  rose: 'bg-[#F43F5E]',
  slate: 'bg-[#64748B]',
};

export default function Badge({ children, variant = 'slate', dot = false, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.slate
      } ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[variant] || DOT_CLASSES.slate}`} />}
      {children}
    </span>
  );
}
