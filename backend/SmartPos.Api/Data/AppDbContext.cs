using Microsoft.EntityFrameworkCore;
using SmartPos.Api.Models;
namespace SmartPos.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> o) : DbContext(o)
{
    public DbSet<User> Users => Set<User>(); public DbSet<Branch> Branches => Set<Branch>(); public DbSet<Product> Products => Set<Product>();
    public DbSet<Stock> Stocks => Set<Stock>(); public DbSet<Customer> Customers => Set<Customer>(); public DbSet<Supplier> Suppliers => Set<Supplier>();
    public DbSet<Sale> Sales => Set<Sale>(); public DbSet<SaleItem> SaleItems => Set<SaleItem>(); public DbSet<Installment> Installments => Set<Installment>();
    public DbSet<Purchase> Purchases => Set<Purchase>(); public DbSet<PurchaseItem> PurchaseItems => Set<PurchaseItem>(); public DbSet<CustomerPayment> CustomerPayments => Set<CustomerPayment>();
    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>().HasIndex(u => u.Email).IsUnique();
        b.Entity<Product>().HasIndex(p => p.Sku).IsUnique();
        b.Entity<Stock>().HasIndex(s => new { s.BranchId, s.ProductId }).IsUnique();
        b.Entity<Sale>().HasIndex(s => s.ClientId).IsUnique();
        foreach (var p in new[] { typeof(Product).GetProperty("Cost")!, typeof(Product).GetProperty("Price")! }) b.Entity<Product>().Property(p.Name).HasPrecision(18, 2);
        b.Entity<Customer>().Property(x => x.Balance).HasPrecision(18, 2); b.Entity<Customer>().Property(x => x.CreditLimit).HasPrecision(18, 2);
        b.Entity<Supplier>().Property(x => x.Balance).HasPrecision(18, 2);
        foreach (var n in new[] { "Subtotal", "Discount", "Total", "Paid" }) b.Entity<Sale>().Property(n).HasPrecision(18, 2);
        b.Entity<SaleItem>().Property(x => x.Price).HasPrecision(18, 2); b.Entity<SaleItem>().Property(x => x.Cost).HasPrecision(18, 2);
        b.Entity<Installment>().Property(x => x.Amount).HasPrecision(18, 2); b.Entity<Installment>().Property(x => x.Paid).HasPrecision(18, 2);
        b.Entity<Purchase>().Property(x => x.Total).HasPrecision(18, 2); b.Entity<Purchase>().Property(x => x.Paid).HasPrecision(18, 2);
        b.Entity<PurchaseItem>().Property(x => x.Cost).HasPrecision(18, 2); b.Entity<CustomerPayment>().Property(x => x.Amount).HasPrecision(18, 2);
        b.Entity<Sale>().HasMany(s => s.Items).WithOne(i => i.Sale).HasForeignKey(i => i.SaleId);
        b.Entity<Sale>().HasMany(s => s.Installments).WithOne().HasForeignKey(i => i.SaleId);
        b.Entity<Purchase>().HasMany(s => s.Items).WithOne().HasForeignKey(i => i.PurchaseId);
    }
}
