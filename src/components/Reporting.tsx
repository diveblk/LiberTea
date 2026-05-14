import React, { useEffect, useState } from "react";
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  BarChart, Bar, Cell, PieChart, Pie
} from "recharts";
import { 
  TrendingUp, Users, Package, DollarSign, Loader2, ArrowUpRight, 
  ChevronRight, Calendar, ShoppingBag, FileDown
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Link } from "react-router-dom";
import ProductDetailsPopup from "./ProductDetailsPopup";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface Stats {
  customerCount: number;
  orderCount: number;
  totalRevenue: number;
}

interface TopCustomer {
  Id: number;
  FirstName: string;
  LastName: string;
  totalSpend: number;
}

interface SaleByDate {
  date: string;
  revenue: number;
  orderCount: number;
}

interface TopProduct {
  id: number;
  name: string;
  unitsSold: number;
  revenue: number;
}

export default function Reporting() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [topCustomers, setTopCustomers] = useState<TopCustomer[]>([]);
  const [salesByDate, setSalesByDate] = useState<SaleByDate[]>([]);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  
  // Date filter state
  const [dateRange, setDateRange] = useState<string>("all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  const getEffectiveDates = (): { start: string; end: string } => {
    if (dateRange === "all") {
      return { start: "", end: "" };
    }

    let start = startDate;
    let end = endDate;

    if (dateRange !== "custom") {
      const now = new Date();
      const endD = new Date();
      let startD = new Date();

      if (dateRange === "7d") {
        startD.setDate(now.getDate() - 7);
      } else if (dateRange === "30d") {
        startD.setDate(now.getDate() - 30);
      } else if (dateRange === "month") {
        startD = new Date(now.getFullYear(), now.getMonth(), 1);
      } else if (dateRange === "year") {
        startD = new Date(now.getFullYear(), 0, 1);
      }

      start = startD.toISOString().split('T')[0];
      end = endD.toISOString().split('T')[0];
    }
    return { start, end };
  };

  const { start: activeStart, end: activeEnd } = getEffectiveDates();

  // Determine granularity based on date range
  const getGranularity = () => {
    if (dateRange === "all" || dateRange === "year") return "month";
    if (dateRange === "7d" || dateRange === "30d" || dateRange === "month") return "day";
    
    if (dateRange === "custom" && activeStart && activeEnd) {
      const start = new Date(activeStart);
      const end = new Date(activeEnd);
      const diffDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      
      if (diffDays > 180) return "month";
      if (diffDays > 45) return "week";
    }
    
    return "day";
  };

  const granularity = getGranularity();

  // Format date for display based on granularity
  const formatDate = (dateStr: string, gran: string) => {
    const d = new Date(dateStr);
    if (gran === "month") {
      return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    }
    if (gran === "week") {
      const weekDate = new Date(d);
      return `Week of ${weekDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
    }
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  useEffect(() => {
    async function fetchData() {
      setRefreshing(true);
      try {
        const queryParams = new URLSearchParams();
        const { start, end } = getEffectiveDates();

        if (start && end) {
          queryParams.append("startDate", start);
          queryParams.append("endDate", end);
        }

        const queryString = queryParams.toString() ? `?${queryParams.toString()}` : "";
        const salesQueryString = new URLSearchParams(queryParams);
        salesQueryString.append("granularity", granularity);

        const [statsRes, customersRes, salesRes, productsRes] = await Promise.all([
          fetch(`/api/reports/stats${queryString}`),
          fetch(`/api/reports/top-customers${queryString}`),
          fetch(`/api/reports/sales-by-date?${salesQueryString.toString()}`),
          fetch(`/api/reports/top-products${queryString}`)
        ]);

        const [statsData, customersData, salesData, productsData] = await Promise.all([
          statsRes.json(),
          customersRes.json(),
          salesRes.json(),
          productsRes.json()
        ]);

        setStats(statsData);
        setTopCustomers(customersData);
        setSalesByDate(salesData);
        setTopProducts(productsData);
      } catch (error) {
        console.error("Error fetching report data:", error);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    }

    fetchData();
  }, [dateRange, startDate, endDate, granularity]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4 text-brand-primary">
        <Loader2 className="w-12 h-12 animate-spin text-brand-secondary" />
        <p className="font-medium italic">Distilling insights...</p>
      </div>
    );
  }

  // Format currency
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  const exportToPDF = () => {
    if (!stats) return;

    const doc = new jsPDF();
    const dateLabel = dateRange === 'custom' 
      ? `from ${activeStart} to ${activeEnd}` 
      : (dateRange === 'all' ? 'All Time' : `Last ${dateRange}`);

    // Header
    doc.setFontSize(22);
    doc.setTextColor(24, 46, 64);
    doc.text("Business Performance Report", 14, 22);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Scope: ${dateLabel}`, 14, 30);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 35);
    
    doc.setDrawColor(230, 230, 230);
    doc.line(14, 40, 196, 40);

    // Summary Stats
    doc.setFontSize(14);
    doc.setTextColor(24, 46, 64);
    doc.text("Executive Summary", 14, 50);

    autoTable(doc, {
      startY: 55,
      head: [["Metric", "Value"]],
      body: [
        ["Total Revenue", formatCurrency(stats.totalRevenue)],
        ["Total Orders", stats.orderCount.toString()],
        ["Customer Count", stats.customerCount.toString()]
      ],
      headStyles: { fillColor: [24, 46, 64] },
      margin: { left: 14, right: 14 }
    });

    // Best Sellers
    doc.setFontSize(14);
    doc.text("Best Selling Blends", 14, (doc as any).lastAutoTable.finalY + 15);

    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 20,
      head: [["Product", "Units Sold", "Revenue"]],
      body: topProducts.map(p => [p.name, p.unitsSold.toString(), formatCurrency(p.revenue)]),
      headStyles: { fillColor: [62, 86, 65] }, // brand-secondary style
    });

    // Elite Customers
    doc.setFontSize(14);
    doc.text("Elite Customers", 14, (doc as any).lastAutoTable.finalY + 15);

    autoTable(doc, {
      startY: (doc as any).lastAutoTable.finalY + 20,
      head: [["Customer Name", "Lifetime Value"]],
      body: topCustomers.map(c => [`${c.FirstName} ${c.LastName}`, formatCurrency(c.totalSpend)]),
      headStyles: { fillColor: [22, 55, 123] }, // alternative dark blue
    });

    // Sales Trend
    doc.addPage();
    doc.setFontSize(14);
    doc.text("Revenue Trends", 14, 22);

    autoTable(doc, {
      startY: 30,
      head: [["Date", "Orders", "Revenue"]],
      body: salesByDate.map(s => [formatDate(s.date, granularity), s.orderCount.toString(), formatCurrency(s.revenue)]),
      headStyles: { fillColor: [24, 46, 64] },
    });

    doc.save(`business_report_${dateRange.replace(' ', '_')}.pdf`);
  };

  return (
    <div className="space-y-10 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h2 className="text-3xl font-bold text-brand-primary">Reporting Dashboard</h2>
          <p className="text-brand-secondary opacity-80 mt-1">Real-time performance analytics for LiberTea Software.</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          {refreshing && <Loader2 className="w-4 h-4 animate-spin text-brand-secondary" />}
          
          <button
            onClick={exportToPDF}
            disabled={!stats || refreshing}
            className="inline-flex items-center gap-2 bg-brand-primary text-white px-4 py-2 rounded-xl font-bold text-xs hover:bg-brand-secondary transition-colors shadow-md shadow-brand-primary/10 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileDown className="w-3.5 h-3.5" /> Export PDF
          </button>

          <div className="bg-white border border-brand-neutral-light p-1 rounded-xl shadow-sm flex items-center gap-1">
            {[
              { id: "all", label: "All Time" },
              { id: "7d", label: "7D" },
              { id: "30d", label: "30D" },
              { id: "month", label: "Month" },
              { id: "custom", label: "Custom" }
            ].map((preset) => (
              <button
                key={preset.id}
                onClick={() => setDateRange(preset.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  dateRange === preset.id 
                    ? "bg-brand-primary text-white" 
                    : "text-brand-secondary hover:bg-slate-50"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {dateRange === "custom" && (
            <motion.div 
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-3 bg-white border border-brand-neutral-light p-1 pl-3 rounded-xl shadow-sm"
            >
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-tight text-brand-neutral-dark">From</span>
                <input 
                  type="date" 
                  value={startDate} 
                  onChange={(e) => setStartDate(e.target.value)}
                  className="text-xs font-bold text-brand-primary outline-none bg-transparent cursor-pointer hover:text-brand-secondary transition-colors"
                />
              </div>
              <div className="w-px h-4 bg-slate-200" />
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-tight text-brand-neutral-dark">To</span>
                <input 
                  type="date" 
                  value={endDate} 
                  onChange={(e) => setEndDate(e.target.value)}
                  className="text-xs font-bold text-brand-primary outline-none bg-transparent cursor-pointer hover:text-brand-secondary transition-colors"
                />
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-6 rounded-2xl shadow-sm border border-brand-neutral-light"
        >
          <div className="flex items-center gap-4 mb-4">
            <div className="bg-brand-primary/10 p-3 rounded-xl text-brand-primary">
              <DollarSign className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold uppercase tracking-wider text-brand-neutral-dark">Total Revenue</p>
          </div>
          <div className="flex items-end justify-between">
            <h3 className="text-3xl font-bold text-brand-primary">{formatCurrency(stats?.totalRevenue || 0)}</h3>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-2xl shadow-sm border border-brand-neutral-light overflow-hidden group"
        >
          <Link to={`/orders?${new URLSearchParams({
            startDate: activeStart || "",
            endDate: activeEnd || ""
          }).toString()}`} className="block p-6 h-full hover:bg-slate-50 transition-colors">
            <div className="flex items-center gap-4 mb-4">
              <div className="bg-brand-secondary/10 p-3 rounded-xl text-brand-secondary group-hover:bg-brand-secondary group-hover:text-white transition-colors">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold uppercase tracking-wider text-brand-neutral-dark">Total Orders</p>
            </div>
            <div className="flex items-end justify-between">
              <h3 className="text-3xl font-bold text-brand-primary">{stats?.orderCount || 0}</h3>
              <div className="flex items-center gap-1 text-brand-secondary hover:text-brand-primary transition-colors text-xs font-bold uppercase">
                View All <ArrowUpRight className="w-3.5 h-3.5" />
              </div>
            </div>
          </Link>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white p-6 rounded-2xl shadow-sm border border-brand-neutral-light"
        >
          <div className="flex items-center gap-4 mb-4">
            <div className="bg-brand-accent/10 p-3 rounded-xl text-brand-accent">
              <Users className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold uppercase tracking-wider text-brand-neutral-dark">Registered Customers</p>
          </div>
          <div className="flex items-end justify-between">
            <h3 className="text-3xl font-bold text-brand-primary">{stats?.customerCount || 0}</h3>
            <span className="text-brand-neutral-dark text-xs mb-1">Active database</span>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Sales Chart */}
        <motion.section 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="bg-white p-8 rounded-3xl shadow-sm border border-brand-neutral-light flex flex-col"
        >
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-xl font-bold text-brand-primary">Revenue Over Time</h3>
              <p className="text-sm text-brand-secondary">Daily sales volume analysis</p>
            </div>
            <ArrowUpRight className="w-5 h-5 text-brand-neutral-dark" />
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={salesByDate}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={(val) => formatDate(val, granularity)} 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 11, fill: '#7C90A0' }} 
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 11, fill: '#7C90A0' }} 
                  tickFormatter={(val) => formatCurrency(val).split('.')[0]}
                />
                <Tooltip 
                  contentStyle={{ 
                    borderRadius: '16px', 
                    border: 'none', 
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                    backgroundColor: '#22377B',
                    color: '#fff'
                  }}
                  itemStyle={{ color: '#fff' }}
                  labelStyle={{ fontWeight: 'bold' }}
                  labelFormatter={(val) => formatDate(val, granularity)}
                  formatter={(val: number) => [formatCurrency(val), "Revenue"]}
                />
                <Line 
                  type="monotone" 
                  dataKey="revenue" 
                  stroke="#22377B" 
                  strokeWidth={3} 
                  dot={{ fill: '#22377B', strokeWidth: 2, r: 4, stroke: '#fff' }}
                  activeDot={{ r: 6, fill: '#3E5641' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </motion.section>

        {/* Top Products */}
        <motion.section 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="bg-white p-8 rounded-3xl shadow-sm border border-brand-neutral-light"
        >
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-xl font-bold text-brand-primary">Best Selling Blends</h3>
              <p className="text-sm text-brand-secondary">Most popular product offerings</p>
            </div>
            <Package className="w-5 h-5 text-brand-neutral-dark" />
          </div>
          <div className="space-y-6">
            {topProducts.map((product, idx) => (
              <button 
                key={idx} 
                onClick={() => setSelectedProductId(product.id)}
                className="w-full text-left space-y-2 group/product"
              >
                <div className="flex justify-between items-end">
                  <span className="text-sm font-bold text-brand-primary group-hover/product:text-brand-secondary transition-colors underline-offset-4 group-hover/product:underline">{product.name}</span>
                  <span className="text-xs text-brand-secondary">{product.unitsSold} units sold</span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${(product.unitsSold / topProducts[0].unitsSold) * 100}%` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    className="h-full bg-brand-primary group-hover/product:bg-brand-secondary transition-colors"
                  />
                </div>
              </button>
            ))}
          </div>
        </motion.section>
      </div>

      {/* Top Customers */}
      <section className="bg-white rounded-3xl shadow-sm border border-brand-neutral-light overflow-hidden">
        <div className="px-8 py-6 border-b border-brand-neutral-light flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Users className="w-6 h-6 text-brand-primary" />
            <h3 className="text-xl font-bold text-brand-primary">Elite Customers</h3>
          </div>
          <span className="text-xs font-bold text-brand-neutral-dark tracking-widest uppercase">Ranked by Spend</span>
        </div>
        <div className="divide-y divide-slate-100">
          {topCustomers.map((customer, idx) => (
            <Link 
              key={customer.Id} 
              to={`/customers/${customer.Id}?from=reports`}
              className="px-8 py-5 flex items-center justify-between hover:bg-slate-50 transition-colors group"
            >
              <div className="flex items-center gap-5">
                <div className="w-10 h-10 rounded-full bg-brand-neutral-light/30 flex items-center justify-center font-bold text-brand-primary group-hover:bg-brand-primary group-hover:text-white transition-colors">
                  {idx + 1}
                </div>
                <div>
                  <h4 className="font-bold text-brand-primary text-lg group-hover:text-brand-accent transition-colors">{customer.FirstName} {customer.LastName}</h4>
                  <p className="text-xs text-brand-secondary">Customer ID: #{customer.Id}</p>
                </div>
              </div>
              <div className="flex items-center gap-8">
                <div className="text-right">
                  <p className="text-xs font-bold uppercase text-brand-neutral-dark">Sales</p>
                  <p className="text-xl font-bold text-brand-accent">{formatCurrency(customer.totalSpend)}</p>
                </div>
                <div className="text-brand-neutral-dark group-hover:text-brand-primary transition-colors">
                  <ChevronRight className="w-5 h-5" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <AnimatePresence>
        {selectedProductId !== null && (
          <ProductDetailsPopup 
            productId={selectedProductId} 
            onClose={() => setSelectedProductId(null)} 
          />
        )}
      </AnimatePresence>
    </div>
  );
}
