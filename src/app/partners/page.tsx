"use client";

import { useState, useEffect } from "react";
import { RegisterPartnerForm } from "@/components/ui/register-partner-form";
import { PartnerList } from "@/components/ui/partner-list";
import { supabase } from "@/lib/supabase";
import { UserPlus, ClipboardList, Plus, X, PieChart as LucidePieChart, TrendingUp, CreditCard, IndianRupee, Percent, Coins } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { toast } from "sonner";
import { DateFilter, DateRange } from "@/components/ui/date-filter";
import { format } from "date-fns";

const PARTNER_COLORS = ["#4d0505", "#3b82f6", "#4c616c", "#10b981", "#f59e0b"];

export default function PartnersPage() {
    const [refreshList, setRefreshList] = useState(0);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [chartData, setChartData] = useState<{ name: string; value: number }[]>([]);
    const [loadingChart, setLoadingChart] = useState(true);
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const [summaryMetrics, setSummaryMetrics] = useState({
        totalIncome: 0,
        totalExpenses: 0,
        netProfit: 0,
        roi: 0
    });

    const [selectedRange, setSelectedRange] = useState<DateRange>({
        label: "All Time",
        startDate: null,
        endDate: null
    });
    const [viewMode, setViewMode] = useState<"summary" | "monthly">("summary");
    const [summaryShareData, setSummaryShareData] = useState<{
        partnerName: string;
        percentage: number;
        incomeShare: number;
        profitShare: number;
        reinvested: number;
        netPayout: number;
    }[]>([]);
    const [monthlyShareData, setMonthlyShareData] = useState<{
        monthKey: string;
        displayMonth: string;
        income: number;
        expenses: number;
        profit: number;
        reinvested: number;
        realProfit: number;
        shares: {
            partnerName: string;
            percentage: number;
            incomeShare: number;
            profitShare: number;
            reinvested: number;
            netPayout: number;
        }[];
    }[]>([]);

    const handlePartnerAdded = () => {
        setIsModalOpen(false);
        setRefreshList((prev) => prev + 1);
        toast.success("Business partner successfully registered");
    };

    // Load investment shares and summary metrics
    useEffect(() => {
        async function loadData() {
            setLoadingChart(true);
            const { data: rawPData } = await supabase.from("partners").select("id, name, profit_share_percentage");
            const pData = rawPData ? rawPData.filter(p => p.name.toLowerCase() !== "shared capital") : null;
            
            let investmentQuery = supabase.from("investments").select("partner_id, amount, date");
            let incomeQuery = supabase.from("income").select("booking_amount, date");
            let expenseQuery = supabase.from("expenses").select("labour_cost, transport_cost, date");

            if (selectedRange.startDate && selectedRange.endDate) {
                const startStr = format(selectedRange.startDate, "yyyy-MM-dd");
                const endStr = format(selectedRange.endDate, "yyyy-MM-dd");
                investmentQuery = investmentQuery.gte("date", startStr).lte("date", endStr);
                incomeQuery = incomeQuery.gte("date", startStr).lte("date", endStr);
                expenseQuery = expenseQuery.gte("date", startStr).lte("date", endStr);
            }

            const { data: iData } = await investmentQuery;
            const { data: incomeData } = await incomeQuery;
            const { data: expenseData } = await expenseQuery;

            if (pData && iData) {
                const summaries = pData.map(p => {
                    const partnerInvestments = iData.filter(i => i.partner_id === p.id);
                    const total = partnerInvestments.reduce((sum, inv) => sum + Number(inv.amount), 0);
                    return {
                        name: p.name,
                        value: total
                    };
                });

                // Filter out zero value slices
                const activeContributions = summaries.filter(s => s.value > 0);
                setChartData(activeContributions);
            }

            // Aggregate summary metrics
            let totalInc = 0;
            if (incomeData) {
                totalInc = incomeData.reduce((sum, item) => sum + Number(item.booking_amount || 0), 0);
            }

            let totalExp = 0;
            if (expenseData) {
                totalExp = expenseData.reduce((sum, item) => sum + (Number(item.labour_cost || 0) + Number(item.transport_cost || 0)), 0);
            }

            let totalInv = 0;
            if (iData) {
                totalInv = iData.reduce((sum, item) => sum + Number(item.amount || 0), 0);
            }

            const netProf = totalInc - totalExp;
            const roiVal = totalInv > 0 ? (netProf / totalInv) * 100 : 0;

            setSummaryMetrics({
                totalIncome: totalInc,
                totalExpenses: totalExp,
                netProfit: netProf,
                roi: roiVal
            });

            // Locate Shared Capital reinvestments
            const sharedCapitalPartner = rawPData ? rawPData.find(p => p.name.toLowerCase() === "shared capital") : null;
            const sharedCapitalId = sharedCapitalPartner?.id;
            const sharedCapitalInvestments = iData && sharedCapitalId ? iData.filter(i => i.partner_id === sharedCapitalId) : [];
            const totalReinvested = sharedCapitalInvestments.reduce((sum, inv) => sum + Number(inv.amount || 0), 0);

            // Calculate share summaries
            if (pData) {
                const summaries = pData.map(p => {
                    const pct = Number(p.profit_share_percentage) || 0;
                    const pIncShare = totalInc * (pct / 100);
                    const pProfShare = netProf * (pct / 100);
                    const pReinvested = totalReinvested * (pct / 100);
                    const pNetPayout = pProfShare - pReinvested;
                    return {
                        partnerName: p.name,
                        percentage: pct,
                        incomeShare: pIncShare,
                        profitShare: pProfShare,
                        reinvested: pReinvested,
                        netPayout: pNetPayout
                    };
                });
                setSummaryShareData(summaries);

                // Group income and expenses by month
                const monthlyDataMap = new Map<string, { income: number; expenses: number }>();

                if (incomeData) {
                    incomeData.forEach(item => {
                        if (!item.date) return;
                        const [year, month] = item.date.split("-");
                        if (!year || !month) return;
                        const monthKey = `${year}-${month}`;
                        
                        if (!monthlyDataMap.has(monthKey)) {
                            monthlyDataMap.set(monthKey, { income: 0, expenses: 0 });
                        }
                        monthlyDataMap.get(monthKey)!.income += Number(item.booking_amount || 0);
                    });
                }

                if (expenseData) {
                    expenseData.forEach(item => {
                        if (!item.date) return;
                        const [year, month] = item.date.split("-");
                        if (!year || !month) return;
                        const monthKey = `${year}-${month}`;
                        
                        if (!monthlyDataMap.has(monthKey)) {
                            monthlyDataMap.set(monthKey, { income: 0, expenses: 0 });
                        }
                        monthlyDataMap.get(monthKey)!.expenses += (Number(item.labour_cost || 0) + Number(item.transport_cost || 0));
                    });
                }

                const sortedKeys = Array.from(monthlyDataMap.keys()).sort().reverse();
                const monthlyShares = sortedKeys.map(key => {
                    const [yearStr, monthStr] = key.split("-");
                    const dateForFormat = new Date(Number(yearStr), Number(monthStr) - 1, 1);
                    const displayMonth = format(dateForFormat, "MMMM yyyy");
                    const mInfo = monthlyDataMap.get(key)!;
                    const mProfit = mInfo.income - mInfo.expenses;
                    
                    // Reinvested for this month (spent from Shared Capital)
                    const mSharedInvestments = sharedCapitalInvestments.filter(i => {
                        if (!i.date) return false;
                        const [y, m] = i.date.split("-");
                        return `${y}-${m}` === key;
                    });
                    const mReinvestedVal = mSharedInvestments.reduce((sum, inv) => sum + Number(inv.amount || 0), 0);
                    const mRealProf = mProfit - mReinvestedVal;
                    
                    const shares = pData.map(p => {
                        const pct = Number(p.profit_share_percentage) || 0;
                        const pIncShare = mInfo.income * (pct / 100);
                        const pProfShare = mProfit * (pct / 100);
                        const pReinvested = mReinvestedVal * (pct / 100);
                        const pNetPayout = pProfShare - pReinvested;
                        return {
                            partnerName: p.name,
                            percentage: pct,
                            incomeShare: pIncShare,
                            profitShare: pProfShare,
                            reinvested: pReinvested,
                            netPayout: pNetPayout
                        };
                    });
                    
                    return {
                        monthKey: key,
                        displayMonth,
                        income: mInfo.income,
                        expenses: mInfo.expenses,
                        profit: mProfit,
                        reinvested: mReinvestedVal,
                        realProfit: mRealProf,
                        shares
                    };
                });
                setMonthlyShareData(monthlyShares);
            }

            setLoadingChart(false);
        }
        loadData();
    }, [refreshList, selectedRange]);

    return (
        <div className="space-y-6 md:space-y-12 animate-in fade-in duration-700">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6 border-b border-outline-variant/10 pb-4 md:pb-8">
                <div className="max-w-2xl">
                    <h1 className="text-2xl md:text-5xl font-display font-bold text-primary leading-tight">
                        Partners
                    </h1>
                    <p className="text-sm md:text-lg text-on-surface-variant font-medium mt-2 md:mt-3 max-w-lg leading-relaxed">
                        Manage business partners and their capital share.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                    <DateFilter selectedRange={selectedRange} onChange={setSelectedRange} />
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="flex-shrink-0 flex items-center gap-2 px-5 py-3 rounded-xl bg-[#4d0505] text-white font-semibold shadow-md shadow-[#4d0505]/10 hover:opacity-95 transition-all duration-300 transform active:scale-95 cursor-pointer text-sm"
                    >
                        <Plus className="w-4 h-4" />
                        Add Partner
                    </button>
                </div>
            </div>

            {/* Summary Overview Grid */}
            <div className="grid gap-4 md:gap-6 grid-cols-2 lg:grid-cols-4">
                {/* Card 1: Total Income */}
                <div className="surface-paper p-4 md:p-6 bg-emerald-500/[0.08] border border-emerald-500/20 rounded-2xl flex flex-col justify-between min-h-[120px] hover:translate-y-[-2px] transition-all duration-300">
                    <div className="flex items-center justify-between mb-2">
                        <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-600">
                            <TrendingUp className="w-5 h-5" />
                        </div>
                        <span className="text-[9px] font-bold uppercase tracking-widest text-emerald-800/60">Business Income</span>
                    </div>
                    <div>
                        <p className="text-xs font-semibold text-emerald-800/80">Total Income</p>
                        <p className="mt-1 text-lg sm:text-2xl font-display font-bold text-black leading-tight">
                            ₹{summaryMetrics.totalIncome.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </p>
                    </div>
                </div>

                {/* Card 2: Total Expenses */}
                <div className="surface-paper p-4 md:p-6 bg-red-500/[0.08] border border-red-500/20 rounded-2xl flex flex-col justify-between min-h-[120px] hover:translate-y-[-2px] transition-all duration-300">
                    <div className="flex items-center justify-between mb-2">
                        <div className="p-2 bg-red-500/10 rounded-lg text-red-600">
                            <CreditCard className="w-5 h-5" />
                        </div>
                        <span className="text-[9px] font-bold uppercase tracking-widest text-red-800/60">Outflow</span>
                    </div>
                    <div>
                        <p className="text-xs font-semibold text-red-800/80">Total Expenses</p>
                        <p className="mt-1 text-lg sm:text-2xl font-display font-bold text-black leading-tight">
                            ₹{summaryMetrics.totalExpenses.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </p>
                    </div>
                </div>

                {/* Card 3: Net Profit / Loss */}
                <div className="surface-paper p-4 md:p-6 bg-[#4d0505]/[0.08] border border-[#4d0505]/20 rounded-2xl flex flex-col justify-between min-h-[120px] hover:translate-y-[-2px] transition-all duration-300">
                    <div className="flex items-center justify-between mb-2">
                        <div className="p-2 bg-[#4d0505]/10 rounded-lg text-[#4d0505]">
                            <IndianRupee className="w-5 h-5" />
                        </div>
                        <span className="text-[9px] font-bold uppercase tracking-widest text-[#4d0505]/60">Net Earnings</span>
                    </div>
                    <div>
                        <p className="text-xs font-semibold text-[#4d0505]/80">Net Profit / Loss</p>
                        <p className="mt-1 text-lg sm:text-2xl font-display font-bold text-black leading-tight">
                            ₹{summaryMetrics.netProfit.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </p>
                    </div>
                </div>

                {/* Card 4: ROI */}
                <div className="surface-paper p-4 md:p-6 bg-blue-500/[0.08] border border-blue-500/20 rounded-2xl flex flex-col justify-between min-h-[120px] hover:translate-y-[-2px] transition-all duration-300">
                    <div className="flex items-center justify-between mb-2">
                        <div className="p-2 bg-blue-500/10 rounded-lg text-blue-600">
                            <Percent className="w-5 h-5" />
                        </div>
                        <span className="text-[9px] font-bold uppercase tracking-widest text-blue-800/60">Yield</span>
                    </div>
                    <div>
                        <p className="text-xs font-semibold text-blue-800/80">ROI (Capital Yield)</p>
                        <p className="mt-1 text-lg sm:text-2xl font-display font-bold text-black leading-tight">
                            {summaryMetrics.roi.toFixed(1)}%
                        </p>
                    </div>
                </div>
            </div>

            <div className="grid gap-8 lg:grid-cols-5 items-stretch">
                {/* Left Side: Overview Section (3/5 columns) */}
                <div className="lg:col-span-3 surface-paper overflow-hidden flex flex-col h-full">
                    <div className="bg-[#4d0505] px-8 py-4 border-b border-outline-variant/10 flex items-center justify-between shrink-0">
                        <h2 className="text-sm font-display font-bold uppercase tracking-[0.2em] text-white flex items-center gap-2">
                            <ClipboardList className="w-4 h-4 text-white/80" />
                            Partner Summary
                        </h2>
                    </div>
                    <div className="flex-1 overflow-y-auto custom-scrollbar p-0">
                        <PartnerList refreshTrigger={refreshList} />
                    </div>
                </div>

                {/* Right Side: Donut Visualization Section (2/5 columns) */}
                <div className="lg:col-span-2 surface-paper overflow-hidden flex flex-col h-full">
                    <div className="bg-[#4d0505] px-8 py-4 border-b border-outline-variant/10 flex items-center justify-between shrink-0">
                        <h2 className="text-sm font-display font-bold uppercase tracking-[0.2em] text-white flex items-center gap-2">
                            <LucidePieChart className="w-4 h-4 text-white/80" />
                            Contribution Share
                        </h2>
                    </div>
                    <div className="flex-1 p-8 flex flex-col justify-between">
                        <p className="text-xs text-on-surface-variant font-medium mb-6">
                            Visual split of total capital contribution registered per stakeholder.
                        </p>
                    
                    {loadingChart ? (
                        <div className="flex-1 flex items-center justify-center text-on-surface-variant/40 animate-pulse font-display italic">
                            Loading visualization...
                        </div>
                    ) : chartData.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center text-on-surface-variant/40 italic py-12">
                            No investment records registered.
                        </div>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center">
                            <div className="h-[230px] w-full relative flex items-center justify-center">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={chartData}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={60}
                                            outerRadius={85}
                                            paddingAngle={4}
                                            dataKey="value"
                                            nameKey="name"
                                            onMouseEnter={(_, index) => setActiveIndex(index)}
                                            onMouseLeave={() => setActiveIndex(null)}
                                        >
                                            {chartData.map((entry, index) => (
                                                <Cell 
                                                    key={`cell-${index}`} 
                                                    fill={PARTNER_COLORS[index % PARTNER_COLORS.length]} 
                                                    style={{ outline: "none", cursor: "pointer" }}
                                                />
                                            ))}
                                        </Pie>
                                    </PieChart>
                                </ResponsiveContainer>
                                {/* Inner Center Label */}
                                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none transition-all duration-300">
                                    <span className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
                                        {activeIndex !== null ? chartData[activeIndex].name : "Total Capital"}
                                    </span>
                                    <span className="text-base font-display font-bold text-black mt-0.5">
                                        ₹{(activeIndex !== null ? chartData[activeIndex].value : chartData.reduce((sum, d) => sum + d.value, 0)).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                                    </span>
                                </div>
                            </div>
                            
                            {/* Legends List */}
                            <div className="w-full mt-4 space-y-2 bg-[#faf8f5] p-4 rounded-xl border border-[#e9e4db]">
                                {chartData.map((entry, index) => {
                                    const total = chartData.reduce((sum, d) => sum + d.value, 0);
                                    const share = total > 0 ? (entry.value / total) * 100 : 0;
                                    return (
                                        <div key={index} className="flex items-center justify-between text-xs font-medium">
                                            <div className="flex items-center gap-2">
                                                <div 
                                                    className="w-2.5 h-2.5 rounded-full"
                                                    style={{ backgroundColor: PARTNER_COLORS[index % PARTNER_COLORS.length] }}
                                                />
                                                <span className="text-[#5c544d] font-semibold">{entry.name}</span>
                                            </div>
                                            <div className="text-right font-display font-bold text-black">
                                                <span>₹{entry.value.toLocaleString()} </span>
                                                <span className="text-slate-400 text-[10px] font-semibold">({share.toFixed(1)}%)</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                    </div>
                </div>
            </div>

            {/* Partner Income & Profit Share Section */}
            <div className="surface-paper overflow-hidden flex flex-col">
                <div className="bg-[#4d0505] px-8 py-5 border-b border-outline-variant/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
                    <div className="flex items-center gap-2 text-white">
                        <Coins className="w-4 h-4 text-white/80" />
                        <h2 className="text-sm font-display font-bold uppercase tracking-[0.2em] text-white">
                            Partner Income & Profit Share
                        </h2>
                    </div>
                    
                    {/* Header Toggle Switch */}
                    <div className="flex bg-white/10 p-1 rounded-lg border border-white/20 text-xs font-semibold text-white">
                        <button 
                            onClick={() => setViewMode("summary")}
                            className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${viewMode === "summary" ? "bg-white text-black shadow-sm" : "hover:bg-white/5 text-white/80 hover:text-white"}`}
                        >
                            Overall Summary
                        </button>
                        <button 
                            onClick={() => setViewMode("monthly")}
                            className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${viewMode === "monthly" ? "bg-white text-black shadow-sm" : "hover:bg-white/5 text-white/80 hover:text-white"}`}
                        >
                            Monthly Breakdown
                        </button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    {viewMode === "summary" ? (
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-[#faf8f5] border-b border-outline-variant/10">
                                <tr>
                                    <th className="px-8 py-4 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b]">Partner</th>
                                    <th className="px-8 py-4 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b] text-center">% Share</th>
                                    <th className="px-8 py-4 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b] text-right">Income Share</th>
                                    <th className="px-8 py-4 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b] text-right">Profit Share</th>
                                    <th className="px-8 py-4 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b] text-right">Reinvested</th>
                                    <th className="px-8 py-4 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b] text-right">Net Payout</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-outline-variant/5 text-sm bg-white">
                                {summaryShareData.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-8 py-12 text-center text-on-surface-variant/40 italic">
                                            No records available for the selected period.
                                        </td>
                                    </tr>
                                ) : (
                                    <>
                                        {summaryShareData.map((row, idx) => (
                                            <tr key={idx} className="hover:bg-[#faf8f5]/50 transition-colors">
                                                <td className="px-8 py-5 font-display font-bold text-black">{row.partnerName}</td>
                                                <td className="px-8 py-5 text-center font-semibold text-[#5c544d]">{row.percentage}%</td>
                                                <td className="px-8 py-5 text-right font-display font-bold text-black">
                                                    ₹{row.incomeShare.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </td>
                                                <td className={`px-8 py-5 text-right font-display font-bold ${row.profitShare >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                                                    ₹{row.profitShare.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </td>
                                                <td className="px-8 py-5 text-right font-display font-bold text-slate-500">
                                                    ₹{row.reinvested.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </td>
                                                <td className={`px-8 py-5 text-right font-display font-bold ${row.netPayout >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                                                    ₹{row.netPayout.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </td>
                                            </tr>
                                        ))}
                                        {/* Total Summary Row */}
                                        {(() => {
                                            const totalReinvestedSum = summaryShareData.reduce((sum, s) => sum + s.reinvested, 0);
                                            const totalNetPayoutSum = summaryShareData.reduce((sum, s) => sum + s.netPayout, 0);
                                            return (
                                                <tr className="bg-[#faf8f5] font-bold border-t border-outline-variant/10">
                                                    <td className="px-8 py-5 font-display font-bold text-black">Total</td>
                                                    <td className="px-8 py-5 text-center text-black">100%</td>
                                                    <td className="px-8 py-5 text-right font-display font-bold text-black">
                                                        ₹{summaryMetrics.totalIncome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td className={`px-8 py-5 text-right font-display font-bold ${summaryMetrics.netProfit >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                                                        ₹{summaryMetrics.netProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="px-8 py-5 text-right font-display font-bold text-slate-500">
                                                        ₹{totalReinvestedSum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td className={`px-8 py-5 text-right font-display font-bold ${totalNetPayoutSum >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                                                        ₹{totalNetPayoutSum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                </tr>
                                            );
                                        })()}
                                    </>
                                )}
                            </tbody>
                        </table>
                    ) : (
                        <div className="divide-y divide-outline-variant/10 bg-white">
                            {monthlyShareData.length === 0 ? (
                                <div className="px-8 py-12 text-center text-on-surface-variant/40 italic text-sm">
                                    No monthly records available for the selected period.
                                </div>
                            ) : (
                                monthlyShareData.map((mGroup, gIdx) => {
                                    return (
                                        <div key={gIdx} className="flex flex-col">
                                            {/* Month Header Banner */}
                                            <div className="bg-[#faf8f5] px-8 py-3 flex items-center justify-between border-y border-outline-variant/5">
                                                <span className="font-display font-bold text-black text-xs uppercase tracking-wider">
                                                    {mGroup.displayMonth}
                                                </span>
                                                <div className="flex flex-wrap gap-x-6 gap-y-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                                    <span>Income: <strong className="text-slate-900 font-display font-bold">₹{mGroup.income.toLocaleString(undefined, { maximumFractionDigits: 0 })}</strong></span>
                                                    <span>Expenses: <strong className="text-red-600 font-display font-bold">₹{mGroup.expenses.toLocaleString(undefined, { maximumFractionDigits: 0 })}</strong></span>
                                                    <span>Reinvested: <strong className="text-slate-500 font-display font-bold">₹{mGroup.reinvested.toLocaleString(undefined, { maximumFractionDigits: 0 })}</strong></span>
                                                    <span>Real Profit: <strong className={`font-display font-bold ${mGroup.realProfit >= 0 ? "text-emerald-600" : "text-red-600"}`}>₹{mGroup.realProfit.toLocaleString(undefined, { maximumFractionDigits: 0 })}</strong></span>
                                                </div>
                                            </div>
                                            
                                            {/* Sub Table for that Month */}
                                            <table className="w-full text-left">
                                                <thead className="bg-white border-b border-outline-variant/5">
                                                    <tr>
                                                        <th className="px-8 py-3 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b] w-1/6">Partner</th>
                                                        <th className="px-8 py-3 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b] text-center w-1/6">% Share</th>
                                                        <th className="px-8 py-3 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b] text-right w-1/6">Income Share</th>
                                                        <th className="px-8 py-3 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b] text-right w-1/6">Profit Share</th>
                                                        <th className="px-8 py-3 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b] text-right w-1/6">Reinvested</th>
                                                        <th className="px-8 py-3 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b] text-right w-1/6">Net Payout</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-outline-variant/5 bg-white text-sm">
                                                    {mGroup.shares.map((row, rIdx) => (
                                                        <tr key={rIdx} className="hover:bg-[#faf8f5]/30 transition-colors">
                                                            <td className="px-8 py-4 font-display font-semibold text-black">{row.partnerName}</td>
                                                            <td className="px-8 py-4 text-center text-[#5c544d]">{row.percentage}%</td>
                                                            <td className="px-8 py-4 text-right font-display font-medium text-black">
                                                                ₹{row.incomeShare.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                            </td>
                                                            <td className={`px-8 py-4 text-right font-display font-bold ${row.profitShare >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                                                                ₹{row.profitShare.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                            </td>
                                                            <td className="px-8 py-4 text-right font-display font-medium text-slate-500">
                                                                ₹{row.reinvested.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                            </td>
                                                            <td className={`px-8 py-4 text-right font-display font-bold ${row.netPayout >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                                                                ₹{row.netPayout.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Modal Dialog */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl overflow-hidden border border-outline-variant/10 animate-in zoom-in-95 duration-200">
                        {/* Modal Header */}
                        <div className="bg-[#4d0505]/5 px-6 py-4 border-b border-outline-variant/10 flex items-center justify-between">
                            <h2 className="text-base font-display font-bold uppercase tracking-wider text-black flex items-center gap-2">
                                <UserPlus className="w-5 h-5 text-[#4d0505]" />
                                Add Stakeholder Partner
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
                            <RegisterPartnerForm onSuccess={handlePartnerAdded} />
                        </div>
                    </div>
                </div>
            )}

            {/* Aesthetic Footer Note */}
            <div className="pt-8 text-center text-on-surface-variant/20 italic">
                <p className="text-[11px] font-bold uppercase tracking-[0.4em]">
                    Institutional Partnership Management
                </p>
            </div>
        </div>
    );
}
