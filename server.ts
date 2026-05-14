import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import fs from "fs";

// Hi Brandon and Connor :D

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Try to find the database file
  const dbPath = path.join(process.cwd(), "data.db");
  console.log(`Connecting to database at: ${dbPath}`);
  if (!fs.existsSync(dbPath)) {
    console.error("CRITICAL ERROR: data.db not found! The application requires a valid 'data.db' file in the root directory to function.");
    process.exit(1);
  }
  const db = new Database(dbPath);

  app.use(express.json());

  // API Routes
  app.get("/api/customers", (req, res) => {
    try {
      const { search, firstName, lastName, city, state, zip, page = "1", limit = "10" } = req.query;
      const pageNum = parseInt(page as string) || 1;
      const limitNum = parseInt(limit as string) || 10;
      const offset = (pageNum - 1) * limitNum;

      let whereClause = " WHERE 1=1";
      const params: any[] = [];

      if (search) {
        const searchStr = search as string;
        if (searchStr.startsWith("#")) {
          const orderSearch = searchStr.substring(1);
          whereClause += ` AND EXISTS (SELECT 1 FROM [Order] o WHERE o.CustomerId = Customer.Id AND printf('%05d', o.Id) LIKE ?)`;
          params.push(`%${orderSearch}%`);
        } else {
          const cleanedSearch = searchStr.replace(/\D/g, "");
          if (cleanedSearch) {
            whereClause += ` AND (
              FirstName LIKE ? 
              OR LastName LIKE ? 
              OR (FirstName || ' ' || LastName) LIKE ? 
              OR Phone LIKE ? 
              OR Zip LIKE ?
              OR REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(Phone, '(', ''), ')', ''), '-', ''), ' ', ''), '+', '') LIKE ?
            )`;
            const searchTerm = `%${search}%`;
            const cleanedSearchTerm = `%${cleanedSearch}%`;
            params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, cleanedSearchTerm);
          } else {
            whereClause += " AND (FirstName LIKE ? OR LastName LIKE ? OR (FirstName || ' ' || LastName) LIKE ? OR Phone LIKE ? OR Zip LIKE ?)";
            const searchTerm = `%${search}%`;
            params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
          }
        }
      }
      if (firstName) {
        whereClause += " AND FirstName LIKE ?";
        params.push(`%${firstName}%`);
      }
      if (lastName) {
        whereClause += " AND LastName LIKE ?";
        params.push(`%${lastName}%`);
      }
      if (city) {
        whereClause += " AND UPPER(City) = UPPER(?)";
        params.push(city);
      }
      if (state) {
        whereClause += " AND UPPER(State) = UPPER(?)";
        params.push(state);
      }
      if (zip) {
        whereClause += " AND Zip = ?";
        params.push(zip);
      }

      // Count total matches
      const countStmt = db.prepare(`SELECT COUNT(*) as count FROM Customer ${whereClause}`);
      const { count } = countStmt.get(...params) as { count: number };

      // Get page of data
      let selectClause = "SELECT *";
      const dataParams = [...params, limitNum, offset];
      
      if (search && (search as string).startsWith("#")) {
        const orderSearch = (search as string).substring(1);
        selectClause = `SELECT *, (
          SELECT o.Id 
          FROM [Order] o 
          WHERE o.CustomerId = Customer.Id 
          AND printf('%05d', o.Id) LIKE ?
          ORDER BY o.CreatedAt DESC 
          LIMIT 1
        ) as MatchedOrderId`;
        dataParams.unshift(`%${orderSearch}%`);
      }

      const dataStmt = db.prepare(`${selectClause} FROM Customer ${whereClause} ORDER BY LastName, FirstName LIMIT ? OFFSET ?`);
      const customers = dataStmt.all(...dataParams);

      res.json({
        data: customers,
        pagination: {
          total: count,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(count / limitNum)
        }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch customers" });
    }
  });

  app.get("/api/metadata/cities", (req, res) => {
    try {
      const { state } = req.query;
      let query = "SELECT DISTINCT UPPER(City) as City FROM Customer WHERE City IS NOT NULL AND City != ''";
      const params: any[] = [];
      
      if (state) {
        query += " AND UPPER(State) = UPPER(?)";
        params.push(state);
      }
      
      query += " ORDER BY City";
      const stmt = db.prepare(query);
      const cities = stmt.all(...params) as { City: string }[];
      res.json(cities.map(c => c.City));
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch cities" });
    }
  });

  app.get("/api/metadata/states", (req, res) => {
    try {
      const stmt = db.prepare("SELECT DISTINCT UPPER(State) as State FROM Customer WHERE State IS NOT NULL AND State != '' ORDER BY State");
      const states = stmt.all() as { State: string }[];
      res.json(states.map(s => s.State));
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch states" });
    }
  });

  app.get("/api/metadata/zips", (req, res) => {
    try {
      const { state, city } = req.query;
      let query = "SELECT DISTINCT Zip FROM Customer WHERE Zip IS NOT NULL AND Zip != ''";
      const params: any[] = [];

      if (state) {
        query += " AND UPPER(State) = UPPER(?)";
        params.push(state);
      }
      if (city) {
        query += " AND UPPER(City) = UPPER(?)";
        params.push(city);
      }

      query += " ORDER BY Zip";
      const stmt = db.prepare(query);
      const zips = stmt.all(...params) as { Zip: string }[];
      res.json(zips.map(z => z.Zip));
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch zips" });
    }
  });

  app.get("/api/customers/:id", (req, res) => {
    try {
      const { id } = req.params;
      const stmt = db.prepare("SELECT * FROM Customer WHERE Id = ?");
      const customer = stmt.get(id);
      if (!customer) {
        return res.status(404).json({ error: "Customer not found" });
      }
      res.json(customer);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch customer details" });
    }
  });

  app.get("/api/customers/:id/orders", (req, res) => {
    try {
      const { id } = req.params;
      const stmt = db.prepare(`
        SELECT 
          od.Id, 
          o.Id as orderId,
          o.CreatedAt as orderDate, 
          p.Id as productId,
          TRIM(p.Name) as productName, 
          od.QuantityPurchased as quantity, 
          od.PricePerUnit as price, 
          (od.QuantityPurchased * od.PricePerUnit) as total
        FROM OrderDetail od
        JOIN [Order] o ON od.OrderId = o.Id
        JOIN Product p ON od.ProductId = p.Id
        WHERE o.CustomerId = ?
        ORDER BY o.CreatedAt DESC
      `);
      const orders = stmt.all(id);
      res.json(orders);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch orders" });
    }
  });

  // Reporting Endpoints
  app.get("/api/reports/stats", (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      const dateFilter = startDate && endDate ? `WHERE DATE(o.CreatedAt) BETWEEN DATE(?) AND DATE(?)` : "";
      const params = startDate && endDate ? [startDate, endDate] : [];

      const customerCount = (db.prepare("SELECT COUNT(*) as count FROM Customer").get() as any).count;
      
      const orderCountStmt = db.prepare(`SELECT COUNT(*) as count FROM [Order] o ${dateFilter}`);
      const orderCount = (orderCountStmt.get(...params) as any).count;
      
      const revenueStmt = db.prepare(`
        SELECT SUM(od.QuantityPurchased * od.PricePerUnit) as total 
        FROM OrderDetail od
        JOIN [Order] o ON od.OrderId = o.Id
        ${dateFilter}
      `);
      const totalRevenue = (revenueStmt.get(...params) as any).total || 0;
      
      res.json({
        customerCount,
        orderCount,
        totalRevenue
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  app.get("/api/reports/top-customers", (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 5;
      const { startDate, endDate } = req.query;
      const dateFilter = startDate && endDate ? `WHERE DATE(o.CreatedAt) BETWEEN DATE(?) AND DATE(?)` : "";
      const params = startDate && endDate ? [startDate, endDate, limit] : [limit];

      const stmt = db.prepare(`
        SELECT 
          c.Id, 
          c.FirstName, 
          c.LastName, 
          SUM(od.QuantityPurchased * od.PricePerUnit) as totalSpend
        FROM Customer c
        JOIN [Order] o ON c.Id = o.CustomerId
        JOIN OrderDetail od ON o.Id = od.OrderId
        ${dateFilter}
        GROUP BY c.Id
        ORDER BY totalSpend DESC
        LIMIT ?
      `);
      const topCustomers = stmt.all(...params);
      res.json(topCustomers);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch top customers" });
    }
  });

  app.get("/api/reports/sales-by-date", (req, res) => {
    try {
      const { startDate, endDate, granularity = "day" } = req.query;
      const dateFilter = startDate && endDate ? `WHERE DATE(o.CreatedAt) BETWEEN DATE(?) AND DATE(?)` : "";
      const params = startDate && endDate ? [startDate, endDate] : [];

      let dateExpr = "strftime('%Y-%m-%d', o.CreatedAt)";
      if (granularity === "week") {
        dateExpr = "date(o.CreatedAt, 'weekday 0', '-6 days')";
      } else if (granularity === "month") {
        dateExpr = "strftime('%Y-%m-01', o.CreatedAt)";
      }

      const stmt = db.prepare(`
        SELECT 
          ${dateExpr} as date,
          SUM(od.QuantityPurchased * od.PricePerUnit) as revenue,
          COUNT(DISTINCT o.Id) as orderCount
        FROM [Order] o
        JOIN OrderDetail od ON o.Id = od.OrderId
        ${dateFilter}
        GROUP BY date
        ORDER BY date ASC
      `);
      const sales = stmt.all(...params);
      res.json(sales);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch sales by date" });
    }
  });

  app.get("/api/reports/top-products", (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 5;
      const { startDate, endDate } = req.query;
      const dateFilter = startDate && endDate ? `WHERE DATE(o.CreatedAt) BETWEEN DATE(?) AND DATE(?)` : "";
      const params = startDate && endDate ? [startDate, endDate, limit] : [limit];

      const stmt = db.prepare(`
        SELECT 
          p.Id as id,
          TRIM(p.Name) as name,
          SUM(od.QuantityPurchased) as unitsSold,
          SUM(od.QuantityPurchased * od.PricePerUnit) as revenue
        FROM Product p
        JOIN OrderDetail od ON p.Id = od.ProductId
        JOIN [Order] o ON od.OrderId = o.Id
        ${dateFilter}
        GROUP BY p.Id
        ORDER BY unitsSold DESC
        LIMIT ?
      `);
      const topProducts = stmt.all(...params);
      res.json(topProducts);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch top products" });
    }
  });

  app.get("/api/orders", (req, res) => {
    try {
      const { startDate, endDate, page = "1", limit = "20" } = req.query;
      const pageNum = parseInt(page as string) || 1;
      const limitNum = parseInt(limit as string) || 20;
      const offset = (pageNum - 1) * limitNum;

      const dateFilter = startDate && endDate ? `WHERE DATE(o.CreatedAt) BETWEEN DATE(?) AND DATE(?)` : "";
      const params = startDate && endDate ? [startDate, endDate] : [];

      const countStmt = db.prepare(`
        SELECT COUNT(DISTINCT o.Id) as count 
        FROM [Order] o 
        ${dateFilter}
      `);
      const total = (countStmt.get(...params) as any).count;

      const stmt = db.prepare(`
        SELECT 
          o.Id as orderId,
          o.CreatedAt as date,
          o.CustomerId,
          c.FirstName,
          c.LastName,
          SUM(od.QuantityPurchased * od.PricePerUnit) as total,
          GROUP_CONCAT(p.Id || ':' || p.Name, '|') as products
        FROM [Order] o
        JOIN Customer c ON o.CustomerId = c.Id
        JOIN OrderDetail od ON o.Id = od.OrderId
        JOIN Product p ON od.ProductId = p.Id
        ${dateFilter}
        GROUP BY o.Id
        ORDER BY o.CreatedAt DESC
        LIMIT ? OFFSET ?
      `);
      const orders = stmt.all(...params, limitNum, offset);
      
      res.json({
        data: orders,
        total,
        hasMore: offset + orders.length < total
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch orders" });
    }
  });

  app.get("/api/products/:id", (req, res) => {
    try {
      const { id } = req.params;
      
      const product = db.prepare("SELECT * FROM Product WHERE Id = ?").get(id) as any;
      if (!product) {
        return res.status(404).json({ error: "Product not found" });
      }

      const priceChanges = db.prepare(`
        SELECT * FROM ProductPriceChanges 
        WHERE ProductId = ? 
        ORDER BY ChangedAt DESC
      `).all(id);

      const stats = db.prepare(`
        SELECT 
          SUM(od.QuantityPurchased) as totalUnits,
          SUM(od.QuantityPurchased * od.PricePerUnit) as totalRevenue,
          COUNT(DISTINCT o.Id) as orderCount
        FROM OrderDetail od
        JOIN [Order] o ON od.OrderId = o.Id
        WHERE od.ProductId = ?
      `).get(id) as any;

      res.json({
        ...product,
        priceHistory: priceChanges,
        stats
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch product details" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
