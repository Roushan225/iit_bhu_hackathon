import { cloneElement, isValidElement, useId } from 'react';

const BASE_INPUT_CLASS =
  'w-full rounded-xl border border-[#DCE7F5] bg-[#FAFBFD] px-3.5 py-2.5 text-sm text-[#13294B] placeholder:text-slate-400 transition duration-150 focus:border-[#5B9BF3] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#5B9BF3]/12';

export function FormField({ label, required, error, hint, children }) {
  const id = useId();
  const control = isValidElement(children) && [TextInput, SelectInput, TextAreaInput].includes(children.type);
  const fieldId = control ? children.props.id || id : undefined;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={fieldId} className="block text-xs font-semibold text-[#1E3A5F]">
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
      )}
      {control ? cloneElement(children, {
        id: fieldId,
        'aria-required': required || undefined,
        'aria-invalid': Boolean(error),
        'aria-describedby': error || hint ? id + '-note' : undefined,
      }) : children}
      {hint && !error && <p id={id + '-note'} className="text-[11px] text-slate-500">{hint}</p>}
      {error && <p id={id + '-note'} className="text-[11px] font-medium text-rose-600">{error}</p>}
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
