// In-browser demo API. Mirrors the rules of the ASP.NET Core backend in /backend so the live demo
// works without a server. Data is seeded on load and kept in sessionStorage (resets when the tab closes).
type Dict = Record<string, any>;
const DAY = 86400000;
const utcDay = (d: Date) => { const x = new Date(d); x.setUTCHours(0, 0, 0, 0); return x; };
const addMonths = (d: Date, n: number) => { const x = new Date(d); x.setUTCMonth(x.getUTCMonth() + n); return x; };
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }
const bad = (m: string) => new HttpError(400, m), forbid = () => new HttpError(403, 'Not allowed for your role.'), nf = (m = 'Not found.') => new HttpError(404, m);
const USERS = [
  { id: 1, email: 'owner@smartpos.demo', fullName: 'Hany Samir (Owner)', role: 'Owner', branchId: null },
  { id: 2, email: 'manager@smartpos.demo', fullName: 'Dalia Fawzy (Manager)', role: 'Manager', branchId: 1 },
  { id: 3, email: 'cashier@smartpos.demo', fullName: 'Mahmoud Aly (Cashier)', role: 'Cashier', branchId: 1 },
];
function rng(seed: number) { return () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296; }
function seed(): Dict {
  const r = rng(3), ri = (a: number, b: number) => a + Math.floor(r() * (b - a));
  const branches = [{ id: 1, name: 'Minya Main', city: 'Minya' }, { id: 2, name: 'Assiut Branch', city: 'Assiut' }];
  const P: [string, string, string, number, number][] = [
    ['FUR-SOFA3', '3-seater sofa', 'Furniture', 6500, 8900], ['FUR-DTBL6', 'Dining table 6 chairs', 'Furniture', 7200, 9800], ['FUR-BED-Q', 'Queen bed frame', 'Furniture', 4100, 5600],
    ['FUR-WARD', 'Wardrobe 3 doors', 'Furniture', 5200, 7100], ['HOM-CURT', 'Curtain set', 'Home textiles', 650, 950], ['HOM-BLNK', 'Winter blanket', 'Home textiles', 420, 640],
    ['HOM-SHEET', 'Cotton bed sheet set', 'Home textiles', 380, 590], ['ELE-FAN', 'Stand fan', 'Appliances', 780, 1100], ['ELE-WASH', 'Washing machine 8kg', 'Appliances', 9800, 12400],
    ['ELE-TV43', 'TV 43 inch', 'Appliances', 7600, 9300], ['CLO-SHIRT', 'Men shirt', 'Clothing', 220, 380], ['CLO-DRESS', 'Women dress', 'Clothing', 340, 590],
    ['CLO-JEANS', 'Jeans', 'Clothing', 260, 450], ['WHO-RICE', 'Rice 25kg bag (wholesale)', 'Wholesale', 780, 880]];
  const products = P.map((p, i) => ({ id: i + 1, sku: p[0], name: p[1], category: p[2], cost: p[3], price: p[4], reorderLevel: p[4] > 5000 ? 2 : 8 }));
  const customers = [['Walk-in', '-'], ['Hamdy Trading', '+20 100 888 1001'], ['Mona Ibrahim', '+20 101 888 1002'], ['Sayed Ali', '+20 102 888 1003'], ['Nadia Store', '+20 106 888 1004']].map((c, i) => ({ id: i + 1, name: c[0], phone: c[1], balance: 0, creditLimit: 20000 }));
  const suppliers = [['Nile Furniture Factory', '+20 2 777 2001'], ['Delta Textiles', '+20 2 777 2002'], ['Cairo Appliances Co.', '+20 2 777 2003']].map((c, i) => ({ id: i + 1, name: c[0], phone: c[1], balance: 0 }));
  const stocks: Dict[] = []; for (const b of branches) for (const p of products) stocks.push({ branchId: b.id, productId: p.id, qty: p.price > 5000 ? ri(2, 7) : ri(10, 60) });
  stocks.find(s => s.branchId === 1 && s.productId === 9)!.qty = 1; stocks.find(s => s.branchId === 1 && s.productId === 6)!.qty = 4;
  const sales: Dict[] = [], installments: Dict[] = []; let n = 1000; const today = utcDay(new Date());
  for (let day = 20; day >= 0; day--) for (let k = 0, cnt = ri(3, 8); k < cnt; k++) {
    const branch = branches[ri(0, 2)], at = new Date(today.getTime() - day * DAY + ri(8, 18) * 3600000);
    const s: Dict = { id: sales.length + 1, number: `S-${++n}`, clientId: `seed-${sales.length}`, branchId: branch.id, customerId: null, cashierName: 'Mahmoud Aly', items: [], discount: 0, total: 0, paid: 0, method: 'Cash', createdAt: at.toISOString() };
    for (let i = 0, m = ri(1, 4); i < m; i++) { const p = products[ri(0, products.length)]; if (s.items.some((x: Dict) => x.productId === p.id)) continue; s.items.push({ productId: p.id, qty: p.price > 5000 ? 1 : ri(1, 4), price: p.price, cost: p.cost }); }
    const sub = sum(s.items.map((i: Dict) => i.qty * i.price)); s.discount = ri(0, 5) === 0 ? Math.round(sub * 0.05) : 0; s.total = sub - s.discount;
    const m = ri(0, 10);
    if (m < 6) { s.method = 'Cash'; s.paid = s.total; } else if (m < 8) { s.method = 'Card'; s.paid = s.total; }
    else if (m < 9) { s.method = 'Credit'; const c = customers[1 + ri(0, 4)]; s.customerId = c.id; s.paid = 0; c.balance += s.total; }
    else { s.method = 'Installment'; const c = customers[1 + ri(0, 4)]; s.customerId = c.id; s.paid = Math.round(s.total * 0.25); c.balance += s.total - s.paid; const rest = s.total - s.paid, part = Math.round(rest / 6); for (let x = 1; x <= 6; x++) installments.push({ id: installments.length + 1, saleId: s.id, dueDate: addMonths(at, x).toISOString(), amount: x === 6 ? rest - part * 5 : part, paid: 0 }); }
    sales.push(s);
  }
  for (const c of customers) if (c.balance > c.creditLimit) c.balance = c.creditLimit - 1000;
  return { branches, products, customers, suppliers, stocks, sales, installments, purchases: [], payments: [] };
}
const KEY = 'pos.mockdb.v1';
let db: Dict = (() => { try { const s = sessionStorage.getItem(KEY); if (s) return JSON.parse(s); } catch {} return seed(); })();
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
const nextId = (arr: Dict[]) => arr.reduce((a, x) => Math.max(a, x.id), 0) + 1;

