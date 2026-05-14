import React, { useEffect, useState } from "react";
import { X, Loader2, Package, TrendingUp, History, DollarSign, ShoppingCart } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface PriceChange {
  Id: number;
  ProductId: number;
  OldPrice: number;
  NewPrice: number;
  ChangedAt: string;
}

interface ProductDetails {
  Id: number;
  Name: string;
  Description?: string;
  BasePrice?: number;
  priceHistory: PriceChange[];
  stats: {
    totalUnits: number;
    totalRevenue: number;
    orderCount: number;
  };
}

interface ProductDetailsPopupProps {
  productId: number;
  onClose: () => void;
}

export default function ProductDetailsPopup({ productId, onClose }: ProductDetailsPopupProps) {
  const [product, setProduct] = useState<ProductDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchDetails() {
      try {
        setLoading(true);
        const res = await fetch(`/api/products/${productId}`);
        if (!res.ok) throw new Error("Failed to load product details");
        const data = await res.json();
        setProduct(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong");
      } finally {
        setLoading(false);
      }
    }
    fetchDetails();
  }, [productId]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-brand-primary/40 backdrop-blur-sm"
      />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="p-6 border-b border-brand-neutral-light flex items-center justify-between bg-white sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <div className="bg-brand-primary/10 p-3 rounded-2xl text-brand-primary">
              <Package className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-brand-primary leading-tight">
                {loading ? "Loading Product..." : product?.Name}
              </h2>
              <p className="text-sm text-brand-secondary">Product ID: #{productId}</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-full transition-colors text-brand-neutral-dark"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-8 custom-scrollbar text-brand-primary">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-4">
              <Loader2 className="w-10 h-10 animate-spin text-brand-secondary" />
              <p className="text-brand-secondary font-medium italic">Unboxing details...</p>
            </div>
          ) : error ? (
            <div className="py-20 text-center">
              <p className="text-red-500 font-bold">{error}</p>
              <button 
                onClick={onClose}
                className="mt-4 text-brand-primary underline"
              >
                Go back
              </button>
            </div>
          ) : product ? (
            <>
              {/* Stats Overview */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-brand-neutral-light/20 p-4 rounded-2xl">
                  <div className="flex items-center gap-2 text-brand-secondary text-[10px] font-bold uppercase tracking-wider mb-1">
                    <TrendingUp className="w-3 h-3" /> Sales Volume
                  </div>
                  <p className="text-lg font-bold">{product.stats.totalUnits} units</p>
                </div>
                <div className="bg-brand-neutral-light/20 p-4 rounded-2xl">
                  <div className="flex items-center gap-2 text-brand-secondary text-[10px] font-bold uppercase tracking-wider mb-1">
                    <DollarSign className="w-3 h-3" /> Total Revenue
                  </div>
                  <p className="text-lg font-bold">{formatCurrency(product.stats.totalRevenue)}</p>
                </div>
                <div className="bg-brand-neutral-light/20 p-4 rounded-2xl">
                  <div className="flex items-center gap-2 text-brand-secondary text-[10px] font-bold uppercase tracking-wider mb-1">
                    <ShoppingCart className="w-3 h-3" /> Orders
                  </div>
                  <p className="text-lg font-bold">{product.stats.orderCount}</p>
                </div>
              </div>

              {/* Description */}
              {product.Description && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-brand-neutral-dark">Description</h3>
                  <p className="text-brand-primary leading-relaxed bg-slate-50 p-5 rounded-2xl border border-slate-100">
                    {product.Description}
                  </p>
                </div>
              )}

              {/* Price History */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <History className="w-5 h-5 text-brand-secondary" />
                  <h3 className="text-sm font-bold uppercase tracking-widest text-brand-neutral-dark">Price Adjustment History</h3>
                </div>
                
                {product.priceHistory.length > 0 ? (
                  <div className="bg-white border border-brand-neutral-light rounded-2xl overflow-hidden divide-y divide-slate-100">
                    {product.priceHistory.map((change) => (
                      <div key={change.Id} className="p-4 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-bold text-brand-secondary uppercase mb-1">Date changed</p>
                          <p className="text-sm font-medium">{formatDate(change.ChangedAt)}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-bold text-brand-secondary uppercase mb-1">Price shift</p>
                          <div className="flex items-center gap-2 font-bold select-none">
                            <span className="text-brand-neutral-dark line-through text-xs">{formatCurrency(change.OldPrice)}</span>
                            <span className="text-brand-accent">→</span>
                            <span className={change.NewPrice > change.OldPrice ? "text-red-600" : "text-green-600"}>
                              {formatCurrency(change.NewPrice)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-slate-50 p-8 text-center rounded-2xl border border-dashed border-slate-200">
                    <p className="text-brand-neutral-dark italic">No price adjustments recorded for this product.</p>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
        
        {!loading && product && (
          <div className="p-6 bg-slate-50 border-t border-brand-neutral-light">
            <button 
              onClick={onClose}
              className="w-full bg-brand-primary text-white font-bold py-4 rounded-2xl hover:bg-brand-secondary transition-colors shadow-lg shadow-brand-primary/20"
            >
              Done Viewing
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
