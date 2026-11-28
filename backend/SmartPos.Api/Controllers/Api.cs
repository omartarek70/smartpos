using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmartPos.Api.Data;
using SmartPos.Api.Models;
using SmartPos.Api.Services;

namespace SmartPos.Api.Controllers;

public record LoginRequest(string Email, string Password);
public record UserDto(int Id, string Email, string FullName, string Role, int? BranchId);
public record LoginResponse(string Token, UserDto User);
public record SaleLine(int ProductId, int Qty);
public record SaleRequest(string ClientId, int? BranchId, int? CustomerId, List<SaleLine> Items, decimal Discount, string Method, decimal? Paid, int? InstallmentMonths);
public record PurchaseLine(int ProductId, int Qty, decimal Cost);
public record PurchaseRequest(int SupplierId, int BranchId, List<PurchaseLine> Items, decimal Paid);
public record MoneyRequest(decimal Amount);
public record CustomerRequest(string Name, string Phone, decimal? CreditLimit);

[ApiController, Route("api/auth")]
public class AuthController(AppDbContext db, TokenService tokens) : ControllerBase
{
    [HttpPost("login")]
    public async Task<ActionResult<LoginResponse>> Login(LoginRequest r)
    {
        var email = (r.Email ?? "").Trim().ToLowerInvariant();
        var u = await db.Users.FirstOrDefaultAsync(x => x.Email == email);
        if (u == null || !PasswordService.Verify(r.Password ?? "", u.PasswordHash)) return Unauthorized(new { message = "Wrong email or password." });
        return new LoginResponse(tokens.Create(u), new UserDto(u.Id, u.Email, u.FullName, u.Role, u.BranchId));
    }
}

[ApiController, Authorize, Route("api/catalog")]
public class CatalogController(AppDbContext db) : ControllerBase
{
    int? BranchScope(int? asked) => User.Role() == "Owner" ? asked : User.BranchId();

    [HttpGet("branches")] public async Task<IActionResult> Branches() => Ok(await db.Branches.ToListAsync());

    // Products with stock for a branch. Cashiers do not receive cost prices.
    [HttpGet("products")]
    public async Task<IActionResult> Products([FromQuery] int? branchId, [FromQuery] string? q)
    {
        var b = BranchScope(branchId) ?? (await db.Branches.OrderBy(x => x.Id).FirstAsync()).Id;
        var query = db.Products.AsQueryable();
        if (!string.IsNullOrWhiteSpace(q)) { var s = q.Trim().ToLower(); query = query.Where(p => p.Name.ToLower().Contains(s) || p.Sku.ToLower().Contains(s)); }
        var list = await query.OrderBy(p => p.Category).ThenBy(p => p.Name).ToListAsync();
        var stock = await db.Stocks.Where(s => s.BranchId == b).ToDictionaryAsync(s => s.ProductId, s => s.Qty);
        var showCost = User.Role() != "Cashier";
        return Ok(list.Select(p => new { p.Id, p.Sku, p.Name, p.Category, p.Price, cost = showCost ? (decimal?)p.Cost : null, p.ReorderLevel, qty = stock.GetValueOrDefault(p.Id), branchId = b }));
    }

    [HttpGet("customers")] public async Task<IActionResult> Customers() => Ok(await db.Customers.OrderBy(c => c.Name).ToListAsync());
    [Authorize(Roles = "Owner,Manager"), HttpGet("suppliers")] public async Task<IActionResult> Suppliers() => Ok(await db.Suppliers.OrderBy(c => c.Name).ToListAsync());

