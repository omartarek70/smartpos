import { useEffect, useState } from 'react';
import { api, egp, session } from '../api';
export default function Inventory() {
  const u = session()!.user; const [rows, setRows] = useState<any[]>([]); const [q, setQ] = useState(''); const [branches, setBranches] = useState<any[]>([]); const [branch, setBranch] = useState(u.branchId ?? 1);
  useEffect(() => { api<any[]>(`catalog/products?branchId=${branch}&q=${encodeURIComponent(q)}`).then(setRows); }, [q, branch]);
  useEffect(() => { if (u.role === 'Owner') api<any[]>('catalog/branches').then(setBranches); }, []);
  return (<><div className="page-head"><div><h1>Inventory</h1><p className="muted small" style={{ margin: '4px 0 0' }}>Stock per branch{u.role === 'Cashier' ? '. Cost prices are hidden for cashiers.' : ''}</p></div>
    <div className="row"><input className="input" style={{ width: 220 }} placeholder="Search" value={q} onChange={e => setQ(e.target.value)} />{u.role === 'Owner' && <select className="input" style={{ width: 170 }} value={branch} onChange={e => setBranch(+e.target.value)}>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}</div></div>
    <div className="card table-wrap"><table className="grid"><thead><tr><th>SKU</th><th>Product</th><th>Category</th>{u.role !== 'Cashier' && <th>Cost</th>}<th>Price</th>{u.role !== 'Cashier' && <th>Margin</th>}<th>Stock</th></tr></thead>
      <tbody>{rows.map(p => <tr key={p.id}><td className="mono">{p.sku}</td><td>{p.name}</td><td>{p.category}</td>{u.role !== 'Cashier' && <td>{egp(p.cost)}</td>}<td>{egp(p.price)}</td>{u.role !== 'Cashier' && <td>{Math.round((1 - p.cost / p.price) * 100)}%</td>}
        <td><span className={`badge ${p.qty <= 0 ? 'red' : p.qty <= p.reorderLevel ? 'amber' : 'green'}`}>{p.qty}{p.qty <= p.reorderLevel ? ' low' : ''}</span></td></tr>)}</tbody></table></div></>);
}
