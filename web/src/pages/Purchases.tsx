import { useEffect, useState } from 'react';
import { api, egp, session } from '../api';
export default function Purchases() {
  const u = session()!.user; const [rows, setRows] = useState<any[]>([]); const [sup, setSup] = useState<any[]>([]); const [prods, setProds] = useState<any[]>([]);
  const [s, setS] = useState(''); const [p, setP] = useState(''); const [qty, setQty] = useState(10); const [cost, setCost] = useState(0); const [paid, setPaid] = useState(0); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const load = () => api<any[]>('purchases').then(setRows);
  useEffect(() => { load(); api<any[]>('catalog/suppliers').then(setSup); api<any[]>(`catalog/products?branchId=${u.branchId ?? 1}`).then(setProds); }, []);
  async function save() { setErr(''); setMsg(''); try { const r = await api<any>('purchases', { supplierId: +s, branchId: u.branchId ?? 1, items: [{ productId: +p, qty, cost }], paid }); setMsg(`Purchase ${r.number} received. Stock updated. Supplier balance ${egp(r.supplierBalance)}.`); load(); } catch (e: any) { setErr(e.message); } }
  return (<><div className="page-head"><div><h1>Purchases</h1><p className="muted small" style={{ margin: '4px 0 0' }}>Receive stock from suppliers. Product cost becomes the weighted average.</p></div></div>
    <div className="card pad stack" style={{ marginBottom: 16 }}>{err && <div className="error">{err}</div>}{msg && <div className="ok">{msg}</div>}
      <div className="row"><div className="field" style={{ flex: 1, minWidth: 180 }}><label>Supplier</label><select className="input" value={s} onChange={e => setS(e.target.value)}><option value="">Choose</option>{sup.map(x => <option key={x.id} value={x.id}>{x.name} (we owe {egp(x.balance)})</option>)}</select></div>
        <div className="field" style={{ flex: 1, minWidth: 180 }}><label>Product</label><select className="input" value={p} onChange={e => { setP(e.target.value); setCost(prods.find(x => x.id === +e.target.value)?.cost ?? 0); }}><option value="">Choose</option>{prods.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
        <div className="field" style={{ width: 90 }}><label>Qty</label><input className="input" type="number" value={qty} onChange={e => setQty(+e.target.value)} /></div>
        <div className="field" style={{ width: 120 }}><label>Unit cost</label><input className="input" type="number" value={cost} onChange={e => setCost(+e.target.value)} /></div>
        <div className="field" style={{ width: 120 }}><label>Paid now</label><input className="input" type="number" value={paid} onChange={e => setPaid(+e.target.value)} /></div>
        <button className="btn" disabled={!s || !p} onClick={save}>Receive stock</button></div></div>
    <div className="card table-wrap"><table className="grid"><thead><tr><th>Number</th><th>Supplier</th><th>Total</th><th>Paid</th><th>Date</th></tr></thead><tbody>{rows.map(r => <tr key={r.id}><td className="mono">{r.number}</td><td>{r.supplier}</td><td>{egp(r.total)}</td><td>{egp(r.paid)}</td><td>{new Date(r.createdAt).toLocaleDateString()}</td></tr>)}{rows.length === 0 && <tr><td colSpan={5} className="muted">No purchases yet.</td></tr>}</tbody></table></div></>);
}
