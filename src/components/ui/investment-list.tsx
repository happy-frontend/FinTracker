"use client";

import { cn } from "@/lib/utils";
import { User, Calendar, Edit2, Trash2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

type Investment = {
    id: string;
    date: string;
    partner_id: string;
    amount: number;
    notes: string;
    partner_name?: string;
};

export function InvestmentList({ 
    investments,
    onEdit,
    onDeleteSuccess
}: { 
    investments: Investment[];
    onEdit: (id: string) => void;
    onDeleteSuccess: () => void;
}) {

    const handleDelete = async (id: string) => {
        if (window.confirm("Are you sure you want to delete this investment record?")) {
            const { error } = await supabase.from("investments").delete().eq("id", id);
            if (error) {
                toast.error("Failed to delete investment: " + error.message);
            } else {
                toast.success("Investment record deleted successfully");
                onDeleteSuccess();
            }
        }
    };

    if (investments.length === 0) {
        return (
            <div className="p-12 text-center text-on-surface-variant/40 italic font-medium">
                No investment records match the selected filters.
            </div>
        );
    }

    const totalInvestments = investments.reduce((sum, item) => sum + Number(item.amount), 0);

    const getPartnerBadgeClass = (name: string) => {
        const lowerName = name.toLowerCase();
        if (lowerName.includes("happy")) {
            return "bg-[#4d0505]/10 text-[#4d0505] border-[#4d0505]/20";
        } else if (lowerName.includes("lakhbir")) {
            return "bg-blue-50 text-blue-600 border-blue-100";
        } else {
            return "bg-slate-100 text-slate-700 border-slate-200";
        }
    };

    return (
        <div className="relative overflow-x-auto">
            <table className="w-full text-left border-collapse">
                <thead className="bg-[#faf8f5] sticky top-0 z-10">
                    <tr className="border-b border-[#e9e4db]">
                        <th className="px-8 py-5 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b]">Date</th>
                        <th className="px-8 py-5 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b]">Partner</th>
                        <th className="px-8 py-5 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b]">Description</th>
                        <th className="px-8 py-5 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b] text-right">Amount</th>
                        <th className="px-8 py-5 text-[11px] font-display font-bold uppercase tracking-[0.2em] text-[#8e857b] text-right">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-[#e9e4db]/40 bg-white">
                    {investments.map((item) => {
                        let formattedDate = item.date;
                        try {
                            const parsed = parseISO(item.date);
                            formattedDate = format(parsed, "dd/MM/yyyy");
                        } catch (e) {
                            console.error(e);
                        }

                        return (
                            <tr key={item.id} className="group hover:bg-[#faf8f5]/60 transition-all duration-300">
                                <td className="px-8 py-5 text-sm font-semibold text-slate-800">
                                    <div className="flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-slate-400 opacity-60" />
                                        {formattedDate}
                                    </div>
                                </td>
                                <td className="px-8 py-5">
                                    <span className={cn(
                                        "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold font-display uppercase tracking-[0.05em] border",
                                        getPartnerBadgeClass(item.partner_name || "")
                                    )}>
                                        <User className="w-3 h-3" />
                                        {item.partner_name}
                                    </span>
                                </td>
                                <td className="px-8 py-5 text-sm font-medium text-slate-600">
                                    {item.notes || "—"}
                                </td>
                                <td className="px-8 py-5 text-right text-sm font-bold text-black font-display group-hover:translate-x-[-4px] transition-transform duration-300">
                                    ₹{item.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </td>
                                <td className="px-8 py-5 text-right whitespace-nowrap text-sm font-semibold">
                                    <div className="flex items-center justify-end gap-1">
                                        <button 
                                            onClick={() => onEdit(item.id)}
                                            className="p-2 text-slate-400 hover:text-[#4d0505] hover:bg-[#faf8f5] rounded-lg transition-all duration-300 cursor-pointer"
                                            title="Edit Record"
                                        >
                                            <Edit2 className="w-4 h-4" />
                                        </button>
                                        <button 
                                            onClick={() => handleDelete(item.id)}
                                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all duration-300 cursor-pointer"
                                            title="Delete Record"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
                <tfoot className="bg-[#faf8f5] font-display font-bold text-black border-t border-[#e9e4db]">
                    <tr>
                        <td colSpan={3} className="px-8 py-5 text-sm uppercase tracking-wider text-right text-[#8e857b]">Total</td>
                        <td className="px-8 py-5 text-right text-base text-black font-bold">
                            ₹{totalInvestments.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="px-8 py-5"></td>
                    </tr>
                </tfoot>
            </table>
        </div>
    );
}