export function mockLogin(email: string, password: string) {
  const u = USERS.find(x => x.email === (email ?? '').trim().toLowerCase());
  if (!u || password !== 'Demo@12345') throw new HttpError(401, 'Wrong email or password.');
  return { token: 'mock.' + u.id, user: u };
}
export function mockHandle(method: string, path: string, body: Dict | undefined, token: string | null): any {
  body = body ?? {};
  const [p, qs] = path.split('?'); const q = new URLSearchParams(qs ?? ''); const seg = p.split('/');
  if (p === 'auth/login') return mockLogin(body.email, body.password);
  const user = USERS.find(u => 'mock.' + u.id === token); if (!user) throw new HttpError(401, 'Sign in again.');
  const role = user.role, owner = role === 'Owner', mgr = role !== 'Cashier', now = new Date(), today = utcDay(now);
  const fmt = (n: number) => String(r2(n));
  if (p === 'catalog/branches') return db.branches;
  if (p === 'catalog/products') {
    const asked = q.get('branchId') ? Number(q.get('branchId')) : null; const b = (owner ? asked : user.branchId) ?? db.branches[0].id;
    const s = (q.get('q') ?? '').trim().toLowerCase();
    return db.products.filter((x: Dict) => !s || x.name.toLowerCase().includes(s) || x.sku.toLowerCase().includes(s)).sort((a: Dict, c: Dict) => a.category.localeCompare(c.category) || a.name.localeCompare(c.name))
      .map((x: Dict) => ({ id: x.id, sku: x.sku, name: x.name, category: x.category, price: x.price, cost: mgr ? x.cost : null, reorderLevel: x.reorderLevel, qty: db.stocks.find((t: Dict) => t.branchId === b && t.productId === x.id)?.qty ?? 0, branchId: b }));
  }
  if (p === 'catalog/customers' && method === 'GET') return [...db.customers].sort((a: Dict, b: Dict) => a.name.localeCompare(b.name));
  if (p === 'catalog/customers' && method === 'POST') {
    if (!body.name?.trim() || !body.phone?.trim()) throw bad('Name and phone are required.');
    const c = { id: nextId(db.customers), name: body.name.trim(), phone: body.phone.trim(), balance: 0, creditLimit: role === 'Cashier' ? 5000 : body.creditLimit ?? 20000 };
    db.customers.push(c); save(); return c;
  }
  if (p === 'catalog/suppliers') { if (!mgr) throw forbid(); return [...db.suppliers].sort((a: Dict, b: Dict) => a.name.localeCompare(b.name)); }
  if (seg[0] === 'catalog' && seg[1] === 'customers' && seg[3] === 'payment') {
    if (!mgr) throw forbid(); const c = db.customers.find((x: Dict) => x.id === Number(seg[2])); if (!c) throw nf();
    if (!(body.amount > 0) || body.amount > c.balance) throw bad(`Payment must be between 0 and the balance (${fmt(c.balance)}).`);
    c.balance -= body.amount; db.payments.push({ id: nextId(db.payments), customerId: c.id, amount: body.amount, at: now.toISOString() });
    let rest = body.amount;
    for (const i of db.installments.filter((i: Dict) => i.paid < i.amount && db.sales.some((s: Dict) => s.id === i.saleId && s.customerId === c.id)).sort((a: Dict, b: Dict) => a.dueDate.localeCompare(b.dueDate))) { const take = Math.min(rest, i.amount - i.paid); i.paid += take; rest -= take; if (rest <= 0) break; }
    save(); return c;
  }
  if (seg[0] === 'catalog' && seg[1] === 'customers' && seg[3] === 'installments') {
    if (!mgr) throw forbid(); const id = Number(seg[2]);
    return db.installments.filter((i: Dict) => db.sales.some((s: Dict) => s.id === i.saleId && s.customerId === id)).sort((a: Dict, b: Dict) => a.dueDate.localeCompare(b.dueDate)).map((i: Dict) => ({ id: i.id, dueDate: i.dueDate, amount: i.amount, paid: i.paid, overdue: i.paid < i.amount && new Date(i.dueDate) < now }));
  }
  if (p === 'sales' && method === 'GET') {
    const take = Math.min(200, Math.max(1, Number(q.get('take') ?? 50)));
    return db.sales.filter((s: Dict) => owner || s.branchId === user.branchId).sort((a: Dict, b: Dict) => b.createdAt.localeCompare(a.createdAt)).slice(0, take)
      .map((s: Dict) => ({ id: s.id, number: s.number, branch: db.branches.find((b: Dict) => b.id === s.branchId).name, customer: s.customerId ? db.customers.find((c: Dict) => c.id === s.customerId)?.name : null, cashierName: s.cashierName, total: s.total, discount: s.discount, paid: s.paid, method: s.method, createdAt: s.createdAt }));
  }
  if (p === 'sales' && method === 'POST') {
    if (!body.clientId) throw bad('ClientId is required.');
    const ex = db.sales.find((s: Dict) => s.clientId === body.clientId); if (ex) return { id: ex.id, number: ex.number, total: ex.total, paid: ex.paid, duplicate: true };
    const items: Dict[] = body.items ?? []; if (items.length === 0 || items.some(i => !(i.qty > 0))) throw bad('Add at least one item with a positive quantity.');
    const branchId = owner ? body.branchId : user.branchId; if (!branchId || !db.branches.some((b: Dict) => b.id === branchId)) throw bad('Branch is required.');
    const sale: Dict = { id: nextId(db.sales), number: '', clientId: body.clientId, branchId, customerId: null, cashierName: user.fullName, items: [], discount: 0, total: 0, paid: 0, method: body.method, createdAt: now.toISOString() };
    const qtyBy = new Map<number, number>(); items.forEach(i => qtyBy.set(i.productId, (qtyBy.get(i.productId) ?? 0) + i.qty));
    for (const [pid, qty] of qtyBy) {
      const pr = db.products.find((x: Dict) => x.id === pid); if (!pr) throw bad('Unknown product.');
      const st = db.stocks.find((t: Dict) => t.branchId === branchId && t.productId === pid);
      if (!st || st.qty < qty) throw bad(`Not enough stock for ${pr.name} (have ${st?.qty ?? 0}).`);
      sale.items.push({ productId: pid, qty, price: pr.price, cost: pr.cost });
    }
    const sub = sum(sale.items.map((i: Dict) => i.qty * i.price)); const disc = Number(body.discount ?? 0);
    if (disc < 0 || disc > sub * (role === 'Cashier' ? 0.10 : 1)) throw bad(role === 'Cashier' ? 'Cashiers can give at most 10% discount.' : 'Invalid discount.');
    sale.discount = disc; sale.total = sub - disc;
    if (!['Cash', 'Card', 'Credit', 'Installment'].includes(body.method)) throw bad('Unknown payment method.');
    const newInst: Dict[] = []; let cust: Dict | undefined, owed = 0;
    if (body.method === 'Cash' || body.method === 'Card') sale.paid = sale.total;
    else {
      if (!body.customerId) throw bad('Credit and installment sales need a customer.');
      cust = db.customers.find((c: Dict) => c.id === body.customerId); if (!cust) throw bad('Unknown customer.');
      sale.customerId = cust.id; sale.paid = body.method === 'Credit' ? 0 : Math.min(Math.max(body.paid ?? 0, 0), sale.total); owed = sale.total - sale.paid;
      if (cust.balance + owed > cust.creditLimit) throw bad(`Credit limit exceeded (${fmt(cust.balance + owed)} > ${cust.creditLimit}).`);
      if (body.method === 'Installment') {
        const months = body.installmentMonths ?? 0; if (months < 2 || months > 24) throw bad('Installments: 2 to 24 months.');
        const part = r2(owed / months);
        for (let x = 1; x <= months; x++) newInst.push({ id: nextId(db.installments) + x - 1, saleId: sale.id, dueDate: addMonths(today, x).toISOString(), amount: x === months ? owed - part * (months - 1) : part, paid: 0 });
      }
      cust.balance += owed;
    }
    for (const i of sale.items) db.stocks.find((t: Dict) => t.branchId === branchId && t.productId === i.productId).qty -= i.qty;
    sale.number = `S-${sale.id + 5000}`; db.sales.push(sale); db.installments.push(...newInst); save();
    return { id: sale.id, number: sale.number, total: sale.total, paid: sale.paid, duplicate: false };
  }
  if (p === 'purchases') {
    if (!mgr) throw forbid();
    if (method === 'GET') return [...db.purchases].sort((a: Dict, b: Dict) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50).map((x: Dict) => ({ id: x.id, number: x.number, supplier: db.suppliers.find((s: Dict) => s.id === x.supplierId).name, total: x.total, paid: x.paid, createdAt: x.createdAt }));
    const branchId = owner ? body.branchId : user.branchId ?? 0; const sup = db.suppliers.find((s: Dict) => s.id === body.supplierId);
    if (!sup || !db.branches.some((b: Dict) => b.id === branchId)) throw bad('Unknown supplier or branch.');
    const lines: Dict[] = body.items ?? []; if (lines.length === 0 || lines.some(l => !(l.qty > 0) || l.cost < 0)) throw bad('Add items with positive quantity.');
    const pu: Dict = { id: nextId(db.purchases), number: '', supplierId: sup.id, branchId, total: 0, paid: 0, createdAt: now.toISOString(), items: [] };
    for (const l of lines) {
      const prod = db.products.find((x: Dict) => x.id === l.productId); if (!prod) throw bad('Unknown product.');
      let st = db.stocks.find((t: Dict) => t.branchId === branchId && t.productId === prod.id); if (!st) { st = { branchId, productId: prod.id, qty: 0 }; db.stocks.push(st); }
      const totalQty = sum(db.stocks.filter((t: Dict) => t.productId === prod.id).map((t: Dict) => t.qty));
      prod.cost = totalQty + l.qty === 0 ? l.cost : r2((prod.cost * totalQty + l.cost * l.qty) / (totalQty + l.qty));
      st.qty += l.qty; pu.items.push({ productId: prod.id, qty: l.qty, cost: l.cost });
    }
    pu.total = sum(pu.items.map((i: Dict) => i.qty * i.cost));
    if (body.paid < 0 || body.paid > pu.total) throw bad('Paid must be between 0 and the total.');
    pu.paid = body.paid; sup.balance += pu.total - pu.paid; pu.number = `P-${pu.id + 7000}`; db.purchases.push(pu); save();
    return { id: pu.id, number: pu.number, total: pu.total, supplierBalance: sup.balance };
  }
  if (p === 'reports/low-stock') {
    if (!mgr) throw forbid(); const mine = owner ? db.stocks : db.stocks.filter((s: Dict) => s.branchId === user.branchId);
    return mine.filter((s: Dict) => s.qty <= db.products.find((x: Dict) => x.id === s.productId).reorderLevel).sort((a: Dict, b: Dict) => a.qty - b.qty).map((s: Dict) => ({ product: db.products.find((x: Dict) => x.id === s.productId).name, branch: db.branches.find((b: Dict) => b.id === s.branchId).name, qty: s.qty, reorderAt: db.products.find((x: Dict) => x.id === s.productId).reorderLevel }));
  }
  if (p === 'reports/summary') {
    if (!mgr) throw forbid();
    const days = Math.min(90, Math.max(1, Number(q.get('days') ?? 14))), from = new Date(today.getTime() - (days - 1) * DAY);
    const sales: Dict[] = db.sales.filter((s: Dict) => new Date(s.createdAt) >= from && (owner || s.branchId === user.branchId));
    const profit = (s: Dict) => s.total - sum(s.items.map((i: Dict) => i.qty * i.cost));
    const by = (arr: Dict[], f: (x: Dict) => any) => { const m = new Map<any, Dict[]>(); arr.forEach(x => { const k = f(x); (m.get(k) ?? m.set(k, []).get(k)!).push(x); }); return [...m.entries()]; };
    const byDay = Array.from({ length: days }, (_, i) => new Date(from.getTime() + i * DAY)).map(d => { const ds = sales.filter(s => utcDay(new Date(s.createdAt)).getTime() === d.getTime()); return { day: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }), revenue: sum(ds.map(s => s.total)), profit: sum(ds.map(profit)) }; });
    const top = by(sales.flatMap(s => s.items), i => i.productId).map(([pid, g]) => ({ product: db.products.find((x: Dict) => x.id === pid).name, qty: sum(g.map(i => i.qty)), revenue: sum(g.map(i => i.qty * i.price)), profit: sum(g.map(i => i.qty * (i.price - i.cost))) })).sort((a, b) => b.profit - a.profit).slice(0, 6);
    const overdue = db.installments.filter((i: Dict) => i.paid < i.amount && new Date(i.dueDate) < now);
    return {
      revenue: sum(sales.map(s => s.total)), profit: sum(sales.map(profit)), salesCount: sales.length, discounts: sum(sales.map(s => s.discount)),
      byMethod: by(sales, s => s.method).map(([method, g]) => ({ method, count: g.length, total: sum(g.map(s => s.total)) })), byDay, top,
      receivables: sum(db.customers.map((c: Dict) => c.balance)), payables: sum(db.suppliers.map((s: Dict) => s.balance)), overdueInstallments: overdue.length, overdueAmount: sum(overdue.map((i: Dict) => i.amount - i.paid)),
    };
  }
  throw nf();
}
export const MOCK = (import.meta as any).env?.VITE_API_URL ? false : !['localhost', '127.0.0.1'].includes(location.hostname);
export const mockCall = async (method: string, path: string, body: Dict | undefined, token: string | null) => {
  await new Promise(r => setTimeout(r, 60));
  try { return { ok: true, data: mockHandle(method, path, body, token) }; }
  catch (e: any) { return { ok: false, status: e.status ?? 500, message: e.message }; }
};
