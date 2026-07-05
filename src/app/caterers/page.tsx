"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { DateFilter, DateRange } from "@/components/ui/date-filter";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { UtensilsCrossed, ChevronLeft, ChevronRight, Edit2, Trash2, X, Receipt, IndianRupee, Hash, CheckCircle2, Clock } from "lucide-react";
import { toast } from "sonner";

type CatererSummaryData = {
    name: string;
    totalBookings: number;
    totalAmount: number;
    totalPaid: number;
    totalPending: number;
};

type CatererBookingRecord = {
    id: string;
    date: string;
    caterer?: string | null;
    palace?: string | null;
    booking_amount: number;
    amount_received: number;
    payment_status: string;
};

export default function CaterersPage() {
    const [selectedRange, setSelectedRange] = useState<DateRange>({
        label: "All Time",
        startDate: null,
        endDate: null
    });
    const [data, setData] = useState<CatererSummaryData[]>([]);
    const [loading, setLoading] = useState(true);

    const [metrics, setMetrics] = useState({
        totalCaterers: 0,
        totalBookings: 0,
        totalPayments: 0,
        paymentsReceived: 0,
        paymentsPending: 0
    });

    // Pagination states
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);

    // Modal management states
    const [selectedCaterer, setSelectedCaterer] = useState<CatererSummaryData | null>(null);
    const [catererBookings, setCatererBookings] = useState<CatererBookingRecord[]>([]);
    const [loadingBookings, setLoadingBookings] = useState(false);
    
    // Sub-edit state
    const [editingBooking, setEditingBooking] = useState<CatererBookingRecord | null>(null);
    const [editForm, setEditForm] = useState({
        date: "",
        caterer: "",
        palace: "",
        booking_amount: "",
        amount_received: "",
        payment_status: "Pending"
    });
    const [isSaving, setIsSaving] = useState(false);

    // Fetch Caterer aggregates
    const fetchSummary = useCallback(async () => {
        setLoading(true);

        let query = supabase.from("income").select("caterer, booking_amount, amount_received, date");

        if (selectedRange.startDate && selectedRange.endDate) {
            query = query.gte("date", format(selectedRange.startDate, "yyyy-MM-dd")).lte("date", format(selectedRange.endDate, "yyyy-MM-dd"));
        }

        const { data: incomeData, error } = await query;

        if (error) {
            console.error("Error loading caterer summary:", error);
            setLoading(false);
            return;
        }

        const map = new Map<string, CatererSummaryData>();
        let bookingsCount = 0;
        let totalAmountSum = 0;
        let totalPaidSum = 0;
        let totalPendingSum = 0;

        if (incomeData) {
            incomeData.forEach((inc) => {
                const name = inc.caterer || "Unknown";
                
                const bookingAmount = Number(inc.booking_amount) || 0;
                const amountReceived = Number(inc.amount_received) || 0;
                const pendingAmount = bookingAmount - amountReceived;
                
                bookingsCount += 1;
                totalAmountSum += bookingAmount;
                totalPaidSum += amountReceived;
                totalPendingSum += pendingAmount;

                if (!map.has(name)) {
                    map.set(name, {
                        name,
                        totalBookings: 0,
                        totalAmount: 0,
                        totalPaid: 0,
                        totalPending: 0
                    });
                }

                const stat = map.get(name)!;
                stat.totalBookings += 1;
                stat.totalAmount += bookingAmount;
                stat.totalPaid += amountReceived;
                stat.totalPending += pendingAmount;
            });
        }

        // Sort by total bookings descending then by amount descending
        const sorted = Array.from(map.values()).sort((a, b) => b.totalBookings - a.totalBookings || b.totalAmount - a.totalAmount);
        setData(sorted);
        
        setMetrics({
            totalCaterers: map.size,
            totalBookings: bookingsCount,
            totalPayments: totalAmountSum,
            paymentsReceived: totalPaidSum,
            paymentsPending: totalPendingSum,
        });

        setCurrentPage(1); // Reset page on filter change
        setLoading(false);
    }, [selectedRange]);

    useEffect(() => {
        fetchSummary();
    }, [fetchSummary]);

    // Fetch individual bookings for a caterer
    const loadCatererBookings = async (catererName: string) => {
        setLoadingBookings(true);
        const { data: bookings, error } = await supabase
            .from("income")
            .select("*")
            .eq("caterer", catererName)
            .order("date", { ascending: false });

        if (error) {
            console.error("Error loading bookings for caterer:", error);
            toast.error("Failed to load bookings");
        } else {
            setCatererBookings(bookings || []);
        }
        setLoadingBookings(false);
    };

    const handleManageCaterer = (caterer: CatererSummaryData) => {
        setSelectedCaterer(caterer);
        loadCatererBookings(caterer.name);
    };

    // Delete all records of a caterer
    const handleDeleteCaterer = async (caterer: CatererSummaryData) => {
        if (!window.confirm(`Are you sure you want to delete all ${caterer.totalBookings} bookings for "${caterer.name}"? This action cannot be undone.`)) {
            return;
        }

        try {
            const { error } = await supabase
                .from("income")
                .delete()
                .eq("caterer", caterer.name);

            if (error) throw error;

            toast.success(`Successfully purged records for ${caterer.name}`);
            fetchSummary();
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : String(error);
            toast.error("Error deleting caterer records: " + message);
        }
    };

    // Edit individual booking within caterer list
    const handleEditBookingClick = (booking: CatererBookingRecord) => {
        setEditingBooking(booking);
        setEditForm({
            date: booking.date,
            caterer: booking.caterer || "",
            palace: booking.palace || "",
            booking_amount: booking.booking_amount.toString(),
            amount_received: booking.amount_received.toString(),
            payment_status: booking.payment_status || "Pending"
        });
    };

    // Auto-calculate status when amount changes in edit form
    useEffect(() => {
        if (!editingBooking) return;
        const received = parseFloat(editForm.amount_received) || 0;
        const total = parseFloat(editForm.booking_amount) || 0;
        
        let newStatus = editForm.payment_status;
        if (total > 0) {
            if (received >= total) newStatus = "Done";
            else if (received > 0) newStatus = "Partial Payment";
            else newStatus = "Pending";
        }
        
        if (newStatus !== editForm.payment_status) {
            setEditForm(prev => ({ ...prev, payment_status: newStatus }));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editForm.amount_received, editForm.booking_amount, editingBooking]);

    // Save individual booking changes
    const handleSaveBookingEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingBooking) return;
        setIsSaving(true);

        try {
            const payload = {
                date: editForm.date,
                caterer: editForm.caterer,
                palace: editForm.palace,
                booking_amount: parseFloat(editForm.booking_amount) || 0,
                amount_received: parseFloat(editForm.amount_received) || 0,
                payment_status: editForm.payment_status
            };

            const { error } = await supabase
                .from("income")
                .update(payload)
                .eq("id", editingBooking.id);

            if (error) throw error;

            toast.success("Booking record updated successfully");
            setEditingBooking(null);
            
            // Reload list in modal and refresh parent stats
            if (selectedCaterer) {
                // If the caterer name was edited, we need to refresh based on the original or new name
                const targetCatererName = payload.caterer || selectedCaterer.name;
                await loadCatererBookings(targetCatererName);
                
                // If caterer name changed, update selected caterer modal name
                if (payload.caterer !== selectedCaterer.name) {
                    setSelectedCaterer(prev => prev ? { ...prev, name: payload.caterer } : null);
                }
            }
            fetchSummary();
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : String(error);
            toast.error("Error saving updates: " + message);
        } finally {
            setIsSaving(false);
        }
    };

    // Delete individual booking within caterer list
    const handleDeleteBooking = async (bookingId: string) => {
        if (!window.confirm("Are you sure you want to delete this booking entry? This action cannot be undone.")) {
            return;
        }

        try {
            const { error } = await supabase
                .from("income")
                .delete()
                .eq("id", bookingId);

            if (error) throw error;

            toast.success("Booking entry deleted successfully");
            if (selectedCaterer) {
                await loadCatererBookings(selectedCaterer.name);
            }
            fetchSummary();
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : String(error);
            toast.error("Error deleting entry: " + message);
        }
    };

    const totalPages = Math.ceil(data.length / pageSize) || 1;
    const paginatedData = data.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    // Pagination controls rendering
    const renderPaginationControls = (isHeader = false) => {
        const textClass = isHeader ? "text-white" : "text-on-surface-variant";
        const borderClass = isHeader ? "border-white/20 hover:bg-white/10" : "border-outline-variant/20 hover:bg-surface-container-high";
        const currentClass = isHeader ? "bg-white text-[#4d0505] shadow-sm" : "bg-primary text-on-primary shadow-sm";
        const inactiveBorderClass = isHeader ? "border-white/10 hover:bg-white/10" : "border-outline-variant/10 hover:bg-surface-container-high";

        return (
            <div className="flex items-center gap-1.5">
                <button
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    className={cn(
                        "p-1.5 rounded-lg border disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer",
                        borderClass
                    )}
                    title="Previous Page"
                >
                    <ChevronLeft className={cn("w-4 h-4", textClass)} />
                </button>
                <div className="flex items-center gap-1">
                    {Array.from({ length: totalPages }).map((_, idx) => {
                        const pageNum = idx + 1;
                        const isCurrent = pageNum === currentPage;
                        return (
                            <button
                                key={pageNum}
                                onClick={() => setCurrentPage(pageNum)}
                                className={cn(
                                    "w-8 h-8 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center border",
                                    isCurrent 
                                        ? currentClass
                                        : `${inactiveBorderClass} ${textClass}`
                                )}
                            >
                                {pageNum}
                            </button>
                        );
                    })}
                </div>
                <button
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    className={cn(
                        "p-1.5 rounded-lg border disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer",
                        borderClass
                    )}
                    title="Next Page"
                >
                    <ChevronRight className={cn("w-4 h-4", textClass)} />
                </button>
            </div>
        );
    };

    return (
        <div className="space-y-6 md:space-y-12 animate-in fade-in duration-700">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 md:gap-6 border-b border-outline-variant/10 pb-4 md:pb-8">
                <div className="max-w-2xl">
                    <h1 className="text-2xl md:text-5xl font-display font-bold text-primary leading-tight">
                        Caterers
                    </h1>
                    <p className="text-sm md:text-lg text-on-surface-variant font-medium mt-2 md:mt-3 max-w-lg leading-relaxed">
                        All active caterers and their performance history.
                    </p>
                </div>
                <div className="flex-shrink-0">
                    <DateFilter selectedRange={selectedRange} onChange={setSelectedRange} />
                </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid gap-4 md:gap-6 grid-cols-2 lg:grid-cols-5">
                {/* 1. Caterers Card */}
                <div className="surface-paper p-4 md:p-8 group hover:translate-y-[-2px] transition-all duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-2 bg-primary/10 rounded-lg text-primary">
                            <UtensilsCrossed className="w-5 h-5" />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/40">Caterers</span>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant">Total Caterers</p>
                    <p className="mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold text-primary">
                        {loading ? "..." : metrics.totalCaterers}
                    </p>
                </div>

                {/* 2. Bookings Card */}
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

                {/* 3. Total Payments Card */}
                <div className="surface-paper p-4 md:p-8 group hover:translate-y-[-2px] transition-all duration-300 border-b-4 border-primary">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-2 bg-primary/10 rounded-lg text-primary">
                            <IndianRupee className="w-5 h-5" />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/40">Payments</span>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant">Total Payments</p>
                    <p className="mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold text-primary">
                        {loading ? "..." : `₹${metrics.totalPayments.toLocaleString()}`}
                    </p>
                </div>

                {/* 4. Payments Received Card */}
                <div className="surface-paper p-4 md:p-8 group hover:translate-y-[-2px] transition-all duration-300 border-b-4 border-success/30">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-2 bg-success-container/30 rounded-lg text-success">
                            <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/40">Settled</span>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant">Payments Received</p>
                    <p className="mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold text-success">
                        {loading ? "..." : `₹${metrics.paymentsReceived.toLocaleString()}`}
                    </p>
                </div>

                {/* 5. Payments Pending Card */}
                <div className={cn(
                    "surface-paper p-4 md:p-8 group hover:translate-y-[-2px] transition-all duration-300 border-b-4 col-span-2 lg:col-span-1",
                    metrics.paymentsPending > 0 ? "border-error/20" : "border-success/20"
                )}>
                    <div className="flex items-center justify-between mb-4">
                        <div className={cn(
                            "p-2 rounded-lg",
                            metrics.paymentsPending > 0 ? "bg-error-container/30 text-error" : "bg-success-container/30 text-success"
                        )}>
                            <Clock className="w-5 h-5" />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/40">Balance</span>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant">Payments Pending</p>
                    <p className={cn(
                        "mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold",
                        metrics.paymentsPending > 0 ? "text-error" : "text-success"
                    )}>
                        {loading ? "..." : `₹${metrics.paymentsPending.toLocaleString()}`}
                    </p>
                </div>
            </div>

            {/* List Container */}
            <div className="grid gap-8">
                <div className="surface-paper overflow-hidden flex flex-col h-full lg:min-h-[calc(100vh-32rem)]">
                    {/* Top Control Panel */}
                    <div className="bg-[#4d0505] px-8 py-5 border-b border-outline-variant/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
                        <h2 className="text-sm font-display font-bold uppercase tracking-[0.2em] text-white flex items-center gap-2">
                            <UtensilsCrossed className="w-4 h-4 text-white/80" />
                            Caterer Records
                        </h2>
                        
                        {/* Page Size & Pagination Controls */}
                        <div className="flex items-center gap-6">
                            <div className="flex items-center gap-2.5">
                                <span className="text-xs font-bold text-white/70 uppercase tracking-wider">Show:</span>
                                <select
                                    value={pageSize}
                                    onChange={(e) => {
                                        setPageSize(Number(e.target.value));
                                        setCurrentPage(1);
                                    }}
                                    className="bg-white border border-outline-variant/30 rounded-lg px-2.5 py-1 text-xs font-bold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                                >
                                    <option value={20}>20 rows</option>
                                    <option value={30}>30 rows</option>
                                    <option value={50}>50 rows</option>
                                    <option value={100}>100 rows</option>
                                </select>
                            </div>
                            {!loading && data.length > 0 && renderPaginationControls(true)}
                        </div>
                    </div>

                    {/* Table Area */}
                    {loading ? (
                        <div className="p-12 text-center text-on-surface-variant/40 animate-pulse font-display italic flex-1 flex items-center justify-center">
                            Auditing merchant accounts...
                        </div>
                    ) : data.length === 0 ? (
                        <div className="p-12 text-center text-on-surface-variant/40 italic font-medium flex-1 flex items-center justify-center">
                            No recorded caterer activity found.
                        </div>
                    ) : (
                        <>
                            <div className="flex-1 overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead className="bg-surface-container-high/60 border-b border-outline-variant/10 sticky top-0 z-10 backdrop-blur-md">
                                        <tr>
                                            <th className="px-8 py-5 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-primary/70">Caterer</th>
                                            <th className="px-8 py-5 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-primary/70 text-center">Bookings</th>
                                            <th className="px-8 py-5 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-primary/70 text-right">Total Amount</th>
                                            <th className="px-8 py-5 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-primary/70 text-right">Amt. Received</th>
                                            <th className="px-8 py-5 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-primary/70 text-right">Amt. Pending</th>
                                            <th className="px-8 py-5 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-primary/70 text-center">Status</th>
                                            <th className="px-8 py-5 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-primary/70 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-outline-variant/5">
                                        {paginatedData.map((row, idx) => (
                                            <tr 
                                                key={idx} 
                                                className={cn(
                                                    "group hover:bg-surface-container-low/60 transition-all duration-300",
                                                    idx % 2 === 0 ? "bg-surface-container-lowest/30" : "bg-surface-container-low/10"
                                                )}
                                            >
                                                <td className="px-8 py-6 font-display font-bold text-primary text-sm group-hover:translate-x-1 transition-transform duration-300">
                                                    {row.name}
                                                </td>
                                                <td className="px-8 py-6 text-center font-medium text-on-surface-variant">
                                                    {row.totalBookings}
                                                </td>
                                                <td className="px-8 py-6 text-right text-sm font-bold text-primary font-display">
                                                    ₹{row.totalAmount.toLocaleString()}
                                                </td>
                                                <td className="px-8 py-6 text-right text-sm font-bold text-success font-display">
                                                    ₹{row.totalPaid.toLocaleString()}
                                                </td>
                                                <td className={cn(
                                                    "px-8 py-6 text-right text-sm font-bold font-display", 
                                                    row.totalPending > 0 ? "text-error/60" : "text-on-surface-variant/30"
                                                )}>
                                                    ₹{row.totalPending.toLocaleString()}
                                                </td>
                                                <td className="px-8 py-6 text-center">
                                                    <span
                                                        className={cn(
                                                            "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-[0.1em] border transition-all duration-300",
                                                            row.totalPending <= 0 
                                                                ? "bg-success-container/30 text-success border-success/10" 
                                                                : "bg-secondary-container/30 text-on-secondary-container border-secondary/10"
                                                        )}
                                                    >
                                                        {row.totalPending <= 0 ? "Done" : "Partial"}
                                                    </span>
                                                </td>
                                                <td className="px-8 py-6 text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button 
                                                            onClick={() => handleManageCaterer(row)}
                                                            className="p-2 text-on-surface-variant/30 hover:text-primary hover:bg-primary/5 active:scale-95 transition-all duration-300 rounded-lg cursor-pointer"
                                                            title="Manage Bookings"
                                                        >
                                                            <Edit2 className="w-4 h-4" />
                                                        </button>
                                                        <button 
                                                            onClick={() => handleDeleteCaterer(row)}
                                                            className="p-2 text-on-surface-variant/30 hover:text-error hover:bg-error-container/20 active:scale-95 transition-all duration-300 rounded-lg cursor-pointer"
                                                            title="Delete Caterer & All Bookings"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Bottom Control Panel */}
                            <div className="bg-primary/5 px-8 py-4 border-t border-outline-variant/10 flex items-center justify-between shrink-0">
                                <span className="text-xs font-bold text-on-surface-variant/60 uppercase tracking-wider">
                                    Showing {Math.min((currentPage - 1) * pageSize + 1, data.length)}-{Math.min(currentPage * pageSize, data.length)} of {data.length} Caterers
                                </span>
                                {renderPaginationControls()}
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Manage Bookings Modal */}
            {selectedCaterer && (
                <div className="fixed inset-0 z-40 flex items-center justify-center p-6 sm:p-12 overflow-y-auto custom-scrollbar">
                    <div className="fixed inset-0 bg-primary/10 backdrop-blur-md transition-opacity duration-500" onClick={() => setSelectedCaterer(null)} />
                    <div className="relative bg-surface-container-lowest border border-outline-variant/10 rounded-2xl shadow-[0_32px_64px_rgba(77,5,5,0.08)] w-full max-w-4xl overflow-hidden scale-in animate-in duration-300 slide-in-from-bottom-4">
                        {/* Header */}
                        <div className="flex items-center justify-between px-8 py-6 border-b border-outline-variant/5 bg-[#4d0505]">
                            <div>
                                <h3 className="text-xl font-display font-bold text-white flex items-center gap-3">
                                    <UtensilsCrossed className="w-5 h-5 text-white/40" />
                                    Bookings for {selectedCaterer.name}
                                </h3>
                                <p className="text-[11px] font-bold text-white/50 uppercase tracking-widest mt-1">Manage individual entries and payments</p>
                            </div>
                            <button 
                                onClick={() => setSelectedCaterer(null)}
                                className="p-2 text-white/60 hover:text-white hover:bg-white/10 transition-all duration-300 rounded-xl cursor-pointer"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="p-8 max-h-[60vh] overflow-y-auto custom-scrollbar">
                            {loadingBookings ? (
                                <div className="p-12 text-center text-on-surface-variant/40 animate-pulse font-display italic">
                                    Fetching caterer records...
                                </div>
                            ) : catererBookings.length === 0 ? (
                                <div className="p-12 text-center text-on-surface-variant/40 italic">
                                    No bookings found for this caterer.
                                </div>
                            ) : (
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-outline-variant/10 text-[10px] font-display font-bold uppercase tracking-[0.15em] text-primary/50 bg-primary/5">
                                            <th className="px-6 py-4">Date</th>
                                            <th className="px-6 py-4">Venue</th>
                                            <th className="px-6 py-4 text-right">Booking Amount</th>
                                            <th className="px-6 py-4 text-right">Amt. Received</th>
                                            <th className="px-6 py-4 text-right">Pending</th>
                                            <th className="px-6 py-4 text-center">Status</th>
                                            <th className="px-6 py-4 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-outline-variant/5 text-sm">
                                        {catererBookings.map((booking) => {
                                            const pending = booking.booking_amount - booking.amount_received;
                                            return (
                                                <tr key={booking.id} className="group hover:bg-surface-container-low transition-all duration-300">
                                                    <td className="px-6 py-4 font-medium text-on-surface-variant">
                                                        {format(new Date(booking.date), "dd MMM yyyy")}
                                                    </td>
                                                    <td className="px-6 py-4 font-bold text-primary">
                                                        {booking.palace || "-"}
                                                    </td>
                                                    <td className="px-6 py-4 text-right font-bold text-primary">
                                                        ₹{booking.booking_amount.toLocaleString()}
                                                    </td>
                                                    <td className="px-6 py-4 text-right font-bold text-success">
                                                        ₹{booking.amount_received.toLocaleString()}
                                                    </td>
                                                    <td className={cn("px-6 py-4 text-right font-bold", pending > 0 ? "text-error/60" : "text-on-surface-variant/30")}>
                                                        {pending > 0 ? `₹${pending.toLocaleString()}` : "Settled"}
                                                    </td>
                                                    <td className="px-6 py-4 text-center">
                                                        <span
                                                            className={cn(
                                                                "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[9px] font-bold uppercase tracking-wider border",
                                                                booking.payment_status === "Done" && "bg-success-container/20 text-success border-success/5",
                                                                booking.payment_status === "Partial Payment" && "bg-secondary-container/20 text-on-secondary-container border-secondary/5",
                                                                booking.payment_status === "Pending" && "bg-error-container/10 text-error/60 border-error/5"
                                                            )}
                                                        >
                                                            {booking.payment_status}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 text-right">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            <button 
                                                                onClick={() => handleEditBookingClick(booking)}
                                                                className="p-1.5 text-on-surface-variant/30 hover:text-primary hover:bg-primary/5 rounded-md cursor-pointer transition-all"
                                                                title="Edit Booking"
                                                            >
                                                                <Edit2 className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button 
                                                                onClick={() => handleDeleteBooking(booking.id)}
                                                                className="p-1.5 text-on-surface-variant/30 hover:text-error hover:bg-error-container/10 rounded-md cursor-pointer transition-all"
                                                                title="Delete Booking"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Nested Edit Booking Modal */}
            {editingBooking && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-6 sm:p-12 overflow-y-auto custom-scrollbar">
                    <div className="fixed inset-0 bg-primary/20 backdrop-blur-md transition-opacity duration-500" onClick={() => setEditingBooking(null)} />
                    <div className="relative bg-surface-container-lowest border border-outline-variant/10 rounded-2xl shadow-[0_32px_64px_rgba(77,5,5,0.12)] w-full max-w-2xl overflow-hidden scale-in animate-in duration-300 slide-in-from-bottom-4">
                        <div className="flex items-center justify-between px-8 py-6 border-b border-outline-variant/5 bg-[#4d0505]">
                            <div>
                                <h3 className="text-xl font-display font-bold text-white flex items-center gap-3">
                                    <Receipt className="w-5 h-5 text-white/40" />
                                    Edit Booking Entry
                                </h3>
                                <p className="text-[11px] font-bold text-white/50 uppercase tracking-widest mt-1">Amend booking and payment details</p>
                            </div>
                            <button 
                                onClick={() => setEditingBooking(null)}
                                className="p-2 text-white/60 hover:text-white hover:bg-white/10 transition-all duration-300 rounded-xl cursor-pointer"
                            >
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        <form onSubmit={handleSaveBookingEdit} className="p-8 space-y-8">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-bold text-on-surface-variant/60 uppercase tracking-[0.1em] mb-1.5 px-0.5">Function Date</label>
                                    <input
                                        type="date"
                                        required
                                        value={editForm.date}
                                        onChange={(e) => setEditForm({...editForm, date: e.target.value})}
                                        className="w-full bg-surface-container-low border border-outline-variant/10 rounded-lg px-4 py-2 text-on-surface font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-300"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-on-surface-variant/60 uppercase tracking-[0.1em] mb-1.5 px-0.5">Caterer Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={editForm.caterer}
                                        onChange={(e) => setEditForm({...editForm, caterer: e.target.value})}
                                        className="w-full bg-surface-container-low border border-outline-variant/10 rounded-lg px-4 py-2 text-on-surface font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-300"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-on-surface-variant/60 uppercase tracking-[0.1em] mb-1.5 px-0.5">Palace / City</label>
                                    <input
                                        type="text"
                                        required
                                        value={editForm.palace}
                                        onChange={(e) => setEditForm({...editForm, palace: e.target.value})}
                                        className="w-full bg-surface-container-low border border-outline-variant/10 rounded-lg px-4 py-2 text-on-surface font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-300"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-on-surface-variant/60 uppercase tracking-[0.1em] mb-1.5 px-0.5">Booking Amount (₹)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        required
                                        value={editForm.booking_amount}
                                        onChange={(e) => setEditForm({...editForm, booking_amount: e.target.value})}
                                        className="w-full bg-surface-container-low border border-outline-variant/10 rounded-lg px-4 py-2 text-on-surface font-bold text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-300"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-on-surface-variant/60 uppercase tracking-[0.1em] mb-1.5 px-0.5">Amount Received (₹)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        required
                                        value={editForm.amount_received}
                                        onChange={(e) => setEditForm({...editForm, amount_received: e.target.value})}
                                        className="w-full bg-surface-container-low border border-outline-variant/10 rounded-lg px-4 py-2 text-on-surface font-bold text-success focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-300"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-bold text-on-surface-variant/60 uppercase tracking-[0.1em] mb-1.5 px-0.5">Payment Status</label>
                                    <select
                                        value={editForm.payment_status}
                                        onChange={(e) => setEditForm({...editForm, payment_status: e.target.value})}
                                        className={cn(
                                            "w-full bg-surface-container-low border border-outline-variant/10 rounded-lg px-4 py-2 text-on-surface font-bold text-center focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-300",
                                            editForm.payment_status === "Done" ? "bg-success-container/20 text-success" : 
                                            editForm.payment_status === "Partial Payment" ? "bg-secondary-container/20 text-on-secondary-container" : "bg-surface-container-high"
                                        )}
                                    >
                                        <option value="Done">DONE</option>
                                        <option value="Partial Payment">PARTIAL</option>
                                        <option value="Pending">PENDING</option>
                                    </select>
                                </div>
                            </div>
                            <div className="pt-6 flex justify-end gap-4 border-t border-outline-variant/10 mt-4">
                                <button
                                    type="button"
                                    onClick={() => setEditingBooking(null)}
                                    className="px-6 py-2.5 text-sm font-bold uppercase tracking-widest text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
                                >
                                    Dismiss
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="btn-primary min-w-[180px] shadow-lg shadow-primary/20 cursor-pointer"
                                >
                                    {isSaving ? "Saving..." : "Update Entry"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Aesthetic Footer Note */}
            <div className="pt-8 text-center">
                <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-on-surface-variant/20 italic">
                    The Digital Curator &bull; Operational Integrity
                </p>
            </div>
        </div>
    );
}
