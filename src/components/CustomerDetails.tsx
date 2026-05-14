import React, { useState, useEffect } from "react";
import { useParams, Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, User, Phone, MapPin, Package, Calendar, Tag, FileDown } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { formatCustomerName, isEmpty, formatPhoneNumber } from "../lib/utils";
import ProductDetailsPopup from "./ProductDetailsPopup";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface Customer {
  Id: number;
  FirstName: string;
  LastName: string;
  Phone: string | null;
  Street: string | null;
  City: string | null;
  State: string | null;
  Zip: string | null;
}

interface Order {
  Id: number;
  orderId: number;
  orderDate: string;
  productId: number;
  productName: string;
  quantity: number;
  price: number;
  total: number;
}

export default function CustomerDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [customerRes, ordersRes] = await Promise.all([
          fetch(`/api/customers/${id}`),
          fetch(`/api/customers/${id}/orders`)
        ]);

        if (!customerRes.ok) throw new Error("Customer not found");
        const customerData = await customerRes.json();
        
        let ordersData = [];
        if (ordersRes.ok) {
          ordersData = await ordersRes.json();
          if (!Array.isArray(ordersData)) {
            console.error("Orders data is not an array:", ordersData);
            ordersData = [];
          }
        } else {
          console.error("Failed to fetch orders:", await ordersRes.text());
        }

        setCustomer(customerData);
        setOrders(ordersData);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const from = searchParams.get("from");
  
  const getBackLink = () => {
    if (from === "reports") return "/reports";
    if (from === "orders") return "/orders";
    return `/customers?${searchParams.toString()}`;
  };

  const getBackLabel = () => {
    if (from === "reports") return "Back to Reporting";
    if (from === "orders") return "Back to Orders";
    return "Back to Customer List";
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  const exportToPDF = () => {
    if (!customer) return;

    const doc = new jsPDF();
    const name = formatCustomerName(customer.FirstName, customer.LastName);

    // Title
    doc.setFontSize(22);
    doc.setTextColor(24, 46, 64); // brand-primary
    doc.text("Customer Profile", 14, 22);

    // Customer Info
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 30);

    doc.setDrawColor(230, 230, 230);
    doc.line(14, 35, 196, 35);

    doc.setFontSize(14);
    doc.setTextColor(24, 46, 64);
    doc.text(name, 14, 45);

    doc.setFontSize(10);
    doc.setTextColor(60);
    doc.text(`Phone: ${isEmpty(customer.Phone) ? "N/A" : formatPhoneNumber(customer.Phone)}`, 14, 52);
    
    const address = [
      customer.Street,
      [customer.City, customer.State, customer.Zip].filter(Boolean).join(", ")
    ].filter(Boolean).join("\n");
    
    doc.text(`Address:\n${address || "N/A"}`, 14, 59);

    doc.setFontSize(12);
    doc.setTextColor(24, 46, 64);
    doc.text(`Lifetime Value: ${formatCurrency(totalSpend)}`, 14, 80);

    // Orders Table
    doc.setFontSize(16);
    doc.text("Order History", 14, 95);

    const tableData: any[] = [];
    sortedOrderGroups.forEach(group => {
      group.items.forEach((item, index) => {
        tableData.push([
          index === 0 ? `#${group.orderId.toString().padStart(5, '0')}` : "",
          index === 0 ? new Date(group.date).toLocaleDateString() : "",
          item.name,
          `${item.quantity}`,
          formatCurrency(item.price),
          formatCurrency(item.total)
        ]);
      });
      // Add a summary row for the order total if multiple items
      if (group.items.length > 1) {
        tableData.push([
          "", "", "", "",
          "Order Total:",
          formatCurrency(group.total)
        ]);
      }
    });

    autoTable(doc, {
      startY: 100,
      head: [["ID", "Date", "Product", "Qty", "Price", "Total"]],
      body: tableData,
      theme: 'striped',
      headStyles: { fillColor: [24, 46, 64], textColor: 255 },
      alternateRowStyles: { fillColor: [245, 247, 249] },
      margin: { top: 10 },
      didParseCell: (data) => {
        if (data.row.raw && (data.row.raw as any)[4] === "Order Total:") {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = [24, 46, 64];
        }
      }
    });

    doc.save(`customer_report_${customer.LastName.toLowerCase()}.pdf`);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <div className="w-12 h-12 border-4 border-brand-secondary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-brand-neutral-dark font-medium italic">Preparing detailed infusion...</p>
      </div>
    );
  }

  if (error || !customer) {
    return (
      <div className="text-center py-12">
        <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-xl inline-block max-w-md">
          <p className="font-bold mb-2">Error encountered</p>
          <p>{error || "Customer data could not be loaded."}</p>
          <button 
            onClick={() => navigate(getBackLink())}
            className="mt-4 text-sm underline font-medium hover:text-red-900"
          >
            {from ? "Return to previous page" : "Return to search"}
          </button>
        </div>
      </div>
    );
  }

  const groupedOrders = orders.reduce((acc, order) => {
    const id = order.orderId;
    const productName = order.productName?.trim();
    
    if (!acc[id]) {
      acc[id] = {
        orderId: id,
        date: order.orderDate,
        products: {},
        total: 0
      };
    }
    
    if (!acc[id].products[productName]) {
      acc[id].products[productName] = {
        name: productName,
        productId: order.productId,
        quantity: 0,
        price: order.price,
        total: 0
      };
    }
    
    acc[id].products[productName].quantity += order.quantity;
    acc[id].products[productName].total += order.total;
    acc[id].total += order.total;
    
    return acc;
  }, {} as Record<number, { 
    orderId: number, 
    date: string, 
    products: Record<string, { name: string, productId: number, quantity: number, price: number, total: number }>, 
    total: number 
  }>);

  const sortedOrderGroups = Object.values(groupedOrders).map(group => ({
    ...group,
    items: Object.values(group.products)
  })).sort((a, b) => 
    new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  const totalSpend = orders.reduce((sum, order) => sum + order.total, 0);

  return (
    <div className="space-y-8 pb-12">
        <div className="flex flex-col sm:flex-row gap-4 sm:items-center">
          <Link 
            to={getBackLink()} 
            className="inline-flex items-center gap-2 text-brand-primary font-semibold hover:translate-x-[-4px] transition-transform"
          >
            <ArrowLeft className="w-5 h-5" /> {getBackLabel()}
          </Link>
          
          <button
            onClick={exportToPDF}
            className="inline-flex items-center gap-2 bg-brand-primary text-white px-4 py-2 rounded-xl font-bold text-sm hover:bg-brand-secondary transition-colors shadow-md shadow-brand-primary/10 ml-auto"
          >
            <FileDown className="w-4 h-4" /> Export Report (PDF)
          </button>
        </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Profile Card */}
        <div className="lg:col-span-1 space-y-6">
          <section className="bg-white rounded-2xl shadow-sm border border-brand-neutral-light overflow-hidden">
            <div className="bg-brand-primary/5 p-8 flex flex-col items-center text-center">
              <div className="bg-white p-4 rounded-full shadow-sm text-brand-primary mb-4">
                <User className="w-12 h-12" />
              </div>
              <h2 className="text-2xl font-bold text-brand-primary">{formatCustomerName(customer.FirstName, customer.LastName)}</h2>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-brand-secondary mt-1 shrink-0" />
                <div>
                  <p className="text-xs text-brand-secondary font-bold uppercase">Phone Number</p>
                  <p className={isEmpty(customer.Phone) ? "text-brand-neutral-dark italic text-sm" : "text-brand-primary"}>
                    {isEmpty(customer.Phone) ? "Not provided" : formatPhoneNumber(customer.Phone)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 border-t border-brand-neutral-light pt-4">
                <MapPin className="w-5 h-5 text-brand-secondary mt-1 shrink-0" />
                <div>
                  <p className="text-xs text-brand-secondary font-bold uppercase">Shipping Address</p>
                  {isEmpty(customer.Street) && isEmpty(customer.City) && isEmpty(customer.Zip) ? (
                    <p className="text-brand-neutral-dark italic text-sm">Not provided</p>
                  ) : (
                    <p className="text-brand-primary leading-relaxed">
                      {!isEmpty(customer.Street) && <>{customer.Street}<br /></>}
                      <span className="flex flex-wrap gap-1">
                        {!isEmpty(customer.City) && <span>{customer.City},</span>}
                        {!isEmpty(customer.State) && <span>{customer.State}</span>}
                        {!isEmpty(customer.Zip) && <span>{customer.Zip}</span>}
                      </span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-slate-50 p-6 border-t border-brand-neutral-light flex justify-between items-center text-sm">
              <span className="text-brand-neutral-dark font-medium italic">Lifetime Value</span>
              <span className="text-brand-accent font-bold text-lg">{formatCurrency(totalSpend)}</span>
            </div>
          </section>
        </div>

        {/* Order History */}
        <div className="lg:col-span-2">
          <section className="bg-white rounded-2xl shadow-sm border border-brand-neutral-light p-8 min-h-full">
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <div className="bg-brand-primary/10 p-2 rounded-lg text-brand-primary">
                  <Package className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-bold text-brand-primary">Order History</h3>
              </div>
              <span className="bg-brand-neutral-light text-brand-primary text-xs font-bold px-3 py-1 rounded-full uppercase">
                {sortedOrderGroups.length} {sortedOrderGroups.length === 1 ? 'Order' : 'Orders'}
              </span>
            </div>

            {sortedOrderGroups.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center bg-slate-50 rounded-xl border border-dashed border-brand-neutral-dark">
                <Package className="w-12 h-12 text-brand-neutral-dark mb-4 opacity-50" />
                <p className="text-brand-neutral-dark font-medium">This customer hasn't placed any orders yet.</p>
                <p className="text-xs text-brand-secondary mt-1">Check back later for new activity.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {sortedOrderGroups.map((group) => (
                  <motion.div 
                    key={group.orderId}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white rounded-xl border border-brand-neutral-light overflow-hidden shadow-sm"
                  >
                    <div className="bg-brand-primary/5 px-4 py-3 flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <span className="text-sm font-mono font-bold text-brand-primary">#{group.orderId.toString().padStart(5, '0')}</span>
                        <div className="flex items-center gap-1.5 text-xs text-brand-neutral-dark font-medium">
                          <Calendar className="w-3.5 h-3.5 text-brand-secondary" />
                          {new Date(group.date).toLocaleDateString(undefined, { 
                            year: 'numeric', 
                            month: 'short', 
                            day: 'numeric' 
                          })}
                        </div>
                      </div>
                      <span className="text-xs font-bold text-brand-secondary bg-white px-2 py-1 rounded-md border border-brand-neutral-light">
                        {group.items.length} {group.items.length === 1 ? 'Item' : 'Items'}
                      </span>
                    </div>

                    <div className="p-4">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="text-[10px] uppercase tracking-wider text-brand-neutral-dark border-b border-brand-neutral-light">
                            <th className="pb-2 font-bold">Product</th>
                            <th className="pb-2 font-bold text-center">Qty</th>
                            <th className="pb-2 font-bold text-right">Price</th>
                            <th className="pb-2 font-bold text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-brand-neutral-light/30 text-brand-primary">
                          {group.items.map((item, idx) => (
                            <tr key={`${group.orderId}-${idx}`} className="text-sm">
                              <td className="py-2.5">
                                <button 
                                  onClick={() => setSelectedProductId(item.productId)}
                                  className="flex items-center gap-2 hover:text-brand-secondary transition-colors text-left group/ln"
                                >
                                  <Tag className="w-3 h-3 text-brand-accent/50 group-hover/ln:text-brand-secondary" />
                                  <span className="font-semibold underline-offset-2 group-hover/ln:underline">{item.name}</span>
                                </button>
                              </td>
                              <td className="py-2.5 text-center">{item.quantity}</td>
                              <td className="py-2.5 text-right text-brand-secondary">{formatCurrency(item.price)}</td>
                              <td className="py-2.5 text-right font-bold">{formatCurrency(item.total)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr>
                            <td colSpan={3} className="pt-4 text-right text-xs font-bold uppercase text-brand-secondary">Order Total:</td>
                            <td className="pt-4 text-right text-base font-bold text-brand-primary">{formatCurrency(group.total)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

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
