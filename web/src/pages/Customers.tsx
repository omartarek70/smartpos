import { useEffect, useState } from 'react';
import { api, egp, session } from '../api';
export default function Customers() {
  const u = session()!.user; const [rows, setRows] = useState<any[]>([]); const [sel, setSel] = useState<any>(null); const [inst, setInst] = useState<any[]>([]); const [amt, setAmt] = useState(0); const [err, setErr] = useState('');
  const load = () => api<any[]>('catalog/customers').then(setRows); useEffect(() => { load(); }, []);
  async function open(c: any) { setSel(c); setErr(''); setAmt(c.balance); if (u.role !== 'Cashier') setInst(await api<any[]>(`catalog/customers/${c.id}/installments`)); }
  async function pay() { setErr(''); try { const c = await api<any>(`catalog/customers/${sel.id}/payment`, { amount: amt }); await load(); await open(c); } catch (e: any) { setErr(e.message); } }
  return (<><div className="page-head"><div><h1>Customers and debts</h1><p className="muted small" style={{ margin: '4px 0 0' }}>Credit balances, credit limits and installment plans</p></div></div>
    <div className="card table-wrap"><table className="grid"><thead><tr><th>Customer</th><th>Phone</th><th>Owes</th><th>Credit limit</th><th /></tr></thead>
      <tbody>{rows.map(c => <tr key={c.id}><td>{c.name}</td><td>{c.phone}</td><td>{c.balance > 0 ? <span className="badge amber">{egp(c.balance)}</span> : <span className="muted">0</span>}</td><td>{egp(c.creditLimit)}</td><td>{c.balance > 0 && u.role !== 'Cashier' && <button className="btn ghost small" onClick={() => open(c)}>Statement</button>}</td></tr>)}</tbody></table></div>
    {sel && <div className="modal-bg" onClick={() => setSel(null)}><div className="modal" onClick={e => e.stopPropagation()}><header><div><b>{sel.name}</b><div className="small muted">Owes {egp(sel.balance)} of {egp(sel.creditLimit)} limit</div></div></header>
      <div className="body">{err && <div className="error">{err}</div>}
        <table className="grid"><thead><tr><th>Due</th><th>Amount</th><th>Paid</th><th /></tr></thead><tbody>{inst.map(i => <tr key={i.id}><td>{new Date(i.dueDate).toLocaleDateString()}</td><td>{egp(i.amount)}</td><td>{egp(i.paid)}</td><td>{i.paid >= i.amount ? <span className="badge green">Paid</span> : i.overdue ? <span className="badge red">Overdue</span> : <span className="badge">Upcoming</span>}</td></tr>)}{inst.length === 0 && <tr><td colSpan={4} className="muted">No installment plan. Balance is open credit.</td></tr>}</tbody></table>
        <div className="row"><div className="field" style={{ flex: 1 }}><label>Payment received (EGP)</label><input className="input" type="number" value={amt} onChange={e => setAmt(+e.target.value)} /></div><button className="btn" onClick={pay}>Record payment</button></div></div>
      <footer><button className="btn ghost" onClick={() => setSel(null)}>Close</button></footer></div></div>}</>);
}