    [HttpPost("customers")]
    public async Task<IActionResult> AddCustomer(CustomerRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.Name) || string.IsNullOrWhiteSpace(r.Phone)) return BadRequest(new { message = "Name and phone are required." });
        var c = new Customer { Name = r.Name.Trim(), Phone = r.Phone.Trim(), CreditLimit = User.Role() == "Cashier" ? 5000 : r.CreditLimit ?? 20000 };
        db.Customers.Add(c); await db.SaveChangesAsync(); return Ok(c);
    }

    [Authorize(Roles = "Owner,Manager"), HttpPost("customers/{id:int}/payment")]
    public async Task<IActionResult> CustomerPays(int id, MoneyRequest r)
    {
        var c = await db.Customers.FindAsync(id); if (c == null) return NotFound();
        if (r.Amount <= 0 || r.Amount > c.Balance) return BadRequest(new { message = $"Payment must be between 0 and the balance ({c.Balance})." });
        c.Balance -= r.Amount; db.CustomerPayments.Add(new CustomerPayment { CustomerId = id, Amount = r.Amount });
        // apply to the oldest unpaid installments first
        var rest = r.Amount;
        foreach (var i in await db.Installments.Where(i => i.Paid < i.Amount && db.Sales.Any(s => s.Id == i.SaleId && s.CustomerId == id)).OrderBy(i => i.DueDate).ToListAsync())
        { var take = Math.Min(rest, i.Amount - i.Paid); i.Paid += take; rest -= take; if (rest <= 0) break; }
        await db.SaveChangesAsync(); return Ok(c);
    }

    [Authorize(Roles = "Owner,Manager"), HttpGet("customers/{id:int}/installments")]
    public async Task<IActionResult> Installments(int id) =>
        Ok(await db.Installments.Where(i => db.Sales.Any(s => s.Id == i.SaleId && s.CustomerId == id)).OrderBy(i => i.DueDate).Select(i => new { i.Id, i.DueDate, i.Amount, i.Paid, overdue = i.Paid < i.Amount && i.DueDate < DateTime.UtcNow }).ToListAsync());
}

[ApiController, Authorize, Route("api/sales")]
public class SalesController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] int take = 50)
    {
        var q = db.Sales.Include(s => s.Branch).Include(s => s.Customer).AsQueryable();
        if (User.Role() != "Owner") { var b = User.BranchId(); q = q.Where(s => s.BranchId == b); }
        return Ok((await q.OrderByDescending(s => s.CreatedAt).Take(Math.Clamp(take, 1, 200)).ToListAsync())
            .Select(s => new { s.Id, s.Number, branch = s.Branch!.Name, customer = s.Customer?.Name, s.CashierName, s.Total, s.Discount, s.Paid, s.Method, s.CreatedAt }));
    }

    // Idempotent: the same ClientId returns the existing sale, so an offline queue can retry safely.
    [HttpPost]
    public async Task<IActionResult> Create(SaleRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.ClientId)) return BadRequest(new { message = "ClientId is required." });
        var existing = await db.Sales.FirstOrDefaultAsync(s => s.ClientId == r.ClientId);
        if (existing != null) return Ok(new { existing.Id, existing.Number, existing.Total, existing.Paid, duplicate = true });
        if (r.Items == null || r.Items.Count == 0 || r.Items.Any(i => i.Qty <= 0)) return BadRequest(new { message = "Add at least one item with a positive quantity." });
        var branchId = User.Role() == "Owner" ? r.BranchId : User.BranchId();
        if (branchId == null || !await db.Branches.AnyAsync(b => b.Id == branchId)) return BadRequest(new { message = "Branch is required." });
        var ids = r.Items.Select(i => i.ProductId).Distinct().ToList();
        var prods = await db.Products.Where(p => ids.Contains(p.Id)).ToDictionaryAsync(p => p.Id);
        var stocks = await db.Stocks.Where(s => s.BranchId == branchId && ids.Contains(s.ProductId)).ToDictionaryAsync(s => s.ProductId);
        var sale = new Sale { ClientId = r.ClientId, BranchId = branchId.Value, CashierId = User.UserId(), CashierName = User.Identity?.Name ?? "", Method = r.Method };
        foreach (var g in r.Items.GroupBy(i => i.ProductId))
        {
            if (!prods.TryGetValue(g.Key, out var p)) return BadRequest(new { message = "Unknown product." });
            var qty = g.Sum(x => x.Qty);
            if (!stocks.TryGetValue(g.Key, out var st) || st.Qty < qty) return BadRequest(new { message = $"Not enough stock for {p.Name} (have {st?.Qty ?? 0})." });
            sale.Items.Add(new SaleItem { ProductId = p.Id, Qty = qty, Price = p.Price, Cost = p.Cost });
        }
        sale.Subtotal = sale.Items.Sum(i => i.Qty * i.Price);
        if (r.Discount < 0 || r.Discount > sale.Subtotal * (User.Role() == "Cashier" ? 0.10m : 1m)) return BadRequest(new { message = User.Role() == "Cashier" ? "Cashiers can give at most 10% discount." : "Invalid discount." });
        sale.Discount = r.Discount; sale.Total = sale.Subtotal - sale.Discount;
        if (r.Method is not ("Cash" or "Card" or "Credit" or "Installment")) return BadRequest(new { message = "Unknown payment method." });
        if (r.Method is "Cash" or "Card") sale.Paid = sale.Total;
        else
        {
            if (r.CustomerId == null) return BadRequest(new { message = "Credit and installment sales need a customer." });
            var c = await db.Customers.FindAsync(r.CustomerId); if (c == null) return BadRequest(new { message = "Unknown customer." });
            sale.CustomerId = c.Id; sale.Paid = r.Method == "Credit" ? 0 : Math.Clamp(r.Paid ?? 0, 0, sale.Total);
            var owed = sale.Total - sale.Paid;
            if (c.Balance + owed > c.CreditLimit) return BadRequest(new { message = $"Credit limit exceeded ({c.Balance + owed} > {c.CreditLimit})." });
            if (r.Method == "Installment")
            {
                var months = r.InstallmentMonths ?? 0; if (months < 2 || months > 24) return BadRequest(new { message = "Installments: 2 to 24 months." });
                var part = Math.Round(owed / months, 2);
                for (int x = 1; x <= months; x++) sale.Installments.Add(new Installment { DueDate = DateTime.UtcNow.Date.AddMonths(x), Amount = x == months ? owed - part * (months - 1) : part });
            }
            c.Balance += owed;
        }
        foreach (var i in sale.Items) stocks[i.ProductId].Qty -= i.Qty;
        db.Sales.Add(sale); await db.SaveChangesAsync();
        sale.Number = $"S-{sale.Id + 5000}"; await db.SaveChangesAsync();
        return Ok(new { sale.Id, sale.Number, sale.Total, sale.Paid, duplicate = false });
    }
}

