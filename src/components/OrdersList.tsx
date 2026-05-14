import React, { useEffect, useState, useRef, useCallback } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Loader2, ArrowLeft, Package, User, Calendar, ExternalLink, Search, Tag } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import ProductDetailsPopup from "./ProductDetailsPopup";

interface Order {
  orderId: number;
  date: string;
  CustomerId: number;
  FirstName: string;
  LastName: string;
  total: number;
  products: string;
}

export default function OrdersList() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);

  const observer = useRef<IntersectionObserver | null>(null);
  const lastOrderElementRef = useCallback((node: HTMLTableRowElement | null) => {
    if (loading || loadingMore) return;
    if (observer.current) observer.current.disconnect();
    observer.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) {
        setPage(prevPage => prevPage + 1);
      }
    });
    if (node) observer.current.observe(node);
  }, [loading, loadingMore, hasMore]);

  // Reset when searchParams changes
  useEffect(() => {
    setOrders([]);
    setPage(1);
    setLoading(true);
    setHasMore(false);
  }, [searchParams]);

  useEffect(() => {
    async function fetchOrders() {
      if (page > 1) setLoadingMore(true);
      try {
        const queryParams = new URLSearchParams(searchParams);
        queryParams.append("page", String(page));
        queryParams.append("limit", "20");
        
        const res = await fetch(`/api/orders?${queryParams.toString()}`);
        const result = await res.json();
        
        setOrders(prev => page === 1 ? result.data : [...prev, ...result.data]);
        setHasMore(result.hasMore);
        setTotal(result.total);
      } catch (error) {
        console.error("Error fetching orders:", error);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    }
    fetchOrders();
  }, [page, searchParams]);

  const filteredOrders = orders.filter(order => {
    const searchLower = searchTerm.toLowerCase();
    const fullName = `${order.FirstName} ${order.LastName}`.toLowerCase();
    const productsString = (order.products || "").toLowerCase();
    return (
      fullName.includes(searchLower) || 
      String(order.orderId).includes(searchLower) ||
      productsString.includes(searchLower)
    );
  });

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  if (loading && page === 1) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <Loader2 className="w-12 h-12 text-brand-secondary animate-spin" />
        <p className="text-brand-neutral-dark font-medium italic">Polling global supply...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/reports" className="p-2 hover:bg-slate-100 rounded-full transition-colors">
            <ArrowLeft className="w-6 h-6 text-brand-primary" />
          </Link>
          <h2 className="text-3xl font-bold text-brand-primary">Order History</h2>
        </div>
        <div className="bg-brand-neutral-light/30 px-4 py-2 rounded-xl text-brand-primary font-bold text-sm">
          {total} Total Records
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm border border-brand-neutral-light">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-secondary w-5 h-5" />
          <input
            type="text"
            placeholder="Search within loaded orders..."
            className="w-full pl-10 pr-4 py-3 rounded-xl border border-brand-neutral-dark focus:ring-2 focus:ring-brand-secondary outline-none transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-brand-neutral-light overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-brand-neutral-light">
            <tr>
              <th className="px-6 py-4 text-xs font-bold uppercase text-brand-neutral-dark">ID</th>
              <th className="px-6 py-4 text-xs font-bold uppercase text-brand-neutral-dark">Customer</th>
              <th className="px-6 py-4 text-xs font-bold uppercase text-brand-neutral-dark">Products</th>
              <th className="px-6 py-4 text-xs font-bold uppercase text-brand-neutral-dark">Date</th>
              <th className="px-6 py-4 text-xs font-bold uppercase text-brand-neutral-dark text-right">Total</th>
              <th className="px-6 py-4 text-xs font-bold uppercase text-brand-neutral-dark text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <AnimatePresence>
              {filteredOrders.map((order, index) => (
                <motion.tr 
                  key={order.orderId}
                  ref={index === filteredOrders.length - 1 ? lastOrderElementRef : null}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="hover:bg-slate-50 transition-colors"
                >
                  <td className="px-6 py-4 font-mono font-bold text-brand-primary">
                    #{String(order.orderId).padStart(5, '0')}
                  </td>
                  <td className="px-6 py-4">
                    <Link 
                      to={`/customers/${order.CustomerId}?from=orders`} 
                      className="flex items-center gap-2 text-brand-primary font-semibold hover:text-brand-accent transition-colors"
                    >
                      <User className="w-4 h-4 text-brand-secondary" />
                      {order.FirstName} {order.LastName}
                    </Link>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1.5 max-w-xs transition-opacity duration-300">
                      {order.products?.split('|').map((p, i) => {
                        const [id, name] = p.split(':');
                        return (
                          <button
                            key={`${order.orderId}-${id}-${i}`}
                            onClick={() => setSelectedProductId(parseInt(id))}
                            className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-brand-primary/10 text-brand-primary px-2.5 py-1 rounded-full text-[10px] font-bold transition-colors group"
                          >
                            <Tag className="w-2.5 h-2.5 opacity-50 group-hover:text-brand-accent transition-colors" />
                            {name}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-brand-secondary">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      {new Date(order.date).toLocaleDateString(undefined, { 
                        year: 'numeric', 
                        month: 'short', 
                        day: 'numeric' 
                      })}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <span className="font-bold text-brand-accent">{formatCurrency(order.total)}</span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <Link 
                      to={`/customers/${order.CustomerId}?from=orders`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-brand-secondary hover:text-brand-primary transition-colors"
                    >
                      Details <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </td>
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>

        {loadingMore && (
          <div className="py-4 flex justify-center">
            <Loader2 className="w-6 h-6 text-brand-secondary animate-spin" />
          </div>
        )}

        {filteredOrders.length === 0 && !loadingMore && (
          <div className="py-20 text-center">
            <Package className="w-12 h-12 mx-auto text-brand-neutral-dark mb-4 opacity-50" />
            <p className="text-xl text-brand-neutral-dark">No orders found.</p>
          </div>
        )}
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
