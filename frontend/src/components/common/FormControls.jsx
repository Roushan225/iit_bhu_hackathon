import { cloneElement, isValidElement, useId } from 'react';

const BASE_INPUT_CLASS =
  'w-full rounded-xl border border-white/[0.1] bg-[#06070A] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 transition duration-150 focus:border-[#2DD4BF]/60 focus:bg-[#090B10] focus:outline-none focus:ring-2 focus:ring-[#2DD4BF]/15';

export function FormField({ label, required, error, hint, children }) {
  const id = useId();
  const control = isValidElement(children) && [TextInput, SelectInput, TextAreaInput].includes(children.type);
  const fieldId = control ? children.props.id || id : undefined;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={fieldId} className="block text-xs font-semibold text-slate-300">
          {label}
          {required && <span className="ml-0.5 text-rose-400">*</span>}
        </label>
      )}
      {control ? cloneElement(children, {
        id: fieldId,
        'aria-required': required || undefined,
        'aria-invalid': Boolean(error),
        'aria-describedby': error || hint ? id + '-note' : undefined,
      }) : children}
      {hint && !error && <p id={id + '-note'} className="text-[11px] text-slate-400">{hint}</p>}
      {error && <p id={id + '-note'} className="text-[11px] font-medium text-rose-400">{error}</p>}
    </div>
  );
}

export function TextInput({ className = '', ...props }) {
  return <input className={`${BASE_INPUT_CLASS} ${className}`} {...props} />;
}

export function SelectInput({ className = '', children, ...props }) {
  return (
    <select className={`${BASE_INPUT_CLASS} ${className}`} {...props}>
      {children}
    </select>
  );
}

export function TextAreaInput({ className = '', ...props }) {
  return <textarea className={`${BASE_INPUT_CLASS} resize-y ${className}`} {...props} />;
}
