const VARIANT_CLASSES = {
  sky: 'bg-[#EAF3EF] text-[#175240] border-[#CEE2D8]',
  teal: 'bg-[#E6F4EE] text-[#175240] border-[#C5E2D4]',
  navy: 'bg-[#F0F4F2] text-[#16231E] border-[#D8E1DC]',
  violet: 'bg-[#EAF3EF] text-[#175240] border-[#C5E2D4]',
  amber: 'bg-[#FEF7E8] text-[#B45309] border-[#FDE2B8]',
  rose: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
  slate: 'bg-[#F5F7F6] text-[#4E5E58] border-[#E2E7E4]',
};

const DOT_CLASSES = {
  sky: 'bg-[#175240]',
  teal: 'bg-[#1B6B50]',
  navy: 'bg-[#16231E]',
  violet: 'bg-[#175240]',
  amber: 'bg-[#D97706]',
  rose: 'bg-[#E11D48]',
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
