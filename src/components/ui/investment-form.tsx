"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { Calendar, User, BadgeIndianRupee, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

type Partner = { id: string; name: string };

export function InvestmentForm({ editId, onSuccess }: { editId?: string | null; onSuccess?: () => void }) {
    const [loading, setLoading] = useState(false);
    const [partners, setPartners] = useState<Partner[]>([]);
    const [formData, setFormData] = useState({
        date: new Date().toISOString().split("T")[0],
        partnerId: "",
        amount: "",
        notes: "",
    });

    // Load partners for the dropdown
    useEffect(() => {
        async function fetchPartners() {
            const { data } = await supabase.from("partners").select("id, name").order("name");
            if (data) {
                setPartners(data);
                // Only default partner if not editing (edit fetch will overwrite this)
                if (data.length > 0 && !editId) {
                    setFormData(f => ({ ...f, partnerId: data[0].id }));
                }
            }
        }
        fetchPartners();
    }, [editId]);

    // Load existing investment details if editing
    useEffect(() => {
        async function fetchInvestmentDetails() {
            if (!editId) return;
            const { data, error } = await supabase.from("investments").select("*").eq("id", editId).single();
            if (error) {
                toast.error("Error loading investment details: " + error.message);
            } else if (data) {
                setFormData({
                    date: data.date,
                    partnerId: data.partner_id,
                    amount: data.amount.toString(),
                    notes: data.notes || "",
                });
            }
        }
        fetchInvestmentDetails();
    }, [editId]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.partnerId) return toast.error("Please select or add a partner first.");
        setLoading(true);

        const payload = {
            date: formData.date,
            partner_id: formData.partnerId,
            amount: parseFloat(formData.amount) || 0,
            notes: formData.notes,
        };

        const { error } = editId
            ? await supabase.from("investments").update(payload).eq("id", editId)
            : await supabase.from("investments").insert([payload]);

        setLoading(false);

        if (error) {
            toast.error("Error saving investment: " + error.message);
        } else {
            setFormData(f => ({
                ...f,
                date: new Date().toISOString().split("T")[0],
                amount: "",
                notes: "",
            }));
            if (onSuccess) onSuccess();
        }
    };

    const baseInputClasses = "w-full bg-surface-container-low border border-outline-variant/10 rounded-lg py-3 text-on-surface font-medium placeholder:text-on-surface-variant/30 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-300";
    const inputClasses = `${baseInputClasses} px-4`;
    const currencyInputClasses = `${baseInputClasses} pl-11 pr-4`;
    const labelClasses = "block text-[11px] font-bold text-on-surface-variant/60 uppercase tracking-[0.1em] mb-2 px-1";

    return (
        <form onSubmit={handleSubmit} className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {/* Date */}
                <div className="space-y-1.5 flex flex-col">
                    <label className={labelClasses}>
                        <Calendar className="inline-block w-3.5 h-3.5 mr-2 mb-0.5 opacity-40" />
                        Date
                    </label>
                    <input
                        type="date"
                        required
                        value={formData.date}
                        onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                        onClick={(e) => e.currentTarget.showPicker && e.currentTarget.showPicker()}
                        className={inputClasses}
                    />
                </div>

                {/* Partner */}
                <div className="space-y-1.5 flex flex-col">
                    <label className={labelClasses}>
                        <User className="inline-block w-3.5 h-3.5 mr-2 mb-0.5 opacity-40" />
                        Partner
                    </label>
                    <select
                        required
                        value={formData.partnerId}
                        onChange={(e) => setFormData({ ...formData, partnerId: e.target.value })}
                        className={cn(inputClasses, "cursor-pointer appearance-none")}
                    >
                        {partners.length === 0 ? (
                            <option value="">No partners found</option>
                        ) : (
                            partners.map(p => (
                                <option key={p.id} value={p.id}>{p.name}</option>
                            ))
                        )}
                    </select>
                </div>

                {/* Amount */}
                <div className="space-y-1.5 flex flex-col">
                    <label className={labelClasses}>
                        <BadgeIndianRupee className="inline-block w-3.5 h-3.5 mr-2 mb-0.5 opacity-40" />
                        Amount
                    </label>
                    <div className="relative">
                        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                            <span className="text-primary font-bold select-none">₹</span>
                        </div>
                        <input
                            type="number"
                            required
                            min="0"
                            step="0.01"
                            placeholder="0.00"
                            value={formData.amount}
                            onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                            className={cn(currencyInputClasses, "font-display font-bold text-lg")}
                        />
                    </div>
                </div>

                {/* Notes */}
                <div className="space-y-1.5 flex flex-col">
                    <label className={labelClasses}>
                        <FileText className="inline-block w-3.5 h-3.5 mr-2 mb-0.5 opacity-40" />
                        Description
                    </label>
                    <input
                        type="text"
                        placeholder="e.g. Initial capital injection"
                        value={formData.notes}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        className={inputClasses}
                    />
                </div>
            </div>

            <div className="pt-6 border-t border-outline-variant/10 flex justify-end">
                <button
                    type="submit"
                    disabled={loading || !formData.partnerId}
                    className="btn-primary min-w-[200px] shadow-lg shadow-primary/20"
                >
                    {loading ? "Saving..." : "Save Investment"}
                </button>
            </div>
        </form>
    );
}
