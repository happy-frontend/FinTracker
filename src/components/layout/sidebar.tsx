"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
    LayoutDashboard, 
    Receipt, 
    TrendingUp, 
    TrendingDown, 
    Users, 
    Briefcase,
    LogOut,
    Menu,
    X,
    UtensilsCrossed
} from "lucide-react";
import { cn } from "@/lib/utils";
import { logout } from "@/app/login/actions";

const navigation = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Bookings", href: "/bookings", icon: Receipt },
    { name: "Income", href: "/income", icon: TrendingUp },
    { name: "Expenses", href: "/expenses", icon: TrendingDown },
    { name: "Caterers", href: "/caterers", icon: UtensilsCrossed },
    { name: "Investments", href: "/investments", icon: Briefcase },
    { name: "Partners", href: "/partners", icon: Users },
];

export function Sidebar() {
    const pathname = usePathname();
    const [isOpen, setIsOpen] = useState(false);

    return (
        <>
            {/* Mobile menu toggle */}
            <div className="md:hidden flex items-center justify-between p-3 bg-[#4d0505] border-b border-white/10 w-full z-[60] fixed top-0 h-16 shadow-sm">
                {/* Left: Animated Staggered Hamburger Button */}
                <button
                    onClick={() => setIsOpen(!isOpen)}
                    className="p-2 text-white hover:text-white/90 transition-all focus:outline-none flex items-center justify-center h-10 w-10 z-[70]"
                    aria-label="Toggle menu"
                >
                    <div className="w-5 h-4 flex flex-col justify-between items-end">
                        <span className={cn(
                            "h-[2px] bg-white rounded-full transition-all duration-300 origin-center",
                            isOpen ? "w-5 rotate-45 translate-y-[7px]" : "w-5"
                        )} />
                        <span className={cn(
                            "h-[2px] bg-white rounded-full transition-all duration-300",
                            isOpen ? "w-0 opacity-0" : "w-3.5"
                        )} />
                        <span className={cn(
                            "h-[2px] bg-white rounded-full transition-all duration-300 origin-center",
                            isOpen ? "w-5 -rotate-45 -translate-y-[7px]" : "w-4.5"
                        )} />
                    </div>
                </button>

                {/* Center: Brand Logo */}
                <div className="absolute inset-x-0 flex justify-center pointer-events-none">
                    <img src="/logo.png" alt="Gill Brothers Crockery Services" className="h-11 w-auto object-contain pointer-events-auto" />
                </div>

                {/* Right: Spacing placeholder to balance layout */}
                <div className="w-10 h-10 flex-shrink-0" />
            </div>

            {/* Sidebar Overlay (Mobile) */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-black/25 backdrop-blur-sm z-40 md:hidden transition-all duration-300"
                    onClick={() => setIsOpen(false)}
                />
            )}

            {/* Sidebar Content */}
            <div className={cn(
                "fixed inset-y-0 left-0 z-50 flex h-full w-72 flex-col bg-[#faf8f5] border-r border-[#e9e4db] shadow-sm transform transition-transform duration-500 ease-out",
                "md:relative md:translate-x-0 md:bg-[#faf8f5]",
                isOpen ? "translate-x-0" : "-translate-x-full"
            )}>
                {/* Desktop Brand Section: Framed in Brand Maroon to match the logo background */}
                <div className="flex h-auto items-center justify-center py-8 px-8 hidden md:flex bg-[#4d0505] border-b border-white/5">
                    <img src="/logo.png" alt="Gill Brothers Crockery Services" className="h-[70px] w-auto object-contain" />
                </div>

                {/* Navigation Links */}
                <nav className="flex-1 px-4 py-8 mt-16 md:mt-0 space-y-1.5 overflow-y-auto scrollbar-hide">
                    {navigation.map((item) => {
                        const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
                        return (
                            <Link
                                key={item.name}
                                href={item.href}
                                onClick={() => setIsOpen(false)}
                                className={cn(
                                    "group flex items-center px-4 py-3 text-sm font-semibold rounded-lg transition-all duration-300",
                                    isActive
                                        ? "bg-[#4d0505] text-white shadow-md shadow-[#4d0505]/10 scale-[1.02]"
                                        : "text-[#5c544d] hover:bg-[#f3ede2] hover:text-black active:scale-95"
                                )}
                            >
                                <item.icon
                                    className={cn(
                                        "mr-4 h-5 w-5 transition-transform duration-300 group-hover:scale-110",
                                        isActive ? "text-white" : "text-[#8e857b] group-hover:text-black"
                                    )}
                                    aria-hidden="true"
                                />
                                <span className="tracking-wide">{item.name}</span>
                            </Link>
                        );
                    })}
                </nav>

                {/* Footer / Account Section: Visible on both mobile and desktop */}
                <div className="p-6 bg-[#f5f1ea] border-t border-[#e9e4db] mt-auto">
                    <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-[#e9e4db]/60 shadow-[0_4px_12px_rgba(0,0,0,0.02)] hover:border-[#e9e4db] transition-all duration-300">
                        <div className="flex items-center">
                            <div className="relative group">
                                <div className="h-10 w-10 rounded-lg bg-[#f5f1ea] flex items-center justify-center text-[#5c544d] font-display font-semibold text-sm border border-[#e9e4db]">
                                    FT
                                </div>
                                <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 bg-emerald-500 border-2 border-white rounded-full shadow-sm"></div>
                            </div>
                            <div className="ml-3">
                                <p className="text-sm font-bold text-[#3c3630] font-display leading-tight">Happy</p>
                                <p className="text-[11px] font-medium text-[#8e857b] tracking-tight">Owner</p>
                            </div>
                        </div>
                        <button 
                            onClick={() => logout()}
                            className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-[#f3ede2] transition-all duration-300 rounded-lg"
                            title="Log Out"
                        >
                            <LogOut className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            </div>
        </>
    );
}