[ApiController, Authorize(Roles = "Owner,Manager"), Route("api/purchases")]
public class PurchasesController(AppDbContext db) : ControllerBase
{
    [HttpGet] public async Task<IActionResult> List() => Ok(await db.Purchases.Include(p => p.Supplier).OrderByDescending(p => p.CreatedAt).Take(50).Select(p => new { p.Id, p.Number, supplier = p.Supplier!.Name, p.Total, p.Paid, p.CreatedAt }).ToListAsync());

    [HttpPost]
    public async Task<IActionResult> Create(PurchaseRequest r)
    {
        var branchId = User.Role() == "Owner" ? r.BranchId : User.BranchId() ?? 0;
        var sup = await db.Suppliers.FindAsync(r.SupplierId);
        if (sup == null || !await db.Branches.AnyAsync(b => b.Id == branchId)) return BadRequest(new { message = "Unknown supplier or branch." });
        if (r.Items == null || r.Items.Count == 0 || r.Items.Any(i => i.Qty <= 0 || i.Cost < 0)) return BadRequest(new { message = "Add items with positive quantity." });
        var p = new Purchase { SupplierId = sup.Id, BranchId = branchId };
        foreach (var l in r.Items)
        {
            var prod = await db.Products.FindAsync(l.ProductId); if (prod == null) return BadRequest(new { message = "Unknown product." });
            var st = await db.Stocks.FirstOrDefaultAsync(s => s.BranchId == branchId && s.ProductId == prod.Id);
            if (st == null) { st = new Stock { BranchId = branchId, ProductId = prod.Id }; db.Stocks.Add(st); }
            var totalQty = await db.Stocks.Where(s => s.ProductId == prod.Id).SumAsync(s => s.Qty);
            prod.Cost = totalQty + l.Qty == 0 ? l.Cost : Math.Round((prod.Cost * totalQty + l.Cost * l.Qty) / (totalQty + l.Qty), 2); // weighted average cost
            st.Qty += l.Qty; p.Items.Add(new PurchaseItem { ProductId = prod.Id, Qty = l.Qty, Cost = l.Cost });
        }
        p.Total = p.Items.Sum(i => i.Qty * i.Cost);
        if (r.Paid < 0 || r.Paid > p.Total) return BadRequest(new { message = "Paid must be between 0 and the total." });
        p.Paid = r.Paid; sup.Balance += p.Total - p.Paid;
        db.Purchases.Add(p); await db.SaveChangesAsync(); p.Number = $"P-{p.Id + 7000}"; await db.SaveChangesAsync();
        return Ok(new { p.Id, p.Number, p.Total, supplierBalance = sup.Balance });
    }
}

