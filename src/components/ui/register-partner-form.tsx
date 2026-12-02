"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { User, PieChart } from "lucide-react";
import { cn } from "@/lib/utils";

export function RegisterPartnerForm({ onSuccess }: { onSuccess?: () => void }) {
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        name: "",
        profitSharePercentage: "",
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        const { error } = await supabase.from("partners").insert([
            {
                name: formData.name,
                profit_share_percentage: parseFloat(formData.profitSharePercentage) || 0,
            },
        ]);

        setLoading(false);

        if (error) {
            toast.error("Error registering partner: " + error.message);
        } else {
            setFormData({
                name: "",
                profitSharePercentage: "",
            });
            if (onSuccess) onSuccess();
        }
    };

    const baseInputClasses = "w-full bg-surface-container-low border border-outline-variant/10 rounded-lg py-3 text-on-surface font-medium placeholder:text-on-surface-variant/30 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-300";
    const inputClasses = `${baseInputClasses} px-4`;
    const percentInputClasses = `${baseInputClasses} pl-4 pr-12`;
    const labelClasses = "block text-[11px] font-bold text-on-surface-variant/60 uppercase tracking-[0.1em] mb-2 px-1";

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
                {/* Name */}
                <div className="space-y-1.5 flex flex-col">
                    <label className={labelClasses}>
                        <User className="inline-block w-3.5 h-3.5 mr-2 mb-0.5 opacity-40" />
                        Partner Name
                    </label>
                    <input
                        type="text"
                        required
                        placeholder="e.g. Lakhbir"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className={inputClasses}
                    />
                </div>

                {/* Profit Share */}
                <div className="space-y-1.5 flex flex-col">
                    <label className={labelClasses}>
                        <PieChart className="inline-block w-3.5 h-3.5 mr-2 mb-0.5 opacity-40" />
                        Profit Share (%)
                    </label>
                    <div className="relative">
                        <input
                            type="number"
                            required
                            min="0"
                            max="100"
                            step="0.1"
                            placeholder="0.0"
                            value={formData.profitSharePercentage}
                            onChange={(e) => setFormData({ ...formData, profitSharePercentage: e.target.value })}
                            className={cn(percentInputClasses, "font-display font-bold")}
                        />
                        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-4">
                            <span className="text-on-surface-variant/40 font-bold select-none">%</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="pt-4 flex justify-end">
                <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary w-full shadow-lg shadow-primary/20"
                >
                    {loading ? "Registering..." : "Add Partner"}
                </button>
            </div>
        </form>
    );
}
