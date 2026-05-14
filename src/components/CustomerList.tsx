import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, User, MapPin, Phone, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { formatCustomerName, isEmpty, formatPhoneNumber } from "../lib/utils";

interface Customer {
  Id: number;
  FirstName: string;
  LastName: string;
  Phone: string | null;
  City: string | null;
  State: string | null;
  Zip: string | null;
  MatchedOrderId?: number | null;
}

interface PaginationData {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export default function CustomerList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [pagination, setPagination] = useState<PaginationData | null>(null);
  const [searchTerm, setSearchTerm] = useState(searchParams.get("search") || "");
  const [cityFilter, setCityFilter] = useState(searchParams.get("city") || "");
  const [stateFilter, setStateFilter] = useState(searchParams.get("state") || "");
  const [zipFilter, setZipFilter] = useState(searchParams.get("zip") || "");
  const [metadata, setMetadata] = useState<{ cities: string[], states: string[], zips: string[] }>({ cities: [], states: [], zips: [] });
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  
  useEffect(() => {
    if (loading || loadingMore) return;
    
    const obs = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && pagination && page < pagination.totalPages) {
        setPage(prev => prev + 1);
      }
    }, { rootMargin: "400px" });
    
    if (sentinelRef.current) obs.observe(sentinelRef.current);
    return () => obs.disconnect();
  }, [loading, loadingMore, pagination, page]);

  const fetchCustomers = async (query: string, city: string, state: string, zip: string, pageNum: number) => {
    const isInitial = pageNum === 1;
    if (isInitial) {
      setLoading(true);
      setCustomers([]); // Clear immediately for new search
    } else {
      setLoadingMore(true);
    }

    try {
      let url = `/api/customers?search=${encodeURIComponent(query)}&page=${pageNum}&limit=9`;
      if (city) url += `&city=${encodeURIComponent(city)}`;
      if (state) url += `&state=${encodeURIComponent(state)}`;
      if (zip) url += `&zip=${encodeURIComponent(zip)}`;
      
      const response = await fetch(url);
      if (!response.ok) throw new Error("Failed to fetch customers");
      const result = await response.json();
      
      setCustomers(prev => isInitial ? result.data : [...prev, ...result.data]);
      setPagination(result.pagination);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  // Fetch states once on mount
  useEffect(() => {
    const fetchStates = async () => {
      try {
        const res = await fetch("/api/metadata/states");
        const states = await res.json();
        setMetadata(prev => ({ ...prev, states }));
      } catch (err) {
        console.error("Failed to fetch states", err);
      }
    };
    fetchStates();
  }, []);

  // Fetch cities when state changes
  useEffect(() => {
    const fetchCities = async () => {
      try {
        let url = "/api/metadata/cities";
        if (stateFilter) url += `?state=${encodeURIComponent(stateFilter)}`;
        
        const res = await fetch(url);
        const cities = await res.json();
        setMetadata(prev => ({ ...prev, cities }));
        
        // If current city is not in new list, it will naturally be filtered by the backend search
        // but for better UX we could keep it if it's still valid or clear if not.
        // For now, let's just update the list.
      } catch (err) {
        console.error("Failed to fetch cities", err);
      }
    };
    fetchCities();
  }, [stateFilter]);

  // Fetch zips when state or city changes
  useEffect(() => {
    const fetchZips = async () => {
      try {
        let url = "/api/metadata/zips";
        const params = new URLSearchParams();
        if (stateFilter) params.append("state", stateFilter);
        if (cityFilter) params.append("city", cityFilter);
        
        const queryString = params.toString();
        if (queryString) url += `?${queryString}`;
        
        const res = await fetch(url);
        const zips = await res.json();
        setMetadata(prev => ({ ...prev, zips }));
      } catch (err) {
        console.error("Failed to fetch zips", err);
      }
    };
    fetchZips();
  }, [stateFilter, cityFilter]);

  // Sync search and filters with URL
  useEffect(() => {
    const query = searchParams.get("search") || "";
    const city = searchParams.get("city") || "";
    const state = searchParams.get("state") || "";
    const zip = searchParams.get("zip") || "";
    
    if (query !== searchTerm) setSearchTerm(query);
    if (city !== cityFilter) setCityFilter(city);
    if (state !== stateFilter) setStateFilter(state);
    if (zip !== zipFilter) setZipFilter(zip);
    
    setPage(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
    fetchCustomers(query, city, state, zip, 1);
  }, [searchParams]);

  // Debounce search term changes to URL
  useEffect(() => {
    const handler = setTimeout(() => {
      const currentQuery = searchParams.get("search") || "";
      const currentCity = searchParams.get("city") || "";
      const currentState = searchParams.get("state") || "";
      const currentZip = searchParams.get("zip") || "";

      const newParams: any = {};
      if (searchTerm) newParams.search = searchTerm;
      if (cityFilter) newParams.city = cityFilter;
      if (stateFilter) newParams.state = stateFilter;
      if (zipFilter) newParams.zip = zipFilter;

      const hasChanged = 
        searchTerm !== currentQuery || 
        cityFilter !== currentCity || 
        stateFilter !== currentState ||
        zipFilter !== currentZip;

      if (hasChanged) {
        setSearchParams(newParams, { replace: true });
      }
    }, 500);

    return () => clearTimeout(handler);
  }, [searchTerm, cityFilter, stateFilter, zipFilter, setSearchParams, searchParams]);

  // Load more data when page changes
  useEffect(() => {
    if (page > 1) {
      const query = searchParams.get("search") || "";
      const city = searchParams.get("city") || "";
      const state = searchParams.get("state") || "";
      const zip = searchParams.get("zip") || "";
      fetchCustomers(query, city, state, zip, page);
    }
  }, [page]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchParams({ search: searchTerm });
  };

  return (
    <div className="space-y-8">
      <section className="bg-white p-8 rounded-2xl shadow-sm border border-brand-neutral-light">
        <h2 className="text-2xl font-bold mb-6 text-brand-primary">Customer Registry</h2>
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-secondary w-5 h-5" />
            <input
              type="text"
              placeholder="Search by name, phone, zip or order (#001)..."
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-brand-neutral-dark focus:ring-2 focus:ring-brand-secondary focus:border-brand-secondary outline-none transition-all bg-white"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase text-brand-neutral-dark ml-1">State</label>
              <select 
                value={stateFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setStateFilter(val);
                  setCityFilter("");
                  setZipFilter("");
                }}
                className="w-full px-3 py-2 rounded-lg border border-brand-neutral-dark bg-white outline-none focus:ring-2 focus:ring-brand-secondary text-sm text-brand-primary"
              >
                <option value="">All States</option>
                {metadata.states.map(state => (
                  <option key={state} value={state}>{state}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold uppercase text-brand-neutral-dark ml-1">City</label>
              <select 
                value={cityFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setCityFilter(val);
                  setZipFilter("");
                }}
                className="w-full px-3 py-2 rounded-lg border border-brand-neutral-dark bg-white outline-none focus:ring-2 focus:ring-brand-secondary text-sm text-brand-primary"
              >
                <option value="">All Cities</option>
                {metadata.cities.map(city => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold uppercase text-brand-neutral-dark ml-1">Zip Code</label>
              <select 
                value={zipFilter}
                onChange={(e) => setZipFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-brand-neutral-dark bg-white outline-none focus:ring-2 focus:ring-brand-secondary text-sm text-brand-primary"
              >
                <option value="">All Zips</option>
                {metadata.zips.map(z => (
                  <option key={z} value={z}>{z}</option>
                ))}
              </select>
            </div>
          </div>
        </form>
      </section>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-xl">
          Error: {error}
        </div>
      )}

      {loading && customers.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 space-y-4">
          <Loader2 className="w-12 h-12 text-brand-secondary animate-spin" />
          <p className="text-brand-neutral-dark font-medium italic">Steeping your data...</p>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence mode="popLayout">
              {customers.map((customer, index) => {
                  const fullName = `${customer.FirstName} ${customer.LastName}`;
                  const query = searchTerm.toLowerCase().trim();
                  const queryDigits = query.replace(/\D/g, "");
                  const isNameMatch = query && !query.startsWith('#') && fullName.toLowerCase().includes(query);
                  const isPhoneMatch = query && !query.startsWith('#') && (
                    (queryDigits.length > 0 && customer.Phone?.replace(/\D/g, "").includes(queryDigits)) ||
                    customer.Phone?.toLowerCase().includes(query)
                  );
                  const isZipMatch = query && !query.startsWith('#') && customer.Zip?.toLowerCase().includes(query);
                  const isOrderMatch = query.startsWith('#') && customer.MatchedOrderId;

                  return (
                    <motion.div
                      key={customer.Id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: (index % 9) * 0.05 }}
                      whileHover={{ y: -5 }}
                      className="bg-white p-6 rounded-2xl shadow-sm border border-brand-neutral-light hover:shadow-md transition-all flex flex-col h-full"
                    >
                      <div className="flex items-center gap-4 mb-4">
                        <div className={`p-3 rounded-full ${isNameMatch ? 'bg-brand-accent/20 text-brand-accent' : 'bg-brand-secondary/10 text-brand-secondary'}`}>
                          <User className="w-6 h-6" />
                        </div>
                        <div>
                          <h3 className={`text-xl font-bold ${isNameMatch ? 'text-brand-accent' : 'text-brand-primary'}`}>
                            {formatCustomerName(customer.FirstName, customer.LastName)}
                          </h3>
                        </div>
                      </div>
                      
                      <div className="space-y-2 mt-2 flex-grow">
                        {!isEmpty(customer.Phone) && (
                          <p className={`text-sm flex items-center gap-2 ${isPhoneMatch ? 'text-brand-accent font-semibold' : 'text-brand-primary'}`}>
                            <Phone className={`w-4 h-4 ${isPhoneMatch ? 'text-brand-accent' : 'text-brand-secondary'}`} /> 
                            {formatPhoneNumber(customer.Phone)}
                          </p>
                        )}
                        <div className="space-y-1">
                          {(!isEmpty(customer.City) || !isEmpty(customer.State) || !isEmpty(customer.Zip)) && (
                            <div className={`text-sm flex items-center gap-2 ${isZipMatch ? 'text-brand-accent font-semibold' : 'text-brand-primary'}`}>
                              <MapPin className={`w-4 h-4 shrink-0 ${isZipMatch ? 'text-brand-accent' : 'text-brand-secondary'}`} />
                              <div className="flex flex-wrap gap-1 items-center">
                                {!isEmpty(customer.City) && <span>{customer.City},</span>}
                                {!isEmpty(customer.State) && <span>{customer.State}</span>}
                                {!isEmpty(customer.Zip) && <span>{customer.Zip}</span>}
                              </div>
                            </div>
                          )}
                          {isOrderMatch && (
                            <div className="mt-2 py-1 px-3 bg-brand-accent/10 rounded-lg border border-brand-accent/20 inline-block">
                              <p className="text-xs font-bold text-brand-accent">
                                Recent Order: <span className="font-mono">#{String(customer.MatchedOrderId).padStart(5, '0')}</span>
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      <Link
                        to={`/customers/${customer.Id}?${searchParams.toString()}`}
                        className="mt-6 block text-center py-3 px-4 rounded-xl border border-brand-primary text-brand-primary font-semibold hover:bg-brand-primary/5 transition-all"
                      >
                        View Details & Orders
                      </Link>
                    </motion.div>
                  );
                })}
            </AnimatePresence>

            {!loading && customers.length === 0 && (
              <div className="col-span-full py-20 text-center bg-white rounded-2xl border border-dashed border-brand-neutral-dark">
                <Search className="w-12 h-12 mx-auto text-brand-neutral-dark mb-4" />
                <p className="text-xl text-brand-neutral-dark">No customers found matching your search.</p>
                <p className="text-brand-secondary mt-1">Try a different name or browse the full list.</p>
              </div>
            )}
          </div>

          <div ref={sentinelRef} className="h-4 w-full" />

          {loadingMore && (
            <div className="flex justify-center py-8">
              <div className="flex items-center gap-3 text-brand-neutral-dark font-medium italic">
                <Loader2 className="w-6 h-6 text-brand-secondary animate-spin" />
                Brewing more records...
              </div>
            </div>
          )}
          
          {pagination && page >= pagination.totalPages && customers.length > 0 && (
            <p className="text-center text-brand-secondary text-sm italic py-8 border-t border-brand-neutral-light">
              All customers have been served.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
