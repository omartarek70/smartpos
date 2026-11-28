import { useEffect, useState } from 'react';
import { api, egp } from '../api';
export default function Reports() {
  const [d, setD] = useState<any>(null); const [low, setLow] = useState<any[]>([]);
  useEffect(() => { api('reports/summary?days=14').then(setD); api<any[]>('reports/low-stock').then(setLow); }, []);
  if (!d) return <div className="card pad muted">Loading...</div>;
  const max = Math.max(1, ...d.byDay.map((x: any) => x.revenue));
  return (<><div className="page-head"><div><h1>Reports</h1><p className="muted small" style={{ margin: '4px 0 0' }}>Last 14 days. Profit = sale price minus cost at the time of sale.</p></div></div>
    <section className="kpis"><div className="card pad kpi"><span className="kpi-label">Revenue</span><div className="kpi-value">{egp(d.revenue)}</div><span className="small muted">{d.salesCount} sales</span></div>
      <div className="card pad kpi"><span className="kpi-label">Gross profit</span><div className="kpi-value">{egp(d.profit)}</div><span className="small muted">{Math.round(d.profit / Math.max(1, d.revenue) * 100)}% margin</span></div>
      <div className="card pad kpi"><span className="kpi-label">Customers owe us</span><div className="kpi-value">{egp(d.receivables)}</div><span className="small muted">{d.overdueInstallments} overdue installments ({egp(d.overdueAmount)})</span></div>
      <div className="card pad kpi"><span className="kpi-label">We owe suppliers</span><div className="kpi-value">{egp(d.payables)}</div><span className="small muted">{egp(d.discounts)} discounts given</span></div></section>
    <section className="two"><div className="card pad"><h3 style={{ margin: 0 }}>Revenue and profit per day</h3>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 200, marginTop: 22 }}>{d.byDay.map((x: any) => <div key={x.day} title={`${x.day}: ${egp(x.revenue)}, profit ${egp(x.profit)}`} style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', gap: 4 }}>
        <div style={{ width: '100%', display: 'flex', alignItems: 'flex-end', gap: 2, height: '88%' }}><div style={{ flex: 1, height: `${x.revenue / max * 100}%`, background: 'var(--brand-2)', borderRadius: '5px 5px 2px 2px', minHeight: 2 }} /><div style={{ flex: 1, height: `${Math.max(0, x.profit) / max * 100}%`, background: 'var(--brand)', borderRadius: '5px 5px 2px 2px', minHeight: 2 }} /></div><span className="small muted" style={{ fontSize: 10 }}>{x.day.split(' ')[1]}</span></div>)}</div>
      <div className="small muted" style={{ marginTop: 6 }}>Light = revenue, dark = profit</div></div>
      <div className="card pad"><h3 style={{ margin: 0 }}>By payment method</h3>{d.byMethod.map((m: any) => <div className="hbar" key={m.method}><span className="small">{m.method} ({m.count})</span><div className="track"><div className="fill" style={{ width: `${m.total / d.revenue * 100}%` }} /></div><b className="small">{egp(m.total)}</b></div>)}</div></section>
    <section className="two" style={{ gridTemplateColumns: '1fr 1fr' }}><div className="card pad"><h3 style={{ margin: 0 }}>Top products by profit</h3>{d.top.map((t: any) => <div className="hbar" key={t.product}><span className="small">{t.product}</span><div className="track"><div className="fill" style={{ width: `${t.profit / d.top[0].profit * 100}%` }} /></div><b className="small">{egp(t.profit)}</b></div>)}</div>
      <div className="card pad"><h3 style={{ margin: '0 0 8px' }}>Low stock</h3>{low.length === 0 && <span className="muted">Nothing below reorder level.</span>}{low.map((l, i) => <div key={i} className="spread" style={{ padding: '6px 0' }}><span>{l.product} <span className="small muted">{l.branch}</span></span><span className="badge red">{l.qty} left (reorder at {l.reorderAt})</span></div>)}</div></section></>);
}
