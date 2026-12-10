import { useEffect, useRef, useState } from 'react';

const fields = {
  unitPrice: ['Unit price', 'number'], currency: ['Currency', 'text'], quantity: ['Quoted quantity', 'number'],
  stock: ['Supplier stock', 'number'], tax: ['Total tax', 'number'], shipping: ['Total shipping', 'number'],
  deliveryDays: ['Delivery days', 'number'], paymentTerms: ['Payment terms', 'text'],
  validUntil: ['Valid through', 'date'], source: ['Supplier evidence reference', 'text'],
  location: ['Delivery location', 'text'], specifications: ['Quoted specifications', 'text'],
  warrantyMonths: ['Warranty months', 'number'],
};

export default function OfferForm({ initial, missing = [], onSave, allowReuse = false }) {
  const [values, setValues] = useState(initial || {});
  const [editAll, setEditAll] = useState(false);
  const [reuse, setReuse] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const inFlightRef = useRef(false);

  useEffect(() => {
    setValues(initial || {});
    setConfirmed(false);
    setReuse(false);
    setError('');
  }, [initial]);

  async function submit(event) {
    event.preventDefault();
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setWorking(true);
    setError('');
    try {
      const terms = Object.fromEntries(Object.entries(values).filter(([, value]) => value !== '' && value != null));
      await onSave(terms, reuse);
    } catch (err) { setError(err.message); }
    finally {
      inFlightRef.current = false;
      setWorking(false);
    }
  }
  return <form className="offer-form" onSubmit={submit}>
    <dl className="offer-summary">{Object.entries(fields).filter(([k]) => !editAll && !missing.includes(k) && values[k] != null).map(([k, [label]]) =>
      <div key={k}><dt>{label}</dt><dd>{values[k]}</dd></div>)}</dl>
    <button type="button" className="text-left text-xs font-semibold text-[#2DD4BF] underline hover:text-[#5EEAD4]" onClick={() => setEditAll(!editAll)}>{editAll ? 'Show required fields' : 'Edit all terms'}</button>
    <div className="offer-inputs">{Object.entries(fields).filter(([k]) => editAll || missing.includes(k)).map(([k, [label, type]]) =>
      <label key={k}>{label}<input type={type} value={values[k] ?? ''} min={type === 'number' ? 0 : undefined}
        step={['tax','shipping','unitPrice'].includes(k) ? '0.01' : undefined}
        required={missing.includes(k)} onChange={(e) => setValues({...values, [k]:e.target.value})} /></label>)}</div>
    <label><input type="checkbox" required checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /> I checked these terms against current supplier evidence.</label>
    {allowReuse && <label><input type="checkbox" checked={reuse} onChange={e => setReuse(e.target.checked)} /> Supplier permits reuse for this quantity and delivery scope until expiry.</label>}
    {error && <p role="alert" className="review-error">{error}</p>}
    <button type="submit" aria-busy={working} className="review-primary" disabled={working || !confirmed}>{working ? 'Saving…' : allowReuse ? 'Save and resume evaluation' : 'Confirm catalogue offer'}</button>
  </form>;
}
