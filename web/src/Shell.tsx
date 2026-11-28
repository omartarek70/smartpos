import { NavLink, Outlet } from 'react-router-dom';
import { logout, session } from './api';
const NAV = [['/pos', 'Point of sale', ['Owner', 'Manager', 'Cashier']], ['/inventory', 'Inventory', ['Owner', 'Manager', 'Cashier']], ['/customers', 'Customers & debts', ['Owner', 'Manager', 'Cashier']], ['/purchases', 'Purchases', ['Owner', 'Manager']], ['/reports', 'Reports', ['Owner', 'Manager']]] as const;
export default function Shell() {
  const u = session()!.user;
  return (<div className="shell"><aside className="side">
    <div className="logo"><span className="mark">POS</span> SmartPOS</div>
    <nav className="nav">{NAV.filter(n => (n[2] as readonly string[]).includes(u.role)).map(n => <NavLink key={n[0]} to={n[0]}>{n[1]}</NavLink>)}</nav>
    <div className="side-foot"><div><b style={{ color: '#fff' }}>{u.fullName}</b><div className="small" style={{ color: '#8a86a8' }}>{u.role}{u.branchId ? ` · branch ${u.branchId}` : ' · all branches'}</div></div><button className="btn small" onClick={logout}>Sign out</button></div>
  </aside><main className="main"><Outlet /></main></div>);
}
