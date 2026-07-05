"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { DateFilter, DateRange } from "@/components/ui/date-filter";
import { AnalyticsChart } from "@/components/ui/analytics-chart";
import { CatererSummary } from "@/components/ui/caterer-summary";
import { format } from "date-fns";
import { TrendingUp, CreditCard, PieChart as LucidePieChart, Clock, CheckCircle2, AlertCircle, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";

import Link from "next/link";

const PARTNER_COLORS = ["#4d0505", "#3b82f6", "#4c616c", "#10b981", "#f59e0b"];

const RADIAN = Math.PI / 180;
const renderCustomizedLabel = ({
    cx,
    cy,
    midAngle,
    innerRadius,
    outerRadius,
    percent,
    name
}: any) => {
    const radius = Number(innerRadius || 0) + (Number(outerRadius || 0) - Number(innerRadius || 0)) * 0.55;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    if (percent < 0.05) return null;

    const displayName = name && name.length > 8 ? `${name.substring(0, 7)}.` : name;

    return (
        <text
            x={x}
            y={y}
            fill="#ffffff"
            textAnchor="middle"
            dominantBaseline="central"
            className="text-[9px] font-sans font-bold"
        >
            <tspan x={x} dy="-5">{displayName}</tspan>
            <tspan x={x} dy="11">{`${(percent * 100).toFixed(0)}%`}</tspan>
        </text>
    );
};

export default function DashboardPage() {
    const [metrics, setMetrics] = useState({
        totalRevenue: 0,
        totalExpenses: 0,
        netProfit: 0,
        pendingReceivables: 0,
    });
    const [loading, setLoading] = useState(true);
    const [selectedRange, setSelectedRange] = useState<DateRange>({
        label: "All Time",
        startDate: null,
        endDate: null
    });
    const [activeTab, setActiveTab] = useState<"bookings" | "expenses">("bookings");
    const [recentBookings, setRecentBookings] = useState<any[]>([]);
    const [recentExpenses, setRecentExpenses] = useState<any[]>([]);
    const [insights, setInsights] = useState({
        topVenue: "No Venue",
        profitMargin: 0,
        logisticsShare: 0,
        uncollectedTotal: 0
    });
    const [expenseAllocation, setExpenseAllocation] = useState<{ name: string; value: number }[]>([]);
    const [expenseActiveIndex, setExpenseActiveIndex] = useState<number | null>(null);
    const [partnerContributions, setPartnerContributions] = useState<{
        id: string;
        name: string;
        total: number;
        share: number;
    }[]>([]);
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 768);
        checkMobile();
        window.addEventListener("resize", checkMobile);
        return () => window.removeEventListener("resize", checkMobile);
    }, []);

    useEffect(() => {
        async function fetchDashboardData() {
            setLoading(true);

            // Fetch Income
            let incomeQuery = supabase.from("income").select("booking_amount, amount_received, date, palace");
            if (selectedRange.startDate && selectedRange.endDate) {
                incomeQuery = incomeQuery.gte("date", format(selectedRange.startDate, "yyyy-MM-dd")).lte("date", format(selectedRange.endDate, "yyyy-MM-dd"));
            }

            const { data: incomeData } = await incomeQuery;
            let revenue = 0;
            let pending = 0;

            const venueRevenues: { [key: string]: number } = {};
            if (incomeData) {
                incomeData.forEach(inc => {
                    revenue += Number(inc.booking_amount);
                    pending += (Number(inc.booking_amount) - Number(inc.amount_received));
                    
                    const palaceName = inc.palace || "Unknown Palace";
                    venueRevenues[palaceName] = (venueRevenues[palaceName] || 0) + Number(inc.booking_amount);
                });
            }

            const topVenue = Object.entries(venueRevenues)
                .sort((a, b) => b[1] - a[1])[0]?.[0] || "No Venue";

            // Fetch Expenses
            let expenseQuery = supabase.from("expenses").select("labour_cost, transport_cost, date");
            if (selectedRange.startDate && selectedRange.endDate) {
                expenseQuery = expenseQuery.gte("date", format(selectedRange.startDate, "yyyy-MM-dd")).lte("date", format(selectedRange.endDate, "yyyy-MM-dd"));
            }

            const { data: expenseData } = await expenseQuery;
            let expenses = 0;
            let labourSum = 0;
            let transportSum = 0;

            if (expenseData) {
                expenseData.forEach((exp: { labour_cost: number | null; transport_cost: number | null }) => {
                    const l = Number(exp.labour_cost) || 0;
                    const t = Number(exp.transport_cost) || 0;
                    labourSum += l;
                    transportSum += t;
                    expenses += l + t;
                });
            }

            const profit = revenue - expenses;
            const profitMargin = revenue > 0 ? (profit / revenue) * 100 : 0;
            const logisticsShare = expenses > 0 ? (transportSum / expenses) * 100 : 0;

            setMetrics({
                totalRevenue: revenue,
                totalExpenses: expenses,
                netProfit: profit,
                pendingReceivables: pending,
            });

            setInsights({
                topVenue,
                profitMargin,
                logisticsShare,
                uncollectedTotal: pending
            });

            setExpenseAllocation([
                { name: "Labour Costs", value: labourSum },
                { name: "Transport Charges", value: transportSum }
            ]);

            // Fetch top 5 recent bookings (income)
            let recentBookingsQuery = supabase
                .from("income")
                .select("*")
                .order("date", { ascending: false })
                .limit(5);
            if (selectedRange.startDate && selectedRange.endDate) {
                recentBookingsQuery = recentBookingsQuery.gte("date", format(selectedRange.startDate, "yyyy-MM-dd")).lte("date", format(selectedRange.endDate, "yyyy-MM-dd"));
            }
            const { data: bookingsData } = await recentBookingsQuery;
            setRecentBookings(bookingsData || []);

            // Fetch top 5 recent expenses
            let recentExpensesQuery = supabase
                .from("expenses")
                .select("*")
                .order("date", { ascending: false })
                .limit(5);
            if (selectedRange.startDate && selectedRange.endDate) {
                recentExpensesQuery = recentExpensesQuery.gte("date", format(selectedRange.startDate, "yyyy-MM-dd")).lte("date", format(selectedRange.endDate, "yyyy-MM-dd"));
            }
            const { data: expensesData } = await recentExpensesQuery;
            setRecentExpenses(expensesData || []);

            // Fetch partner data
            const { data: pData } = await supabase.from("partners").select("*");
            const { data: iData } = await supabase.from("investments").select("*");

            if (pData && iData) {
                // Exclude Shared Capital from partner contributions summary
                const filteredPartners = pData.filter(p => p.name !== "Shared Capital");

                const summaries = filteredPartners.map(p => {
                    const partnerInvestments = iData.filter(i => i.partner_id === p.id);
                    const total = partnerInvestments.reduce((sum, inv) => sum + Number(inv.amount), 0);
                    return {
                        id: p.id,
                        name: p.name,
                        total_investment: total,
                        profit_share_percentage: Number(p.profit_share_percentage) || 0
                    };
                });

                const totalBusinessInvestment = summaries.reduce((sum, p) => sum + p.total_investment, 0);

                const formattedContributions = summaries.map(p => ({
                    id: p.id,
                    name: p.name,
                    total: p.total_investment,
                    share: totalBusinessInvestment > 0 ? (p.total_investment / totalBusinessInvestment) * 100 : 0
                }));

                formattedContributions.sort((a, b) => b.total - a.total);
                setPartnerContributions(formattedContributions);
            }

            setLoading(false);
        }

        fetchDashboardData();
    }, [selectedRange]);

    return (
        <div className="space-y-6 md:space-y-12">
            {/* Header Section: Intentional Asymmetry */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 md:gap-6 border-b border-outline-variant/10 pb-4 md:pb-8">
                <div className="max-w-2xl">
                    <h1 className="text-2xl md:text-5xl font-display font-bold text-black leading-tight">
                        Dashboard Overview
                    </h1>
                    <p className="text-sm md:text-lg text-on-surface-variant font-medium mt-2 md:mt-3 max-w-lg leading-relaxed">
                        Your business at a glance — income, expenses, and profit.
                    </p>
                </div>
                <div className="flex-shrink-0">
                    <DateFilter selectedRange={selectedRange} onChange={setSelectedRange} />
                </div>
            </div>

            {/* Metrics Grid: Tonal Layering */}
            <div className="grid gap-4 md:gap-6 grid-cols-2 lg:grid-cols-4">
                {/* Revenue Card */}
                <div className="bg-emerald-500/[0.08] border border-emerald-500/20 rounded-xl p-4 md:p-8 group hover:translate-y-[-2px] hover:shadow-[0_24px_48px_0_rgba(16,185,129,0.06)] transition-all duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-700">
                            <TrendingUp className="w-5 h-5" />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-700/60">Revenue</span>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant/80">Total Income</p>
                    <p className="mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold text-black">
                        {loading ? "..." : `₹${metrics.totalRevenue.toLocaleString()}`}
                    </p>
                </div>

                {/* Expenses Card */}
                <div className="bg-[#4c616c]/[0.08] border border-[#4c616c]/20 rounded-xl p-4 md:p-8 group hover:translate-y-[-2px] hover:shadow-[0_24px_48px_0_rgba(76,97,108,0.06)] transition-all duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-2 bg-[#4c616c]/10 rounded-lg text-[#4c616c]">
                            <CreditCard className="w-5 h-5" />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#4c616c]/60">Outflow</span>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant/80">Total Expenses</p>
                    <p className="mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold text-black">
                        {loading ? "..." : `₹${metrics.totalExpenses.toLocaleString()}`}
                    </p>
                </div>

                {/* Net Profit Card */}
                <div className="bg-[#4d0505]/[0.08] border border-[#4d0505]/20 rounded-xl p-4 md:p-8 group hover:translate-y-[-2px] hover:shadow-[0_24px_48px_0_rgba(77,5,5,0.06)] transition-all duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-2 bg-[#4d0505]/10 rounded-lg text-[#4d0505]">
                            <LucidePieChart className="w-5 h-5" />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#4d0505]/60">Earnings</span>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant/80">Net Profit</p>
                    <p className="mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold text-black">
                        {loading ? "..." : `₹${metrics.netProfit.toLocaleString()}`}
                    </p>
                </div>

                {/* Pending Payments Card */}
                <div className="bg-[#ba1a1a]/[0.08] border border-[#ba1a1a]/20 rounded-xl p-4 md:p-8 group hover:translate-y-[-2px] hover:shadow-[0_24px_48px_0_rgba(186,26,26,0.06)] transition-all duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <div className="p-2 bg-[#ba1a1a]/10 rounded-lg text-[#ba1a1a]">
                            <Clock className="w-5 h-5" />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#ba1a1a]/60">Alerts</span>
                    </div>
                    <p className="text-xs md:text-sm font-medium text-on-surface-variant/80">Pending Payments</p>
                    <p className="mt-2 text-lg sm:text-2xl md:text-3xl font-display font-bold text-black">
                        {loading ? "..." : `₹${metrics.pendingReceivables.toLocaleString()}`}
                    </p>
                </div>
            </div>

            {/* Charts & Analytics Section: Reconfigured Layout */}
            <div className="space-y-6 md:space-y-8">
                {/* Full Width Timeline Chart */}
                <div className="surface-paper px-2 py-4 md:p-8 overflow-hidden">
                    <div className="flex items-center justify-between mb-6 md:mb-8">
                        <h2 className="text-xl md:text-2xl font-display font-bold text-black">Income vs Expenses</h2>
                        <div className="h-0.5 flex-1 mx-8 bg-outline-variant/10"></div>
                    </div>
                    <div className="h-[400px]">
                        <AnalyticsChart dateRange={selectedRange} />
                    </div>
                </div>

                {/* Caterer Activity (col-span-2) and Operational Insights (col-span-1) */}
                <div className="grid gap-8 lg:grid-cols-3">
                    <div className="lg:col-span-2 surface-paper p-4 md:p-8 flex flex-col justify-between overflow-hidden">
                        <div>
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-xl md:text-2xl font-display font-bold text-black">Top Caterers</h2>
                                <Link href="/caterers" className="text-xs font-bold uppercase tracking-wider text-[#4d0505] hover:text-[#690b0b] hover:underline transition-all flex items-center gap-1.5 cursor-pointer">
                                    View Caterer Details &rarr;
                                </Link>
                            </div>
                            <div className="bg-surface-container-low/50 p-4 md:p-6 rounded-xl overflow-hidden w-full">
                                <h3 className="text-xs font-bold uppercase tracking-widest text-on-surface-variant/50 mb-4">Top Caterer Distribution</h3>
                                <CatererSummary dateRange={selectedRange} limit={8} />
                            </div>
                        </div>
                    </div>

                    <div className="surface-paper p-8 flex flex-col justify-between">
                        <div>
                            <h2 className="text-2xl font-display font-bold text-black mb-2">Operational Insights</h2>
                            <p className="text-[11px] font-bold uppercase tracking-widest text-on-surface-variant/40 mb-6">Key Performance Indicators</p>
                            
                            <div className="space-y-5">
                                {/* Profit Margin */}
                                <div className="flex items-start gap-3 p-3 bg-surface-container-low/40 rounded-xl border border-outline-variant/5">
                                    <div className="p-2 bg-primary/10 rounded-lg text-[#4d0505] mt-0.5 animate-pulse">
                                        <TrendingUp className="w-4 h-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant/40">Net Profit Margin</p>
                                        <p className="text-lg font-display font-bold text-black mt-0.5">
                                            {insights.profitMargin.toFixed(1)}%
                                        </p>
                                        <p className="text-[10px] text-on-surface-variant/60 mt-0.5">Profit retained per rupee of booking revenue.</p>
                                    </div>
                                </div>

                                {/* Top Venue */}
                                <div className="flex items-start gap-3 p-3 bg-surface-container-low/40 rounded-xl border border-outline-variant/5">
                                    <div className="p-2 bg-primary/10 rounded-lg text-[#4d0505] mt-0.5">
                                        <MapPin className="w-4 h-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant/40">Top Venue by Revenue</p>
                                        <p className="text-base font-display font-bold text-black truncate mt-0.5" title={insights.topVenue}>
                                            {insights.topVenue}
                                        </p>
                                        <p className="text-[10px] text-on-surface-variant/60 mt-0.5">Highest grossing event hall in the active period.</p>
                                    </div>
                                </div>

                                {/* Uncollected Balances */}
                                <div className="flex items-start gap-3 p-3 bg-surface-container-low/40 rounded-xl border border-outline-variant/5">
                                    <div className={cn("p-2 rounded-lg mt-0.5", insights.uncollectedTotal > 0 ? "bg-error-container/30 text-error" : "bg-success-container/30 text-success")}>
                                        <AlertCircle className="w-4 h-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant/40">Uncollected Balances</p>
                                        <p className="text-lg font-display font-bold text-black mt-0.5">
                                            ₹{insights.uncollectedTotal.toLocaleString()}
                                        </p>
                                        <p className="text-[10px] text-on-surface-variant/60 mt-0.5">Remaining outstanding collections due from caterers.</p>
                                    </div>
                                </div>

                                {/* Logistics Share */}
                                <div className="flex items-start gap-3 p-3 bg-surface-container-low/40 rounded-xl border border-outline-variant/5">
                                    <div className="p-2 bg-primary/10 rounded-lg text-[#4d0505] mt-0.5">
                                        <CreditCard className="w-4 h-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant/40">Logistics Expense Share</p>
                                        <p className="text-lg font-display font-bold text-black mt-0.5">
                                            {insights.logisticsShare.toFixed(1)}%
                                        </p>
                                        <p className="text-[10px] text-on-surface-variant/60 mt-0.5">Transport cost contribution to total operations outflow.</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Recent Ledgers & Venue Popularity */}
            <div className="grid gap-8 lg:grid-cols-3">
                {/* Left Column: Recent Activity Tab Switcher (Visible on lg and above) */}
                <div className="hidden lg:flex lg:col-span-2 surface-paper p-8 flex-col min-h-[500px] overflow-hidden w-full">
                    <div className="flex flex-row items-center border-b border-outline-variant/10 pb-4 mb-6 gap-6">
                        <button
                            onClick={() => setActiveTab("bookings")}
                            className={cn(
                                "text-lg font-display font-bold pb-2 relative transition-all duration-300 cursor-pointer",
                                activeTab === "bookings"
                                    ? "text-black border-b-2 border-[#4d0505]"
                                    : "text-on-surface-variant/40 hover:text-[#4d0505]/70"
                            )}
                        >
                            Recent Bookings
                        </button>
                        <button
                            onClick={() => setActiveTab("expenses")}
                            className={cn(
                                "text-lg font-display font-bold pb-2 relative transition-all duration-300 cursor-pointer",
                                activeTab === "expenses"
                                    ? "text-black border-b-2 border-[#4d0505]"
                                    : "text-on-surface-variant/40 hover:text-[#4d0505]/70"
                            )}
                        >
                            Recent Expenses
                        </button>
                        <div className="ml-auto">
                            <Link
                                href={activeTab === "bookings" ? "/income" : "/expenses"}
                                className="text-xs font-bold uppercase tracking-wider text-[#4d0505] hover:text-[#690b0b] hover:underline transition-all"
                            >
                                View All &rarr;
                            </Link>
                        </div>
                    </div>

                    <div className="flex-1 overflow-x-auto custom-scrollbar pb-2">
                        {activeTab === "bookings" ? (
                            recentBookings.length === 0 ? (
                                <div className="p-12 text-center text-on-surface-variant/40 italic font-medium">
                                    No recent bookings found.
                                </div>
                            ) : (
                                <table className="w-full text-left border-collapse min-w-[600px] md:min-w-0">
                                    <thead>
                                        <tr className="border-b border-outline-variant/10">
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40">Date</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40">Caterer & Venue</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-right">Booking Amount</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-right">Received</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-right">Balance</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-outline-variant/5">
                                        {recentBookings.map((inc) => {
                                            const pending = inc.booking_amount - inc.amount_received;
                                            return (
                                                <tr key={inc.id} className="group hover:bg-surface-container-low/40 transition-all duration-300">
                                                    <td className="px-6 py-4 whitespace-nowrap text-xs font-medium text-on-surface-variant">
                                                        {format(new Date(inc.date), "dd MMM yyyy")}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex flex-col">
                                                            <span className="text-xs font-display font-bold text-on-surface">
                                                                {inc.caterer || "Unnamed Caterer"}
                                                            </span>
                                                            <span className="text-[9px] uppercase font-bold tracking-widest text-on-surface-variant/40 mt-0.5 flex items-center gap-1">
                                                                <div className="w-0.5 h-0.5 rounded-full bg-[#4d0505]/20"></div>
                                                                {inc.palace || "Unknown Palace"}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 text-right text-xs font-bold text-black font-display">
                                                        ₹{inc.booking_amount.toLocaleString()}
                                                    </td>
                                                    <td className="px-6 py-4 text-right text-xs font-bold text-success font-display">
                                                        ₹{inc.amount_received.toLocaleString()}
                                                    </td>
                                                    <td className={cn("px-6 py-4 text-right text-xs font-bold font-display", pending > 0 ? "text-error/60" : "text-on-surface-variant/30")}>
                                                        {pending > 0 ? `₹${pending.toLocaleString()}` : "Settled"}
                                                    </td>
                                                    <td className="px-6 py-4 text-center">
                                                        <span
                                                            className={cn(
                                                                "inline-flex items-center gap-1 px-2 py-1 rounded-md text-[8px] font-bold uppercase tracking-[0.1em] border transition-all duration-300",
                                                                inc.payment_status === "Done" && "bg-success-container/30 text-success border-success/10",
                                                                inc.payment_status === "Partial Payment" && "bg-secondary-container/30 text-on-secondary-container border-secondary/10",
                                                                inc.payment_status === "Pending" && "bg-error-container/20 text-error/70 border-error/10"
                                                            )}
                                                        >
                                                            {inc.payment_status === "Done" ? <CheckCircle2 className="w-2.5 h-2.5" /> : 
                                                             inc.payment_status === "Partial Payment" ? <Clock className="w-2.5 h-2.5" /> : <AlertCircle className="w-2.5 h-2.5" />}
                                                             {inc.payment_status}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )
                        ) : (
                            recentExpenses.length === 0 ? (
                                <div className="p-12 text-center text-on-surface-variant/40 italic font-medium">
                                    No recent expenses found.
                                </div>
                            ) : (
                                <table className="w-full text-left border-collapse min-w-[600px] md:min-w-0">
                                    <thead>
                                        <tr className="border-b border-outline-variant/10">
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40">Date</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40">Caterer & Venue</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-right">Labour</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-right">Transport</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-right">Total Expenses</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40">Notes</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-outline-variant/5">
                                        {recentExpenses.map((exp) => {
                                            const total = (exp.labour_cost || 0) + (exp.transport_cost || 0);
                                            return (
                                                <tr key={exp.id} className="group hover:bg-surface-container-low/40 transition-all duration-300">
                                                    <td className="px-6 py-4 whitespace-nowrap text-xs font-medium text-on-surface-variant">
                                                        {format(new Date(exp.date), "dd MMM yyyy")}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex flex-col">
                                                            <span className="text-xs font-display font-bold text-on-surface">
                                                                {exp.caterer || "Unnamed Caterer"}
                                                            </span>
                                                            <span className="text-[9px] uppercase font-bold tracking-widest text-on-surface-variant/40 mt-0.5 flex items-center gap-1">
                                                                <div className="w-0.5 h-0.5 rounded-full bg-[#4d0505]/20"></div>
                                                                {exp.palace || "Unknown Palace"}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 text-right text-xs font-bold text-on-surface-variant/70 font-display">
                                                        {exp.labour_cost > 0 ? `₹${exp.labour_cost.toLocaleString()}` : "-"}
                                                    </td>
                                                    <td className="px-6 py-4 text-right text-xs font-bold text-on-surface-variant/70 font-display">
                                                        {exp.transport_cost > 0 ? `₹${exp.transport_cost.toLocaleString()}` : "-"}
                                                    </td>
                                                    <td className="px-6 py-4 text-right text-xs font-bold text-black font-display">
                                                        ₹{total.toLocaleString()}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className="text-[10px] font-medium text-on-surface-variant/40 max-w-[150px] truncate block italic" title={exp.description || ""}>
                                                            {exp.description || "No notes"}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )
                        )}
                    </div>
                </div>

                {/* Mobile View: Stacked Blocks (Visible below lg breakpoint) */}
                <div className="lg:hidden col-span-1 flex flex-col gap-6 w-full overflow-hidden min-w-0">
                    {/* Block 1: Recent Bookings */}
                    <div className="surface-paper p-4 flex flex-col min-h-[300px] overflow-hidden w-full">
                        <div className="flex flex-row items-center justify-between border-b border-outline-variant/10 pb-4 mb-4">
                            <h2 className="text-xl font-display font-bold text-black">Recent Bookings</h2>
                            <Link
                                href="/income"
                                className="text-xs font-bold uppercase tracking-wider text-[#4d0505] hover:text-[#690b0b] hover:underline transition-all cursor-pointer"
                            >
                                View All &rarr;
                            </Link>
                        </div>
                        <div className="flex-1 overflow-x-auto custom-scrollbar pb-2">
                            {recentBookings.length === 0 ? (
                                <div className="p-12 text-center text-on-surface-variant/40 italic font-medium">
                                    No recent bookings found.
                                </div>
                            ) : (
                                <table className="w-full text-left border-collapse min-w-[600px]">
                                    <thead>
                                        <tr className="border-b border-outline-variant/10">
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40">Date</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40">Caterer & Venue</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-right">Booking Amount</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-right">Received</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-right">Balance</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-outline-variant/5">
                                        {recentBookings.map((inc) => {
                                            const pending = inc.booking_amount - inc.amount_received;
                                            return (
                                                <tr key={inc.id} className="group hover:bg-surface-container-low/40 transition-all duration-300">
                                                    <td className="px-6 py-4 whitespace-nowrap text-xs font-medium text-on-surface-variant">
                                                        {format(new Date(inc.date), "dd MMM yyyy")}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex flex-col">
                                                            <span className="text-xs font-display font-bold text-on-surface">
                                                                {inc.caterer || "Unnamed Caterer"}
                                                            </span>
                                                            <span className="text-[9px] uppercase font-bold tracking-widest text-on-surface-variant/40 mt-0.5 flex items-center gap-1">
                                                                <div className="w-0.5 h-0.5 rounded-full bg-[#4d0505]/20"></div>
                                                                {inc.palace || "Unknown Palace"}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 text-right text-xs font-bold text-black font-display">
                                                        ₹{inc.booking_amount.toLocaleString()}
                                                    </td>
                                                    <td className="px-6 py-4 text-right text-xs font-bold text-success font-display">
                                                        ₹{inc.amount_received.toLocaleString()}
                                                    </td>
                                                    <td className={cn("px-6 py-4 text-right text-xs font-bold font-display", pending > 0 ? "text-error/60" : "text-on-surface-variant/30")}>
                                                        {pending > 0 ? `₹${pending.toLocaleString()}` : "Settled"}
                                                    </td>
                                                    <td className="px-6 py-4 text-center">
                                                        <span
                                                            className={cn(
                                                                "inline-flex items-center gap-1 px-2 py-1 rounded-md text-[8px] font-bold uppercase tracking-[0.1em] border transition-all duration-300",
                                                                inc.payment_status === "Done" && "bg-success-container/30 text-success border-success/10",
                                                                inc.payment_status === "Partial Payment" && "bg-secondary-container/30 text-on-secondary-container border-secondary/10",
                                                                inc.payment_status === "Pending" && "bg-error-container/20 text-error/70 border-error/10"
                                                            )}
                                                        >
                                                            {inc.payment_status === "Done" ? <CheckCircle2 className="w-2.5 h-2.5" /> : 
                                                             inc.payment_status === "Partial Payment" ? <Clock className="w-2.5 h-2.5" /> : <AlertCircle className="w-2.5 h-2.5" />}
                                                             {inc.payment_status}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>

                    {/* Block 2: Recent Expenses */}
                    <div className="surface-paper p-4 flex flex-col min-h-[300px] overflow-hidden w-full">
                        <div className="flex flex-row items-center justify-between border-b border-outline-variant/10 pb-4 mb-4">
                            <h2 className="text-xl font-display font-bold text-black">Recent Expenses</h2>
                            <Link
                                href="/expenses"
                                className="text-xs font-bold uppercase tracking-wider text-[#4d0505] hover:text-[#690b0b] hover:underline transition-all cursor-pointer"
                            >
                                View All &rarr;
                            </Link>
                        </div>
                        <div className="flex-1 overflow-x-auto custom-scrollbar pb-2">
                            {recentExpenses.length === 0 ? (
                                <div className="p-12 text-center text-on-surface-variant/40 italic font-medium">
                                    No recent expenses found.
                                </div>
                            ) : (
                                <table className="w-full text-left border-collapse min-w-[600px]">
                                    <thead>
                                        <tr className="border-b border-outline-variant/10">
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40">Date</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40">Caterer & Venue</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-right">Labour</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-right">Transport</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-right">Total Expenses</th>
                                            <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40">Notes</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-outline-variant/5">
                                        {recentExpenses.map((exp) => {
                                            const total = (exp.labour_cost || 0) + (exp.transport_cost || 0);
                                            return (
                                                <tr key={exp.id} className="group hover:bg-surface-container-low/40 transition-all duration-300">
                                                    <td className="px-6 py-4 whitespace-nowrap text-xs font-medium text-on-surface-variant">
                                                        {format(new Date(exp.date), "dd MMM yyyy")}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex flex-col">
                                                            <span className="text-xs font-display font-bold text-on-surface">
                                                                {exp.caterer || "Unnamed Caterer"}
                                                            </span>
                                                            <span className="text-[9px] uppercase font-bold tracking-widest text-on-surface-variant/40 mt-0.5 flex items-center gap-1">
                                                                <div className="w-0.5 h-0.5 rounded-full bg-[#4d0505]/20"></div>
                                                                {exp.palace || "Unknown Palace"}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 text-right text-xs font-bold text-on-surface-variant/70 font-display">
                                                        {exp.labour_cost > 0 ? `₹${exp.labour_cost.toLocaleString()}` : "-"}
                                                    </td>
                                                    <td className="px-6 py-4 text-right text-xs font-bold text-on-surface-variant/70 font-display">
                                                        {exp.transport_cost > 0 ? `₹${exp.transport_cost.toLocaleString()}` : "-"}
                                                    </td>
                                                    <td className="px-6 py-4 text-right text-xs font-bold text-black font-display">
                                                        ₹{total.toLocaleString()}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className="text-[10px] font-medium text-on-surface-variant/40 max-w-[150px] truncate block italic" title={exp.description || ""}>
                                                            {exp.description || "No notes"}
                                                        </span>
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

                {/* Right Column: Expense Allocation Donut Chart */}
                <div className="surface-paper p-4 md:p-8 flex flex-col min-h-[400px] md:min-h-[500px] overflow-hidden w-full min-w-0">
                    <h2 className="text-xl md:text-2xl font-display font-bold text-black mb-2">Expense Allocation</h2>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-on-surface-variant/40 mb-6">Outflow Distribution</p>

                    <div className="flex-1 flex flex-col justify-between">
                        {metrics.totalExpenses === 0 ? (
                            <div className="flex-1 flex items-center justify-center text-center text-on-surface-variant/40 italic font-medium p-12">
                                No operational expenses recorded for this period.
                            </div>
                        ) : (
                            <>
                                <div className="h-[250px] w-full relative">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={expenseAllocation}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={isMobile ? 50 : 70}
                                                outerRadius={isMobile ? 75 : 105}
                                                paddingAngle={4}
                                                dataKey="value"
                                                onMouseEnter={(_, index) => setExpenseActiveIndex(index)}
                                                onMouseLeave={() => setExpenseActiveIndex(null)}
                                            >
                                                {expenseAllocation.map((entry, index) => (
                                                    <Cell 
                                                        key={`cell-${index}`} 
                                                        fill={index === 0 ? "#4d0505" : "#4c616c"} 
                                                        style={{ outline: "none", cursor: "pointer" }}
                                                    />
                                                ))}
                                            </Pie>
                                            <text x="50%" y="46%" textAnchor="middle" dominantBaseline="middle" className="fill-current text-black font-display font-bold text-base">
                                                ₹{(expenseActiveIndex !== null ? expenseAllocation[expenseActiveIndex].value : metrics.totalExpenses).toLocaleString()}
                                            </text>
                                            <text x="50%" y="56%" textAnchor="middle" dominantBaseline="middle" className="fill-on-surface-variant/40 font-display font-semibold text-[10px] uppercase tracking-widest">
                                                {expenseActiveIndex !== null ? expenseAllocation[expenseActiveIndex].name : "Total Outflow"}
                                            </text>
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                                <div className="space-y-3 bg-surface-container-low/40 p-4 rounded-xl border border-outline-variant/5">
                                    {expenseAllocation.map((entry, index) => {
                                        const share = metrics.totalExpenses > 0 ? (entry.value / metrics.totalExpenses) * 100 : 0;
                                        return (
                                            <div key={index} className="flex items-center justify-between text-xs font-medium">
                                                <div className="flex items-center gap-2">
                                                    <div
                                                        className="w-3.5 h-3.5 rounded-md border border-outline-variant/10"
                                                        style={{ backgroundColor: index === 0 ? "#4d0505" : "#4c616c" }}
                                                    />
                                                    <span className="text-on-surface-variant font-medium">{entry.name}</span>
                                                </div>
                                                <div className="text-right font-display font-bold text-black">
                                                    <span>₹{entry.value.toLocaleString()} </span>
                                                    <span className="text-on-surface-variant/40 text-[10px] font-semibold">({share.toFixed(0)}%)</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {/* Partner Wise Contribution Section */}
            <div className="surface-paper p-4 md:p-8 overflow-hidden w-full min-w-0">
                <div className="flex items-center justify-between mb-8">
                    <h2 className="text-2xl font-display font-bold text-black">Partner Wise Contribution</h2>
                    <div className="h-0.5 flex-1 mx-8 bg-outline-variant/10"></div>
                </div>

                <div className="grid gap-6 md:gap-8 lg:grid-cols-5 items-center w-full overflow-hidden min-w-0">
                    {/* Left side: Table (Visible on lg and above) */}
                    <div className="hidden lg:block lg:col-span-3 overflow-x-auto bg-surface-container-low/30 rounded-xl border border-outline-variant/5 w-full min-w-0">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-outline-variant/10">
                                    <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40">Partner</th>
                                    <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-right">Total Contribution</th>
                                    <th className="px-6 py-4 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-on-surface-variant/40 text-right">% Share</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-outline-variant/5">
                                {partnerContributions.map((partner, index) => (
                                    <tr key={partner.id} className="group hover:bg-surface-container-low/40 transition-all duration-300">
                                        <td className="px-6 py-4 whitespace-nowrap text-xs font-semibold text-on-surface">
                                            <div className="flex items-center gap-2">
                                                <div 
                                                    className="w-2.5 h-2.5 rounded-full" 
                                                    style={{ backgroundColor: PARTNER_COLORS[index % PARTNER_COLORS.length] }}
                                                />
                                                {partner.name}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-right text-xs font-bold text-black font-display">
                                            ₹{partner.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-6 py-4 text-right text-xs font-semibold text-on-surface-variant/75">
                                            {partner.share.toFixed(2)}%
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            {partnerContributions.length > 0 && (
                                <tfoot className="bg-surface-container-low/50 font-display font-bold text-black border-t border-outline-variant/10">
                                    <tr>
                                        <td className="px-6 py-4 text-xs uppercase tracking-wider">Total</td>
                                        <td className="px-6 py-4 text-right text-sm">
                                            ₹{partnerContributions.reduce((sum, p) => sum + p.total, 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-6 py-4 text-right text-xs opacity-60">100.00%</td>
                                    </tr>
                                </tfoot>
                            )}
                        </table>
                    </div>

                    {/* Mobile Stacked Rows (Visible below lg breakpoint) */}
                    <div className="lg:hidden col-span-1 flex flex-col gap-3 w-full">
                        {partnerContributions.map((partner, index) => (
                            <div key={partner.id} className="bg-surface-container-low/40 p-4 rounded-xl border border-outline-variant/5 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div 
                                        className="w-2.5 h-2.5 rounded-full hover:scale-110 transition-all duration-300" 
                                        style={{ backgroundColor: PARTNER_COLORS[index % PARTNER_COLORS.length] }}
                                    />
                                    <span className="text-xs font-bold text-on-surface">{partner.name}</span>
                                </div>
                                <div className="flex flex-col items-end gap-0.5">
                                    <span className="text-xs font-bold text-black font-display">
                                        ₹{partner.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                    <span className="text-[10px] font-semibold text-on-surface-variant/60">
                                        {partner.share.toFixed(2)}% share
                                    </span>
                                </div>
                            </div>
                        ))}
                        {partnerContributions.length > 0 && (
                            <div className="bg-surface-container-low/80 p-4 rounded-xl border border-outline-variant/10 flex items-center justify-between mt-1">
                                <span className="text-xs font-display font-bold uppercase tracking-wider text-black">Total Contribution</span>
                                <span className="text-xs sm:text-sm font-display font-bold text-[#4d0505]">
                                    ₹{partnerContributions.reduce((sum, p) => sum + p.total, 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Right side: Recharts Pie Chart */}
                    <div className="lg:col-span-2 flex flex-col items-center justify-center p-4 md:p-6 bg-surface-container-low/10 rounded-xl border border-outline-variant/5 overflow-hidden w-full min-w-0">
                        <h3 className="text-xs font-bold uppercase tracking-widest text-on-surface-variant/50 mb-4">Partner Share</h3>
                        {partnerContributions.length === 0 ? (
                            <div className="text-center text-on-surface-variant/40 italic py-12">
                                No investment data available.
                            </div>
                        ) : (
                            <div className="h-[250px] w-full relative flex items-center justify-center">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={partnerContributions}
                                            cx="50%"
                                            cy="50%"
                                            outerRadius={isMobile ? 75 : 80}
                                            dataKey="total"
                                            nameKey="name"
                                            label={!isMobile ? ({ name, percent }) => `${name} (${((percent || 0) * 100).toFixed(1)}%)` : renderCustomizedLabel}
                                            labelLine={!isMobile}
                                        >
                                            {partnerContributions.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={PARTNER_COLORS[index % PARTNER_COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            contentStyle={{
                                                backgroundColor: '#ffffff',
                                                border: '1px solid #bfc9c440',
                                                borderRadius: '12px',
                                                boxShadow: '0 24px 48px rgba(77,5,5,0.06)',
                                                fontSize: '11px',
                                                fontWeight: 'bold',
                                                fontFamily: 'var(--font-manrope)'
                                            }}
                                            formatter={(value) => `₹${Number(value).toLocaleString()}`}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
