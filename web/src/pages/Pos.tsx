import { useEffect, useMemo, useState } from 'react';
import { api, egp, enqueue, NetworkError, queued, session, syncQueue } from '../api';

export default function Pos() {
  const u = session()!.user;
  const [products, setProducts] = useState<any[]>([]); const [q, setQ] = useState(''); const [cart, setCart] = useState<Record<number, number>>({});
  const [customers, setCustomers] = useState<any[]>([]); const [customer, setCustomer] = useState(''); const [method, setMethod] = useState('Cash'); const [discount, setDiscount] = useState(0);
  const [down, setDown] = useState(0); const [months, setMonths] = useState(6); const [msg, setMsg] = useState(''); const [err, setErr] = useState(''); const [pending, setPending] = useState(queued().length);
  const [branches, setBranches] = useState<any[]>([]); const [branch, setBranch] = useState(u.branchId ?? 1);
  const load = () => api<any[]>(`catalog/products?branchId=${branch}&q=${encodeURIComponent(q)}`).then(setProducts).catch(() => {});
  useEffect(() => { load(); }, [q, branch]);
  useEffect(() => { api<any[]>('catalog/customers').then(setCustomers); if (u.role === 'Owner') api<any[]>('catalog/branches').then(setBranches); }, []);
  const lines = useMemo(() => Object.entries(cart).map(([id, qty]) => ({ p: products.find(p => p.id === +id), qty })).filter(l => l.p), [cart, products]);
  const subtotal = lines.reduce((a, l) => a + l.qty * l.p.price, 0); const total = Math.max(0, subtotal - discount);
  const add = (p: any) => setCart(c => ({ ...c, [p.id]: Math.min(p.qty, (c[p.id] ?? 0) + 1) }));
  const dec = (id: number) => setCart(c => { const n = { ...c, [id]: (c[id] ?? 0) - 1 }; if (n[id] <= 0) delete n[id]; return n; });
  async function sync() { const r = await syncQueue(); setPending(queued().length); setMsg(`Synced ${r.sent} offline sale(s)${r.failed ? `, ${r.failed} rejected by the server` : ''}.`); load(); }
  async function checkout() {
    setErr(''); setMsg('');
    const sale = { clientId: crypto.randomUUID(), branchId: branch, customerId: customer ? +customer : null, items: lines.map(l => ({ productId: l.p.id, qty: l.qty })), discount, method, paid: method === 'Installment' ? down : null, installmentMonths: method === 'Installment' ? months : null };
    try { const r = await api<any>('sales', sale); setMsg(`Sale ${r.number} saved. Total ${egp(r.total)}.`); setCart({}); setDiscount(0); load(); }
    catch (e: any) { if (e instanceof NetworkError) { enqueue(sale); setPending(queued().length); setMsg('Offline: sale saved on this device and will sync when the connection is back.'); setCart({}); setDiscount(0); } else setErr(e.message); }
  }
  const credit = method === 'Credit' || method === 'Installment';
  return (<>
    <div className="page-head"><div><h1>Point of sale</h1><p className="muted small" style={{ margin: '4px 0 0' }}>Tap a product to add it. Stock is checked on the server.</p></div>
      <div className="row">{u.role === 'Owner' && <select className="input" style={{ width: 170 }} value={branch} onChange={e => setBranch(+e.target.value)}>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
        {pending > 0 && <button className="btn ghost small" onClick={sync}>{pending} offline sale(s) waiting. Sync now</button>}</div></div>
    <div className="pos"><div className="stack"><input className="input" placeholder="Search product or SKU" value={q} onChange={e => setQ(e.target.value)} />
      <div className="grid-p">{products.map(p => <button key={p.id} className="tile" disabled={p.qty <= 0} onClick={() => add(p)}><span className="small muted">{p.category}</span><b>{p.name}</b><span>{egp(p.price)}</span><span className={`badge ${p.qty <= 0 ? 'red' : p.qty <= p.reorderLevel ? 'amber' : 'green'}`} style={{ alignSelf: 'flex-start' }}>{p.qty <= 0 ? 'Out of stock' : `${p.qty} in stock`}</span></button>)}</div></div>
      <div className="card pad stack" style={{ position: 'sticky', top: 16 }}><h3 style={{ margin: 0 }}>Cart</h3>
        {lines.length === 0 && <div className="muted">Cart is empty.</div>}
        {lines.map(l => <div key={l.p.id} className="cart-line"><div><b>{l.p.name}</b><div className="small muted">{l.qty} x {egp(l.p.price)}</div></div><div className="row"><button className="btn ghost small" onClick={() => dec(l.p.id)}>-</button><button className="btn ghost small" onClick={() => add(l.p)}>+</button></div><b>{egp(l.qty * l.p.price)}</b></div>)}
        <div className="spread"><span>Subtotal</span><b>{egp(subtotal)}</b></div>
        <div className="field"><label>Discount (EGP){u.role === 'Cashier' ? ', max 10%' : ''}</label><input className="input" type="number" min={0} value={discount} onChange={e => setDiscount(+e.target.value)} /></div>
        <div className="field"><label>Payment</label><select className="input" value={method} onChange={e => setMethod(e.target.value)}><option>Cash</option><option>Card</option><option>Credit</option><option>Installment</option></select></div>
        {credit && <div className="field"><label>Customer (required)</label><select className="input" value={customer} onChange={e => setCustomer(e.target.value)}><option value="">Choose customer</option>{customers.filter(c => c.name !== 'Walk-in').map(c => <option key={c.id} value={c.id}>{c.name} (owes {egp(c.balance)})</option>)}</select></div>}
        {method === 'Installment' && <div className="row"><div className="field" style={{ flex: 1 }}><label>Down payment</label><input className="input" type="number" value={down} onChange={e => setDown(+e.target.value)} /></div><div className="field" style={{ width: 110 }}><label>Months</label><input className="input" type="number" min={2} max={24} value={months} onChange={e => setMonths(+e.target.value)} /></div></div>}
        <div className="spread" style={{ fontSize: 20 }}><b>Total</b><b>{egp(total)}</b></div>
        {err && <div className="error">{err}</div>}{msg && <div className="ok">{msg}</div>}
        <button className="btn block" disabled={lines.length === 0} onClick={checkout}>Charge {egp(total)}</button></div></div>
  </>);
}
