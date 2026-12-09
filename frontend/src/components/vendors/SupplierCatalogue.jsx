import { useEffect, useState } from 'react';
import { confirmOffer, fetchCatalogue, importCatalogue } from '../../services/procurementApi';
import OfferForm from './OfferForm';
import '../../pages/workspace.css';

const required = ['quantity','stock','unitPrice','tax','shipping','currency','deliveryDays','paymentTerms','validUntil','source'];

export default function SupplierCatalogue({ onImport }) {
  const [rows, setRows] = useState([]);
  const [preview, setPreview] = useState(null);
  const [csv, setCsv] = useState('');
  const [mapping, setMapping] = useState({});
  const [dirty, setDirty] = useState(false);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState(false);
  const load = async () => setRows(await fetchCatalogue());
  useEffect(() => { load().catch(err => setError(err.message)); }, []);
  async function parse(mode, source, columns) {
    setWorking(true); setError(''); setNotice('');
    try {
      const result = await importCatalogue(source, columns, mode);
      setPreview(result); setMapping(result.mapping); setDirty(false);
      if (mode === 'import') {
        setNotice(result.imported + ' pending offers saved.');
        setPreview(null); setCsv('');
        await load(); await onImport();
      }
    } catch (err) { setError(err.message); }
    finally { setWorking(false); }
  }
  return <section className="evaluation">
    <h2>Supplier catalogue</h2>
    <p>Import vendor offers once. Confirm current prices, quantities and supplier evidence before reuse.</p>
    <label className="run-picker">Preview a vendor CSV
      <input type="file" accept=".csv,text/csv" disabled={working} onChange={async e => {
        const file = e.target.files?.[0]; if (!file) return;
        setPreview(null); setMapping({}); setSelected(null);
        if (file.size > 2000000) { setError('Choose a CSV under 2 MB.'); return; }
        const contents = await file.text(); setCsv(contents); await parse('preview', contents, {});
      }} />
    </label>
    {preview && <>
      <details><summary>Map CSV columns</summary><div className="offer-inputs">{Object.keys(preview.mapping).map(k =>
        <label key={k}>{k}<select value={preview.headers.includes(mapping[k]) ? mapping[k] : ''} onChange={e => {setMapping({...mapping,[k]:e.target.value}); setDirty(true);}}>
          <option value="">Unmapped</option>{preview.headers.map(h => <option key={h}>{h}</option>)}
        </select></label>)}</div></details>
      <div className="max-h-64 overflow-auto"><table className="w-full text-left text-sm"><thead><tr><th>Row</th><th>Supplier / item</th><th>Import check</th></tr></thead>
        <tbody>{preview.rows.map(r => <tr key={r.line}><td>{r.line}</td><td>{r.vendor} · {r.item}</td><td>{r.status} {r.errors.join(', ')} {r.missing.length > 0 && '· Missing ' + r.missing.join(', ')}</td></tr>)}</tbody></table></div>
      <div><button disabled={working} className="review-secondary" onClick={() => parse('preview', csv, mapping)}>Update preview</button>{' '}
        <button disabled={working || dirty || !preview.rows.length || preview.rows.some(r => r.errors.length)} className="review-primary" onClick={() => parse('import', csv, mapping)}>Import pending offers</button></div>
    </>}
    {error && <p className="review-error" role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {rows.length > 0 && <label className="run-picker">Review an offer<select value={selected || ''} onChange={e => setSelected(e.target.value)}>
      <option value="">Choose supplier and item</option>{rows.map(r => <option key={r.id} value={r.id}>{r.vendor} · {r.item} · {r.reference} · {r.verified ? 'Confirmed' : 'Pending'}</option>)}
    </select></label>}
    {rows.filter(r => r.id === selected).map(r => <OfferForm key={r.id} initial={r.terms} missing={required.filter(k => r.terms[k] == null || r.terms[k] === '')}
      onSave={async terms => { await confirmOffer(r.id, terms); setSelected(null); setNotice('Current supplier terms confirmed.'); await load(); }} />)}
  </section>;
}
