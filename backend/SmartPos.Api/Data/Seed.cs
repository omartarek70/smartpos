using Microsoft.EntityFrameworkCore;
using SmartPos.Api.Models;
using SmartPos.Api.Services;
namespace SmartPos.Api.Data;

public static class Seed
{
    public static async Task RunAsync(AppDbContext db)
    {
        if (await db.Users.AnyAsync()) return;
        var rnd = new Random(3);
        var br = new[] { new Branch { Name = "Minya Main", City = "Minya" }, new Branch { Name = "Assiut Branch", City = "Assiut" } };
        db.Branches.AddRange(br);
        var prods = new (string sku, string name, string cat, decimal cost, decimal price)[] {
            ("FUR-SOFA3", "3-seater sofa", "Furniture", 6500, 8900), ("FUR-DTBL6", "Dining table 6 chairs", "Furniture", 7200, 9800), ("FUR-BED-Q", "Queen bed frame", "Furniture", 4100, 5600),
            ("FUR-WARD", "Wardrobe 3 doors", "Furniture", 5200, 7100), ("HOM-CURT", "Curtain set", "Home textiles", 650, 950), ("HOM-BLNK", "Winter blanket", "Home textiles", 420, 640),
            ("HOM-SHEET", "Cotton bed sheet set", "Home textiles", 380, 590), ("ELE-FAN", "Stand fan", "Appliances", 780, 1100), ("ELE-WASH", "Washing machine 8kg", "Appliances", 9800, 12400),
            ("ELE-TV43", "TV 43 inch", "Appliances", 7600, 9300), ("CLO-SHIRT", "Men shirt", "Clothing", 220, 380), ("CLO-DRESS", "Women dress", "Clothing", 340, 590),
            ("CLO-JEANS", "Jeans", "Clothing", 260, 450), ("WHO-RICE", "Rice 25kg bag (wholesale)", "Wholesale", 780, 880) };
        var plist = prods.Select(p => new Product { Sku = p.sku, Name = p.name, Category = p.cat, Cost = p.cost, Price = p.price, ReorderLevel = p.price > 5000 ? 2 : 8 }).ToList();
        db.Products.AddRange(plist);
        var custs = new[] { new Customer { Name = "Walk-in" , Phone = "-"}, new Customer { Name = "Hamdy Trading", Phone = "+20 100 888 1001" }, new Customer { Name = "Mona Ibrahim", Phone = "+20 101 888 1002" }, new Customer { Name = "Sayed Ali", Phone = "+20 102 888 1003" }, new Customer { Name = "Nadia Store", Phone = "+20 106 888 1004" } };
        db.Customers.AddRange(custs);
        var sups = new[] { new Supplier { Name = "Nile Furniture Factory", Phone = "+20 2 777 2001" }, new Supplier { Name = "Delta Textiles", Phone = "+20 2 777 2002" }, new Supplier { Name = "Cairo Appliances Co.", Phone = "+20 2 777 2003" } };
        db.Suppliers.AddRange(sups);
        await db.SaveChangesAsync();
        foreach (var b in br) foreach (var p in plist) db.Stocks.Add(new Stock { BranchId = b.Id, ProductId = p.Id, Qty = p.Price > 5000 ? rnd.Next(2, 7) : rnd.Next(10, 60) });
        // make a couple of items low on stock at branch 1
        db.Stocks.Local.First(s => s.BranchId == br[0].Id && s.ProductId == plist[8].Id).Qty = 1;
        db.Stocks.Local.First(s => s.BranchId == br[0].Id && s.ProductId == plist[5].Id).Qty = 4;
        db.Users.AddRange(
            new User { Email = "owner@smartpos.demo", FullName = "Hany Samir (Owner)", Role = "Owner", PasswordHash = PasswordService.Hash("Demo@12345") },
            new User { Email = "manager@smartpos.demo", FullName = "Dalia Fawzy (Manager)", Role = "Manager", BranchId = br[0].Id, PasswordHash = PasswordService.Hash("Demo@12345") },
            new User { Email = "cashier@smartpos.demo", FullName = "Mahmoud Aly (Cashier)", Role = "Cashier", BranchId = br[0].Id, PasswordHash = PasswordService.Hash("Demo@12345") });
        await db.SaveChangesAsync();

        int n = 1000;
        for (int day = 20; day >= 0; day--)
            for (int k = 0; k < rnd.Next(3, 8); k++)
            {
                var branch = br[rnd.Next(2)]; var at = DateTime.UtcNow.Date.AddDays(-day).AddHours(8 + rnd.Next(0, 10));
                var s = new Sale { Number = $"S-{++n}", ClientId = Guid.NewGuid().ToString(), BranchId = branch.Id, CashierId = 3, CashierName = "Mahmoud Aly", CreatedAt = at };
                for (int i = 0; i < rnd.Next(1, 4); i++) { var p = plist[rnd.Next(plist.Count)]; if (s.Items.Any(x => x.ProductId == p.Id)) continue; var q = p.Price > 5000 ? 1 : rnd.Next(1, 4); s.Items.Add(new SaleItem { ProductId = p.Id, Qty = q, Price = p.Price, Cost = p.Cost }); }
                s.Subtotal = s.Items.Sum(i => i.Qty * i.Price); s.Discount = rnd.Next(5) == 0 ? Math.Round(s.Subtotal * 0.05m) : 0; s.Total = s.Subtotal - s.Discount;
                var m = rnd.Next(10);
                if (m < 6) { s.Method = "Cash"; s.Paid = s.Total; }
                else if (m < 8) { s.Method = "Card"; s.Paid = s.Total; }
                else if (m < 9) { s.Method = "Credit"; s.CustomerId = custs[1 + rnd.Next(4)].Id; s.Paid = 0; custs.First(c => c.Id == s.CustomerId).Balance += s.Total; }
                else { s.Method = "Installment"; var c = custs[1 + rnd.Next(4)]; s.CustomerId = c.Id; s.Paid = Math.Round(s.Total * 0.25m); c.Balance += s.Total - s.Paid; var rest = s.Total - s.Paid; var part = Math.Round(rest / 6); for (int x = 1; x <= 6; x++) s.Installments.Add(new Installment { DueDate = at.AddMonths(x), Amount = x == 6 ? rest - part * 5 : part }); }
                db.Sales.Add(s);
            }
        foreach (var c in custs) if (c.Balance > c.CreditLimit) c.Balance = c.CreditLimit - 1000;
        await db.SaveChangesAsync();
    }
}
