namespace SmartPos.Api.Models;

public class User { public int Id { get; set; } public string Email { get; set; } = ""; public string FullName { get; set; } = ""; public string PasswordHash { get; set; } = ""; public string Role { get; set; } = "Cashier"; public int? BranchId { get; set; } }
public class Branch { public int Id { get; set; } public string Name { get; set; } = ""; public string City { get; set; } = ""; }
public class Product { public int Id { get; set; } public string Sku { get; set; } = ""; public string Name { get; set; } = ""; public string Category { get; set; } = ""; public decimal Cost { get; set; } public decimal Price { get; set; } public int ReorderLevel { get; set; } = 5; }
public class Stock { public int Id { get; set; } public int BranchId { get; set; } public int ProductId { get; set; } public int Qty { get; set; } }
public class Customer { public int Id { get; set; } public string Name { get; set; } = ""; public string Phone { get; set; } = ""; public decimal Balance { get; set; } public decimal CreditLimit { get; set; } = 20000; }
public class Supplier { public int Id { get; set; } public string Name { get; set; } = ""; public string Phone { get; set; } = ""; public decimal Balance { get; set; } }
public class Sale
{
    public int Id { get; set; } public string Number { get; set; } = ""; public string ClientId { get; set; } = "";
    public int BranchId { get; set; } public Branch? Branch { get; set; }
    public int? CustomerId { get; set; } public Customer? Customer { get; set; }
    public int CashierId { get; set; } public string CashierName { get; set; } = "";
    public decimal Subtotal { get; set; } public decimal Discount { get; set; } public decimal Total { get; set; } public decimal Paid { get; set; }
    public string Method { get; set; } = "Cash"; // Cash, Card, Credit, Installment
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<SaleItem> Items { get; set; } = new(); public List<Installment> Installments { get; set; } = new();
}
public class SaleItem { public int Id { get; set; } public int SaleId { get; set; } public Sale? Sale { get; set; } public int ProductId { get; set; } public Product? Product { get; set; } public int Qty { get; set; } public decimal Price { get; set; } public decimal Cost { get; set; } }
public class Installment { public int Id { get; set; } public int SaleId { get; set; } public DateTime DueDate { get; set; } public decimal Amount { get; set; } public decimal Paid { get; set; } }
public class Purchase { public int Id { get; set; } public string Number { get; set; } = ""; public int SupplierId { get; set; } public Supplier? Supplier { get; set; } public int BranchId { get; set; } public decimal Total { get; set; } public decimal Paid { get; set; } public DateTime CreatedAt { get; set; } = DateTime.UtcNow; public List<PurchaseItem> Items { get; set; } = new(); }
public class PurchaseItem { public int Id { get; set; } public int PurchaseId { get; set; } public int ProductId { get; set; } public Product? Product { get; set; } public int Qty { get; set; } public decimal Cost { get; set; } }
public class CustomerPayment { public int Id { get; set; } public int CustomerId { get; set; } public decimal Amount { get; set; } public DateTime At { get; set; } = DateTime.UtcNow; }
