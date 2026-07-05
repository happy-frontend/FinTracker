"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { ExpensesList } from "@/components/ui/expenses-list";
import { DateFilter, DateRange } from "@/components/ui/date-filter";
import { CreditCard, Calendar, Hash, IndianRupee, Activity, Truck, Search, X, ChevronLeft, ChevronRight } from "lucide-react";
import { format } from "date-fns";

export default function ExpensesPage() {
    const [refreshList, setRefreshList] = useState(0);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedRange, setSelectedRange] = useState<DateRange>({
        label: "All Time",
        startDate: null,
        endDate: null
    });
    const [metrics, setMetrics] = useState({
        totalEvents: 0,
        totalExpenses: 0,
        totalLabour: 0,
        totalTransport: 0
    });
    const [loading, setLoading] = useState(true);

    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [totalRecords, setTotalRecords] = useState(0);

    // Reset pagination when search query or date range changes
    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, selectedRange]);

    useEffect(() => {
        async function fetchExpensesMetrics() {
            setLoading(true);

            let query = supabase.from("expenses").select("labour_cost, transport_cost, date");
            
            if (selectedRange.startDate && selectedRange.endDate) {
                query = query.gte("date", format(selectedRange.startDate, "yyyy-MM-dd")).lte("date", format(selectedRange.endDate, "yyyy-MM-dd"));
            }

            const { data, error } = await query;

            if (error) {
                console.error("Error fetching metrics:", error);
            } else if (data) {
                let labour = 0;
                let transport = 0;
                data.forEach(item => {
                    labour += (Number(item.labour_cost) || 0);
                    transport += (Number(item.transport_cost) || 0);
                });

                setMetrics({
                    totalEvents: data.length,
                    totalExpenses: labour + transport,
                    totalLabour: labour,
                    totalTransport: transport
                });
            }

            setLoading(false);
        }

        fetchExpensesMetrics();
    }, [selectedRange, refreshList]);

    return (
        <div className="space-y-6 md:space-y-12 animate-in fade-in duration-700">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 md:gap-6 border-b border-outline-variant/10 pb-4 md:pb-8">
                <div className="max-w-2xl">
                    <h1 className="text-2xl md:text-5xl font-display font-bold text-primary leading-tight">
                        Expenses
                    </h1>
                    <p className="text-sm md:text-lg text-on-surface-variant font-medium mt-2 md:mt-3 max-w-lg leading-relaxed">
                        All expenses per booking — labour, transport, and other costs.
                    </p>
                </div>
                <div className="flex-shrink-0">
                    <DateFilter selectedRange={selectedRange} onChange={setSelectedRange} />
                </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid gap-4 md:gap-6 grid-cols-2 lg:grid-cols-5">
                {/* 1. Time Period */}
                <div className="surface-paper p-4 md:p-8 group hover:translate-y-[-2px] transition-all duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-2 bg-primary/10 rounded-lg text-primary">
                            <Calendar className="w-5 h-5" />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/40">Timeline</span>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant">Time Period</p>
                    <p className="mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold text-primary truncate" title={selectedRange.label}>
                        {selectedRange.label}
                    </p>
                    {selectedRange.startDate && selectedRange.endDate && (
                        <p className="mt-1 text-[8px] sm:text-[10px] font-bold text-on-surface-variant/30 uppercase tracking-tighter">
                            {format(selectedRange.startDate, 'MMM d')} — {format(selectedRange.endDate, 'MMM d, yyyy')}
                        </p>
                    )}
                </div>

                {/* 2. Total Events */}
                <div className="surface-paper p-4 md:p-8 group hover:translate-y-[-2px] transition-all duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-2 bg-secondary-container/20 rounded-lg text-secondary">
                            <Hash className="w-5 h-5" />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/40">Events</span>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant">Total Events</p>
                    <p className="mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold text-primary">
                        {loading ? "..." : metrics.totalEvents}
                    </p>
                </div>

                {/* 3. Total Expenses */}
                <div className="surface-paper p-4 md:p-8 group hover:translate-y-[-2px] transition-all duration-300 border-b-4 border-primary">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-2 bg-primary/10 rounded-lg text-primary">
                            <IndianRupee className="w-5 h-5" />
                        </div>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant">Total Expenses</p>
                    <p className="mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold text-primary">
                        {loading ? "..." : `₹${metrics.totalExpenses.toLocaleString()}`}
                    </p>
                </div>

                {/* 4. Total Labour */}
                <div className="surface-paper p-4 md:p-8 group hover:translate-y-[-2px] transition-all duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-2 bg-secondary-container/20 rounded-lg text-secondary">
                            <Activity className="w-5 h-5" />
                        </div>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant">Total Labour</p>
                    <p className="mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold text-primary">
                        {loading ? "..." : `₹${metrics.totalLabour.toLocaleString()}`}
                    </p>
                </div>

                {/* 5. Total Transport */}
                <div className="surface-paper p-4 md:p-8 group hover:translate-y-[-2px] transition-all duration-300 col-span-2 lg:col-span-1">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-2 bg-secondary-container/20 rounded-lg text-secondary">
                            <Truck className="w-5 h-5" />
                        </div>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant">Total Transport</p>
                    <p className="mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold text-primary">
                        {loading ? "..." : `₹${metrics.totalTransport.toLocaleString()}`}
                    </p>
                </div>
            </div>

            {/* List Container */}
            <div className="grid gap-8">
                <div className="surface-paper overflow-hidden flex flex-col h-full lg:min-h-[calc(100vh-32rem)]">
                    <div className="bg-[#4d0505] px-8 py-4 border-b border-outline-variant/10 flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
                        <h2 className="text-sm font-display font-bold uppercase tracking-[0.2em] text-white flex items-center gap-2">
                            <CreditCard className="w-4 h-4 text-white/80" />
                            Expense Records
                        </h2>
                        
                        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 w-full md:w-auto">
                            {/* Page Size & Pagination Controls (Top) */}
                            <div className="flex items-center gap-4 sm:gap-6 justify-between sm:justify-start w-full sm:w-auto">
                                <div className="flex items-center gap-2.5">
                                    <span className="text-[10px] font-bold text-white/77 uppercase tracking-wider">Show:</span>
                                    <select
                                        value={pageSize}
                                        onChange={(e) => {
                                            setPageSize(Number(e.target.value));
                                            setCurrentPage(1);
                                        }}
                                        className="bg-white/10 border border-white/20 rounded-lg px-2 py-0.5 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-white/20 cursor-pointer [&>option]:text-black"
                                    >
                                        <option value={10}>10 rows</option>
                                        <option value={20}>20 rows</option>
                                        <option value={50}>50 rows</option>
                                        <option value={100}>100 rows</option>
                                    </select>
                                </div>
                                
                                {Math.ceil(totalRecords / pageSize) > 1 && (
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                            disabled={currentPage === 1}
                                            className="p-1 rounded-lg border border-white/20 hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                                            title="Previous Page"
                                        >
                                            <ChevronLeft className="w-3.5 h-3.5 text-white" />
                                        </button>
                                        <span className="text-[10px] font-bold text-white/90 uppercase tracking-widest px-1 whitespace-nowrap">
                                            {currentPage} / {Math.ceil(totalRecords / pageSize)}
                                        </span>
                                        <button
                                            onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(totalRecords / pageSize)))}
                                            disabled={currentPage === Math.ceil(totalRecords / pageSize)}
                                            className="p-1 rounded-lg border border-white/20 hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                                            title="Next Page"
                                        >
                                            <ChevronRight className="w-3.5 h-3.5 text-white" />
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Search Box */}
                            <div className="relative max-w-xs w-full flex items-center bg-white border border-outline-variant/30 rounded-lg px-3.5 py-1.5 focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all duration-300">
                                <Search className="w-4 h-4 text-on-surface-variant/50 mr-2 flex-shrink-0" />
                                <input
                                    type="text"
                                    placeholder="Search expenses..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none"
                                />
                                {searchQuery && (
                                    <button 
                                        onClick={() => setSearchQuery("")}
                                        className="p-1 hover:bg-outline-variant/10 rounded-full text-on-surface-variant/50 hover:text-on-surface cursor-pointer ml-1"
                                    >
                                        <X className="w-3 h-3" />
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto custom-scrollbar p-0">
                        <ExpensesList 
                            refreshTrigger={refreshList} 
                            dateRange={selectedRange} 
                            searchQuery={searchQuery} 
                            onStatusChange={() => setRefreshList(prev => prev + 1)}
                            currentPage={currentPage}
                            setCurrentPage={setCurrentPage}
                            pageSize={pageSize}
                            setPageSize={setPageSize}
                            onTotalCountChange={setTotalRecords}
                        />
                    </div>
                </div>
            </div>

            {/* Aesthetic Footer Note */}
            <div className="pt-8 text-center">
                <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-on-surface-variant/20 italic">
                    The Digital Curator &bull; Operational Integrity
                </p>
            </div>
        </div>
    );
}
