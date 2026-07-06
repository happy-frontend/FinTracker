"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { IncomeList } from "@/components/ui/income-list";
import { DateFilter, DateRange } from "@/components/ui/date-filter";
import { FileText, Calendar, Hash, IndianRupee, Clock, Search, X, ChevronLeft, ChevronRight, Plus, ReceiptText } from "lucide-react";
import { BookingForm } from "@/components/ui/booking-form";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export default function IncomePage() {
    const [refreshList, setRefreshList] = useState(0);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedRange, setSelectedRange] = useState<DateRange>({
        label: "All Time",
        startDate: null,
        endDate: null
    });
    const [metrics, setMetrics] = useState({
        totalBookings: 0,
        totalRevenue: 0,
        pendingPayments: 0,
    });
    const [loading, setLoading] = useState(true);

    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [totalRecords, setTotalRecords] = useState(0);
    const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);

    // Reset pagination when search query or date range changes
    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, selectedRange]);

    useEffect(() => {
        async function fetchIncomeMetrics() {
            setLoading(true);

            let query = supabase.from("income").select("booking_amount, amount_received, date");
            
            if (selectedRange.startDate && selectedRange.endDate) {
                query = query.gte("date", format(selectedRange.startDate, "yyyy-MM-dd")).lte("date", format(selectedRange.endDate, "yyyy-MM-dd"));
            }

            const { data, error } = await query;

            if (error) {
                console.error("Error fetching metrics:", error);
            } else if (data) {
                let revenue = 0;
                let pending = 0;
                data.forEach(item => {
                    revenue += (Number(item.booking_amount) || 0);
                    pending += (Number(item.booking_amount) || 0) - (Number(item.amount_received) || 0);
                });

                setMetrics({
                    totalBookings: data.length,
                    totalRevenue: revenue,
                    pendingPayments: pending,
                });
            }

            setLoading(false);
        }

        fetchIncomeMetrics();
    }, [selectedRange, refreshList]);

    return (
        <div className="space-y-6 md:space-y-12 animate-in fade-in duration-700">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 md:gap-6 border-b border-outline-variant/10 pb-4 md:pb-8">
                <div className="max-w-2xl">
                    <h1 className="text-2xl md:text-5xl font-display font-bold text-primary leading-tight">
                        Income
                    </h1>
                    <p className="text-sm md:text-lg text-on-surface-variant font-medium mt-2 md:mt-3 max-w-lg leading-relaxed">
                        All income from bookings and events.
                    </p>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 flex-shrink-0 w-full md:w-auto">
                    <button
                        onClick={() => setIsBookingModalOpen(true)}
                        className="btn-primary py-2 px-4 text-[10px] sm:text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-primary/15 hover:shadow-primary/25 transition-all duration-300 w-full sm:w-auto shrink-0"
                    >
                        <Plus className="w-4 h-4" /> Record New Booking
                    </button>
                    <div className="flex-shrink-0">
                        <DateFilter selectedRange={selectedRange} onChange={setSelectedRange} />
                    </div>
                </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid gap-4 md:gap-6 grid-cols-2 lg:grid-cols-4">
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

                <div className="surface-paper p-4 md:p-8 group hover:translate-y-[-2px] transition-all duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-2 bg-secondary-container/20 rounded-lg text-secondary">
                            <Hash className="w-5 h-5" />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/40">Bookings</span>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant">Total Bookings</p>
                    <p className="mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold text-primary">
                        {loading ? "..." : metrics.totalBookings}
                    </p>
                </div>

                <div className="surface-paper p-4 md:p-8 group hover:translate-y-[-2px] transition-all duration-300 border-b-4 border-primary">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-2 bg-primary/10 rounded-lg text-primary">
                            <IndianRupee className="w-5 h-5" />
                        </div>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant">Total Income</p>
                    <p className="mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold text-primary">
                        {loading ? "..." : `₹${metrics.totalRevenue.toLocaleString()}`}
                    </p>
                </div>

                <div className={cn(
                    "surface-paper p-4 md:p-8 group hover:translate-y-[-2px] transition-all duration-300 border-b-4",
                    metrics.pendingPayments > 0 ? "border-error/20" : "border-success/20"
                )}>
                    <div className="flex items-center justify-between mb-4">
                        <div className={cn(
                            "p-2 rounded-lg",
                            metrics.pendingPayments > 0 ? "bg-error-container/30 text-error" : "bg-success-container/30 text-success"
                        )}>
                            <Clock className="w-5 h-5" />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/40">Payments</span>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant">Pending Payments</p>
                    <p className={cn(
                        "mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold",
                        metrics.pendingPayments > 0 ? "text-error" : "text-success"
                    )}>
                        {loading ? "..." : `₹${metrics.pendingPayments.toLocaleString()}`}
                    </p>
                </div>
            </div>

            {/* List Container */}
            <div className="grid gap-8">
                <div className="surface-paper overflow-hidden flex flex-col h-full lg:min-h-[calc(100vh-32rem)]">
                    <div className="bg-[#4d0505] px-8 py-4 border-b border-outline-variant/10 flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
                        <h2 className="text-sm font-display font-bold uppercase tracking-[0.2em] text-white flex items-center gap-2">
                            <FileText className="w-4 h-4 text-white/80" />
                            Booking Records
                        </h2>
                        
                        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 w-full md:w-auto">
                            {/* Page Size & Pagination Controls (Top) */}
                            <div className="flex items-center gap-4 sm:gap-6 justify-between sm:justify-start w-full sm:w-auto">
                                <div className="flex items-center gap-2.5">
                                    <span className="text-[10px] font-bold text-white/70 uppercase tracking-wider">Show:</span>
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
                                    placeholder="Search bookings..."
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
                        <IncomeList 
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
                    The Digital Curator &bull; Financial Excellence
                </p>
            </div>

            {/* BOOKING MODAL */}
            {isBookingModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-10 overflow-y-auto custom-scrollbar">
                    {/* Backdrop */}
                    <div 
                        className="fixed inset-0 bg-[#4d0505]/10 backdrop-blur-md transition-opacity duration-500" 
                        onClick={() => setIsBookingModalOpen(false)} 
                    />
                    
                    {/* Modal Content Card */}
                    <div className="relative bg-surface-container-lowest border border-outline-variant/10 rounded-2xl shadow-[0_32px_64px_rgba(77,5,5,0.08)] w-full max-w-4xl overflow-hidden scale-in animate-in duration-300 slide-in-from-bottom-4 flex flex-col max-h-[90vh]">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between px-6 sm:px-8 py-5 border-b border-outline-variant/5 bg-primary/5 shrink-0">
                            <div>
                                <h3 className="text-lg font-display font-bold text-primary flex items-center gap-2.5">
                                    <ReceiptText className="w-5 h-5 opacity-40 text-primary" />
                                    New Booking Registration
                                </h3>
                                <p className="text-[10px] font-bold text-on-surface-variant/50 uppercase tracking-widest mt-0.5">Event details & Financial mapping</p>
                            </div>
                            <button 
                                onClick={() => setIsBookingModalOpen(false)}
                                className="p-2 text-on-surface-variant/40 hover:text-primary hover:bg-primary/5 transition-all duration-300 rounded-xl"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        
                        {/* Scrollable Form Body */}
                        <div className="flex-1 overflow-y-auto p-6 sm:p-8 custom-scrollbar">
                            <BookingForm 
                                onSuccess={() => {
                                    setIsBookingModalOpen(false);
                                    setRefreshList(prev => prev + 1);
                                }} 
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
