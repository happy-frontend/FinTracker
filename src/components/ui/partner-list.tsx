"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { User, BadgeIndianRupee, Percent } from "lucide-react";

type PartnerSummary = {
    id: string;
    name: string;
    total_investment: number;
    profit_share_percentage: number;
};

export function PartnerList({ refreshTrigger }: { refreshTrigger: number }) {
    const [partners, setPartners] = useState<PartnerSummary[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function loadPartners() {
            setLoading(true);

            // Fetch all partners
            const { data: pData, error: pError } = await supabase.from("partners").select("*");

            // Fetch all investments
            const { data: iData, error: iError } = await supabase.from("investments").select("*");

            if (pError || iError) {
                console.error("Error loading partner data:", pError || iError);
            } else if (pData && iData) {
                // Aggregate investments per partner
                const summaries: PartnerSummary[] = pData.map(p => {
                    const partnerInvestments = iData.filter(i => i.partner_id === p.id);
                    const total = partnerInvestments.reduce((sum, inv) => sum + Number(inv.amount), 0);
                    return {
                        id: p.id,
                        name: p.name,
                        total_investment: total,
                        profit_share_percentage: Number(p.profit_share_percentage) || 0
                    };
                });

                // Sort by investment size, largest first
                summaries.sort((a, b) => b.total_investment - a.total_investment);
                const filtered = summaries.filter(s => s.name.toLowerCase() !== "shared capital");
                setPartners(filtered);
            }

            setLoading(false);
        }
        loadPartners();
    }, [refreshTrigger]);

    if (loading && partners.length === 0) {
        return <div className="p-12 text-center text-on-surface-variant/40 animate-pulse font-display italic">Auditing equity distribution...</div>;
    }

    if (partners.length === 0) {
        return <div className="p-12 text-center text-on-surface-variant/40 italic font-medium">No stakeholders registered in the system.</div>;
    }

    // Calculate total business investment
    const totalBusinessInvestment = partners.reduce((sum, p) => sum + p.total_investment, 0);

    return (
        <div className="relative">
            {/* Desktop Table View */}
            <table className="w-full text-left border-collapse hidden sm:table">
                <thead className="bg-surface-container-lowest sticky top-0 z-10">
                    <tr className="border-b border-outline-variant/10">
                        <th className="px-8 py-5 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-primary/40">Partner</th>
                        <th className="px-8 py-5 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-primary/40 text-right">Total Capital</th>
                        <th className="px-8 py-5 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-primary/40 text-right">Profit Share</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/5 bg-white">
                    {partners.map((partner) => {
                        return (
                            <tr key={partner.id} className="group hover:bg-surface-container-low/40 transition-all duration-300">
                                <td className="px-8 py-6">
                                    <div className="flex items-center gap-4">
                                        <div className="h-10 w-10 rounded-lg bg-surface-container overflow-hidden flex items-center justify-center text-primary/30 group-hover:bg-primary/5 group-hover:text-primary transition-all duration-300 shadow-sm border border-outline-variant/5">
                                            <User className="w-5 h-5" />
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-sm font-display font-bold text-primary">
                                                {partner.name}
                                            </span>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-8 py-6 text-right text-sm font-bold text-primary font-display group-hover:translate-x-[-4px] transition-transform duration-300">
                                    ₹{partner.total_investment.toLocaleString()}
                                </td>
                                <td className="px-8 py-6 text-right">
                                    <span className={cn(
                                        "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold font-display uppercase tracking-[0.1em] transition-all duration-300",
                                        partner.name === "Shared Capital" 
                                            ? "bg-surface-low text-on-surface-variant/30" 
                                            : "bg-primary/5 text-primary border border-primary/10 group-hover:bg-primary group-hover:text-on-primary group-hover:shadow-lg group-hover:shadow-primary/20"
                                    )}>
                                        {partner.name === "Shared Capital" ? <BadgeIndianRupee className="w-3 h-3" /> : <Percent className="w-3 h-3" />}
                                        {partner.name === "Shared Capital" ? "Shared" : `${partner.profit_share_percentage.toFixed(1)}%`}
                                    </span>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
                {totalBusinessInvestment > 0 && (
                    <tfoot className="bg-primary/5 font-display font-bold text-primary">
                        <tr>
                            <td className="px-8 py-5 text-[11px] uppercase tracking-[0.2em] opacity-40">Total</td>
                            <td className="px-8 py-5 text-right text-lg">₹{totalBusinessInvestment.toLocaleString()}</td>
                            <td className="px-8 py-5 text-right text-sm uppercase tracking-widest opacity-60">100%</td>
                        </tr>
                    </tfoot>
                )}
            </table>

            {/* Mobile Stacked Card View */}
            <div className="block sm:hidden divide-y divide-outline-variant/5 bg-white">
                {partners.map((partner) => {
                    return (
                        <div key={partner.id} className="p-6 flex flex-col gap-4 hover:bg-surface-container-low/20 transition-all duration-300">
                            {/* Header: Avatar + Stakeholder Name */}
                            <div className="flex items-center gap-4">
                                <div className="h-10 w-10 rounded-lg bg-surface-container overflow-hidden flex items-center justify-center text-primary/40 shadow-sm border border-outline-variant/5">
                                    <User className="w-5 h-5" />
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-sm font-display font-bold text-primary">
                                        {partner.name}
                                    </span>
                                    <span className="text-[9px] uppercase font-bold tracking-widest text-on-surface-variant/40 mt-0.5">
                                        Stakeholder
                                    </span>
                                </div>
                            </div>

                            {/* Details Grid */}
                            <div className="grid grid-cols-2 gap-4 bg-primary/5 p-4 rounded-xl border border-outline-variant/5">
                                <div className="flex flex-col">
                                    <span className="text-[9px] uppercase font-bold tracking-wider text-on-surface-variant/50">Total Capital</span>
                                    <span className="text-sm font-bold text-primary font-display mt-1">
                                        ₹{partner.total_investment.toLocaleString()}
                                    </span>
                                </div>
                                <div className="flex flex-col items-end">
                                    <span className="text-[9px] uppercase font-bold tracking-wider text-on-surface-variant/50">Profit Share</span>
                                    <span className={cn(
                                        "inline-flex items-center gap-1 mt-1 text-xs font-bold font-display uppercase tracking-wider",
                                        partner.name === "Shared Capital" ? "text-on-surface-variant/40" : "text-primary"
                                    )}>
                                        {partner.name === "Shared Capital" ? "Shared" : `${partner.profit_share_percentage.toFixed(1)}%`}
                                    </span>
                                </div>
                            </div>
                        </div>
                    );
                })}

                {/* Total Business Capital Summary block for mobile */}
                {totalBusinessInvestment > 0 && (
                    <div className="bg-[#4d0505]/5 p-6 flex items-center justify-between border-t border-outline-variant/10">
                        <div className="flex flex-col">
                            <span className="text-[10px] uppercase font-bold tracking-widest text-[#4d0505]/60">Total Stake Capital</span>
                            <span className="text-base font-display font-bold text-[#4d0505] mt-1">
                                ₹{totalBusinessInvestment.toLocaleString()}
                            </span>
                        </div>
                        <div className="flex flex-col items-end">
                            <span className="text-[10px] uppercase font-bold tracking-widest text-[#4d0505]/60">Ownership</span>
                            <span className="text-xs font-bold text-[#4d0505] uppercase mt-1 tracking-wider">
                                100.0%
                            </span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