[ApiController, Authorize(Roles = "Owner,Manager"), Route("api/reports")]
public class ReportsController(AppDbContext db) : ControllerBase
{
    [HttpGet("summary")]
    public async Task<IActionResult> Summary([FromQuery] int days = 14)
    {
        var from = DateTime.UtcNow.Date.AddDays(-(Math.Clamp(days, 1, 90) - 1));
        var q = db.Sales.Include(s => s.Items).ThenInclude(i => i.Product).Where(s => s.CreatedAt >= from);
        if (User.Role() != "Owner") { var b = User.BranchId(); q = q.Where(s => s.BranchId == b); }
        var sales = await q.ToListAsync();
        decimal Profit(Sale s) => s.Total - s.Items.Sum(i => i.Qty * i.Cost);
        var byDay = Enumerable.Range(0, Math.Clamp(days, 1, 90)).Select(i => from.AddDays(i)).Select(d => new { day = d.ToString("MMM d"), revenue = sales.Where(s => s.CreatedAt.Date == d).Sum(s => s.Total), profit = sales.Where(s => s.CreatedAt.Date == d).Sum(Profit) });
        var top = sales.SelectMany(s => s.Items).GroupBy(i => i.Product!.Name).Select(g => new { product = g.Key, qty = g.Sum(i => i.Qty), revenue = g.Sum(i => i.Qty * i.Price), profit = g.Sum(i => i.Qty * (i.Price - i.Cost)) }).OrderByDescending(x => x.profit).Take(6);
        var cust = await db.Customers.ToListAsync(); var sup = await db.Suppliers.ToListAsync();
        var overdue = await db.Installments.Where(i => i.Paid < i.Amount && i.DueDate < DateTime.UtcNow).ToListAsync();
        return Ok(new
        {
            revenue = sales.Sum(s => s.Total), profit = sales.Sum(Profit), salesCount = sales.Count, discounts = sales.Sum(s => s.Discount),
            byMethod = sales.GroupBy(s => s.Method).Select(g => new { method = g.Key, count = g.Count(), total = g.Sum(s => s.Total) }),
            byDay, top,
            receivables = cust.Sum(c => c.Balance), payables = sup.Sum(s => s.Balance), overdueInstallments = overdue.Count, overdueAmount = overdue.Sum(i => i.Amount - i.Paid)
        });
    }

    [HttpGet("low-stock")]
    public async Task<IActionResult> LowStock()
    {
        var stocks = await db.Stocks.ToListAsync(); var prods = await db.Products.ToDictionaryAsync(p => p.Id); var br = await db.Branches.ToDictionaryAsync(b => b.Id);
        var mine = User.Role() == "Owner" ? stocks : stocks.Where(s => s.BranchId == User.BranchId()).ToList();
        return Ok(mine.Where(s => s.Qty <= prods[s.ProductId].ReorderLevel).OrderBy(s => s.Qty).Select(s => new { product = prods[s.ProductId].Name, branch = br[s.BranchId].Name, s.Qty, reorderAt = prods[s.ProductId].ReorderLevel }));
    }
}
