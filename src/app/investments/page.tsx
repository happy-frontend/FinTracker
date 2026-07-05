"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { InvestmentForm } from "@/components/ui/investment-form";
import { InvestmentList } from "@/components/ui/investment-list";
import { DateFilter, DateRange } from "@/components/ui/date-filter";
import { toast } from "sonner";
import { ShieldCheck, Plus, X, ChevronDown, IndianRupee, Users, TrendingUp } from "lucide-react";
import { parseISO } from "date-fns";
import { BarChart, Bar, XAxis, YAxis, Cell, Tooltip, ResponsiveContainer } from "recharts";

type Partner = {
    id: string;
    name: string;
};

type Investment = {
    id: string;
    date: string;
    partner_id: string;
    amount: number;
    notes: string;
    partner_name?: string;
};

export default function InvestmentsPage() {
    const [refreshList, setRefreshList] = useState(0);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editId, setEditId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    // Filter and Sort states
    const [selectedPartner, setSelectedPartner] = useState<string>("all");
    const [sortBy, setSortBy] = useState<string>("date_desc");
    const [selectedRange, setSelectedRange] = useState<DateRange>({
        label: "All Time",
        startDate: null,
        endDate: null
    });

    const [partners, setPartners] = useState<Partner[]>([]);
    const [rawInvestments, setRawInvestments] = useState<Investment[]>([]);

    // Fetch partners and investments
    useEffect(() => {
        async function loadData() {
            setLoading(true);

            // Fetch partners and investments
            const { data: pData } = await supabase.from("partners").select("id, name");
            const { data: iData } = await supabase.from("investments").select("*").order("date", { ascending: false });

            if (pData) {
                setPartners(pData);
            }

            if (iData) {
                const partnerMap = new Map<string, string>();
                if (pData) {
                    pData.forEach(p => partnerMap.set(p.id, p.name));
                }

                const enriched: Investment[] = iData.map(inv => ({
                    ...inv,
                    partner_name: partnerMap.get(inv.partner_id) || "Unknown Partner"
                }));

                setRawInvestments(enriched);
            }
            setLoading(false);
        }
        loadData();
    }, [refreshList]);

    const handleInvestmentAdded = () => {
        setIsModalOpen(false);
        setRefreshList((prev) => prev + 1);
        toast.success(editId ? "Investment record successfully updated" : "Asset allocation systematically logged");
    };

    if (loading && rawInvestments.length === 0) {
        return (
            <div className="space-y-12 animate-in fade-in duration-700">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-outline-variant/10 pb-8 animate-pulse">
                    <div className="space-y-3">
                        <div className="h-10 w-48 bg-slate-200 rounded-lg"></div>
                        <div className="h-4 w-64 bg-slate-200 rounded-lg"></div>
                    </div>
                    <div className="h-12 w-32 bg-slate-200 rounded-lg"></div>
                </div>
                <div className="p-12 text-center text-on-surface-variant/40 animate-pulse font-display italic">
                    Auditing investment ledger...
                </div>
            </div>
        );
    }

    // Apply filtering in memory
    const filtered = rawInvestments.filter(item => {
        if (selectedPartner !== "all" && item.partner_id !== selectedPartner) {
            return false;
        }

        if (selectedRange.startDate && selectedRange.endDate) {
            const parsedDate = parseISO(item.date);
            if (parsedDate < selectedRange.startDate || parsedDate > selectedRange.endDate) {
                return false;
            }
        }

        return true;
    });

    // Apply sorting in memory
    const sorted = [...filtered].sort((a, b) => {
        if (sortBy === "date_desc") {
            return new Date(b.date).getTime() - new Date(a.date).getTime();
        } else if (sortBy === "date_asc") {
            return new Date(a.date).getTime() - new Date(b.date).getTime();
        } else if (sortBy === "amount_desc") {
            return b.amount - a.amount;
        } else if (sortBy === "amount_asc") {
            return a.amount - b.amount;
        }
        return 0;
    });

    // Calculations
    const totalCapital = sorted.reduce((sum, item) => sum + Number(item.amount), 0);
    
    // Format active partners text dynamically
    const uniquePartnerNames = Array.from(new Set(filtered.map(item => item.partner_name || "")));
    const hasShared = uniquePartnerNames.some(name => name.toLowerCase().includes("shared"));
    
    let activePartnersCountText = "0";
    let activePartnersSuffixText = "Partners";
    if (hasShared) {
        const nonSharedCount = uniquePartnerNames.filter(name => !name.toLowerCase().includes("shared")).length;
        activePartnersCountText = nonSharedCount.toString();
        activePartnersSuffixText = "+ Shared Capital";
    } else {
        activePartnersCountText = uniquePartnerNames.length.toString();
        activePartnersSuffixText = uniquePartnerNames.length === 1 ? "Partner" : "Partners";
    }

    // Group sums by partner name
    const partnerSums: { [key: string]: number } = {};
    filtered.forEach(item => {
        const pName = item.partner_name || "Unknown Partner";
        partnerSums[pName] = (partnerSums[pName] || 0) + Number(item.amount);
    });

    const topContributorEntry = Object.entries(partnerSums).sort((a, b) => b[1] - a[1])[0];
    const topContributorName = topContributorEntry ? `${topContributorEntry[0]} (₹${topContributorEntry[1].toLocaleString(undefined, { maximumFractionDigits: 0 })})` : "None";

    const barChartData = Object.entries(partnerSums).map(([name, value]) => ({
        name,
        value
    })).sort((a, b) => b.value - a.value);

    return (
        <div className="space-y-12 animate-in fade-in duration-700">
            {/* Header Section */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-outline-variant/10 pb-8">
                <div className="max-w-2xl">
                    <h1 className="text-4xl md:text-5xl font-display font-bold text-primary leading-tight">
                        Investments
                    </h1>
                    <p className="text-lg text-on-surface-variant font-medium mt-3 max-w-lg leading-relaxed">
                        Record capital added by each partner.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-4 shrink-0">
                    <DateFilter selectedRange={selectedRange} onChange={setSelectedRange} />
                    <button
                        onClick={() => {
                            setEditId(null);
                            setIsModalOpen(true);
                        }}
                        className="flex-shrink-0 flex items-center gap-2 px-5 py-3 rounded-xl bg-[#4d0505] text-white font-semibold shadow-md shadow-[#4d0505]/10 hover:opacity-95 transition-all duration-300 transform active:scale-95 cursor-pointer text-sm"
                    >
                        <Plus className="w-4 h-4" />
                        Record Investment
                    </button>
                </div>
            </div>

            {/* Summary Cards & Bar Chart Split Grid */}
            <div className="grid gap-8 lg:grid-cols-5">
                {/* Left Side: Summary Cards Grid (3/5 columns) */}
                <div className="lg:col-span-3 grid gap-6 sm:grid-cols-3">
                    {/* Card 1: Total Capital */}
                    <div className="surface-paper p-6 bg-emerald-500/[0.08] border border-emerald-500/20 rounded-2xl flex flex-col justify-between h-36 hover:translate-y-[-2px] transition-all duration-300">
                        <div className="flex items-center justify-between">
                            <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-600">
                                <IndianRupee className="w-5 h-5" />
                            </div>
                            <span className="text-[9px] font-bold uppercase tracking-widest text-emerald-800/60">Ledger</span>
                        </div>
                        <div>
                            <p className="text-xs font-semibold text-emerald-800/80">Total Capital</p>
                            <p className="mt-1 text-2xl font-display font-bold text-black leading-tight">
                                ₹{totalCapital.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                            </p>
                        </div>
                    </div>

                    {/* Card 2: Active Partners */}
                    <div className="surface-paper p-6 bg-blue-500/[0.08] border border-blue-500/20 rounded-2xl flex flex-col justify-between h-36 hover:translate-y-[-2px] transition-all duration-300">
                        <div className="flex items-center justify-between">
                            <div className="p-2 bg-blue-500/10 rounded-lg text-blue-600">
                                <Users className="w-5 h-5" />
                            </div>
                            <span className="text-[9px] font-bold uppercase tracking-widest text-blue-800/60">Equity</span>
                        </div>
                        <div>
                            <p className="text-xs font-semibold text-blue-800/80">Active Partners</p>
                            <p className="mt-1 text-2xl font-display font-bold text-black leading-tight flex items-baseline gap-1.5">
                                <span>{activePartnersCountText}</span>
                                <span className="text-xs font-sans font-semibold text-blue-800/60 tracking-normal">
                                    {activePartnersSuffixText}
                                </span>
                            </p>
                        </div>
                    </div>

                    {/* Card 3: Top Contributor */}
                    <div className="surface-paper p-6 bg-[#4d0505]/[0.08] border border-[#4d0505]/20 rounded-2xl flex flex-col justify-between h-36 hover:translate-y-[-2px] transition-all duration-300">
                        <div className="flex items-center justify-between">
                            <div className="p-2 bg-[#4d0505]/10 rounded-lg text-[#4d0505]">
                                <TrendingUp className="w-5 h-5" />
                            </div>
                            <span className="text-[9px] font-bold uppercase tracking-widest text-[#4d0505]/60">Split</span>
                        </div>
                        <div>
                            <p className="text-xs font-semibold text-[#4d0505]/80">Top Contributor</p>
                            <p className="mt-1 text-[17px] font-display font-bold text-black leading-tight truncate" title={topContributorName}>
                                {topContributorName}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Right Side: Horizontal Bar Chart (2/5 columns) */}
                <div className="lg:col-span-2 surface-paper p-6 flex flex-col justify-between h-36">
                    <div className="flex items-center justify-between mb-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Contribution Share</h3>
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Visual</span>
                    </div>
                    <div className="flex-1 w-full min-h-0 relative">
                        {barChartData.length === 0 ? (
                            <div className="flex items-center justify-center h-full text-xs italic text-slate-400">
                                No partner data available
                            </div>
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    data={barChartData}
                                    layout="vertical"
                                    margin={{ top: 0, right: 10, left: 10, bottom: 0 }}
                                >
                                    <XAxis type="number" hide />
                                    <YAxis 
                                        dataKey="name" 
                                        type="category" 
                                        axisLine={false} 
                                        tickLine={false} 
                                        width={90}
                                        tick={{ fill: "#334155", fontSize: 10, fontWeight: 700 }}
                                    />
                                    <Tooltip 
                                        formatter={(value) => `₹${Number(value).toLocaleString()}`}
                                        contentStyle={{
                                            backgroundColor: '#ffffff',
                                            border: '1px solid #bfc9c440',
                                            borderRadius: '8px',
                                            fontSize: '10px',
                                            fontWeight: 'bold'
                                        }}
                                    />
                                    <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={12}>
                                        {barChartData.map((entry, index) => {
                                            let fill = "#4c616c"; // default slate
                                            if (entry.name.toLowerCase().includes("happy")) fill = "#4d0505";
                                            if (entry.name.toLowerCase().includes("lakhbir")) fill = "#3b82f6";
                                            return <Cell key={`cell-${index}`} fill={fill} />;
                                        })}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </div>
            </div>

            {/* List Table Container */}
            <div className="grid gap-8">
                <div className="surface-paper overflow-hidden flex flex-col h-full lg:min-h-[calc(100vh-24rem)]">
                    {/* Card Header with Filters & Sort dropdowns */}
                    <div className="bg-[#4d0505] px-8 py-4 border-b border-outline-variant/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
                        <h2 className="text-sm font-display font-bold uppercase tracking-[0.2em] text-white flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-white/80" />
                            Investment Ledger
                        </h2>
                        <div className="flex flex-wrap items-center gap-3">
                            {/* Partner Filter */}
                            <div className="relative flex items-center">
                                <select
                                    value={selectedPartner}
                                    onChange={(e) => setSelectedPartner(e.target.value)}
                                    className="text-xs bg-white border border-outline-variant/30 rounded-lg pl-3.5 pr-8 py-2 text-on-surface font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer appearance-none min-w-[130px] shadow-sm hover:border-outline-variant transition-all duration-300"
                                >
                                    <option value="all">All Partners</option>
                                    {partners.map(p => (
                                        <option key={p.id} value={p.id}>{p.name}</option>
                                    ))}
                                </select>
                                <ChevronDown className="w-3.5 h-3.5 text-on-surface-variant/40 absolute right-2.5 pointer-events-none" />
                            </div>

                            {/* Sort Selector */}
                            <div className="relative flex items-center">
                                <select
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value)}
                                    className="text-xs bg-white border border-outline-variant/30 rounded-lg pl-3.5 pr-8 py-2 text-on-surface font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer appearance-none min-w-[150px] shadow-sm hover:border-outline-variant transition-all duration-300"
                                >
                                    <option value="date_desc">Date: Newest First</option>
                                    <option value="date_asc">Date: Oldest First</option>
                                    <option value="amount_desc">Amount: Highest First</option>
                                    <option value="amount_asc">Amount: Lowest First</option>
                                </select>
                                <ChevronDown className="w-3.5 h-3.5 text-on-surface-variant/40 absolute right-2.5 pointer-events-none" />
                            </div>
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto custom-scrollbar p-0">
                        <InvestmentList 
                            investments={sorted}
                            onEdit={(id) => {
                                setEditId(id);
                                setIsModalOpen(true);
                            }}
                            onDeleteSuccess={() => setRefreshList(prev => prev + 1)}
                        />
                    </div>
                </div>
            </div>

            {/* Modal Dialog */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl overflow-hidden border border-outline-variant/10 animate-in zoom-in-95 duration-200">
                        {/* Modal Header */}
                        <div className="bg-[#4d0505]/5 px-6 py-4 border-b border-outline-variant/10 flex items-center justify-between">
                            <h2 className="text-base font-display font-bold uppercase tracking-wider text-black flex items-center gap-2">
                                <ShieldCheck className="w-5 h-5 text-[#4d0505]" />
                                {editId ? "Edit Investment" : "Add Investment"}
                            </h2>
                            <button
                                onClick={() => setIsModalOpen(false)}
                                className="p-1 text-slate-400 hover:text-black hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        {/* Modal Body */}
                        <div className="p-6">
                            <InvestmentForm editId={editId} onSuccess={handleInvestmentAdded} />
                        </div>
                    </div>
                </div>
            )}

            {/* Aesthetic Footer Note */}
            <div className="pt-8 text-center">
                <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-on-surface-variant/20 italic">
                    Capital Distribution Ledger &bull; Financial Integrity
                </p>
            </div>
        </div>
    );
}
