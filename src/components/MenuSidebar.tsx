"use client";

import { Clock, Coffee, Croissant, CupSoda, Sparkles } from "lucide-react";
import { MENU_ITEMS, MenuItem, STORE_HOURS } from "@/lib/store-data";

interface MenuSidebarProps {
  onSelectMenuItem: (question: string) => void;
  disabled?: boolean;
}

function getCategoryIcon(category: MenuItem["category"]) {
  switch (category) {
    case "Cold Coffee":
      return <CupSoda className="h-4 w-4 text-[#C67D3B]" aria-hidden="true" />;
    case "Espresso":
      return <Coffee className="h-4 w-4 text-[#6B4226]" aria-hidden="true" />;
    case "Bakery":
      return <Croissant className="h-4 w-4 text-[#9A5B25]" aria-hidden="true" />;
  }
}

export function MenuSidebar({ onSelectMenuItem, disabled }: MenuSidebarProps) {
  return (
    <aside className="flex flex-col gap-5">
      {/* Opening Hours Card */}
      <section
        aria-label="Opening hours"
        className="rounded-2xl border border-[#E5D5C3] bg-gradient-to-br from-[#2B1B12] to-[#43291C] p-5 text-[#FAF6F0] shadow-md shadow-[#2B1B12]/10"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#E6B88A]">
              Store Hours
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-white">
              {STORE_HOURS.label}
            </h2>
            <p className="mt-1 text-sm text-[#E7D8C9]">
              {STORE_HOURS.days} • Fresh brews from {STORE_HOURS.opensAt} until{" "}
              {STORE_HOURS.closesAt}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#E6B88A] ring-1 ring-white/15">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* Menu Cards */}
      <section
        aria-label="Daily Brew Menu"
        className="rounded-2xl border border-[#E5D5C3] bg-[#FFFDF9] p-5 shadow-sm shadow-[#2B1B12]/5"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9A6336]">
              Craft Menu
            </p>
            <h2 className="font-display text-xl font-semibold text-[#2B1B12]">
              House Favorites
            </h2>
          </div>
          <span className="rounded-full bg-[#F3E8DB] px-2.5 py-1 text-xs font-medium text-[#6B4226]">
            {MENU_ITEMS.length} items
          </span>
        </div>

        <div className="space-y-3">
          {MENU_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() =>
                onSelectMenuItem(`Tell me about the ${item.name} (${item.price}).`)
              }
              className={`group w-full rounded-xl border p-4 text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C67D3B] disabled:cursor-not-allowed disabled:opacity-60 ${
                item.recommended
                  ? "border-[#D7A26E] bg-gradient-to-br from-[#FFF8EF] to-[#F9ECDC] hover:border-[#C67D3B] hover:shadow-md hover:shadow-[#C67D3B]/10"
                  : "border-[#EADCCB] bg-[#FAF6F0]/70 hover:border-[#C9A886] hover:bg-[#FAF6F0]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white shadow-xs ring-1 ring-[#E8D8C6]">
                    {getCategoryIcon(item.category)}
                  </span>
                  <div>
                    <h3 className="font-semibold text-[#2B1B12] group-hover:text-[#9A5B25] transition-colors">
                      {item.name}
                    </h3>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#8C6D56]">
                      {item.category}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-lg bg-[#2B1B12] px-2.5 py-1 text-sm font-semibold text-[#FAF6F0]">
                  {item.price}
                </span>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-[#5E4332]">
                {item.description}
              </p>

              {item.badge && (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#C67D3B]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#9A5218]">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {item.badge}
                </div>
              )}
            </button>
          ))}
        </div>

        <p className="mt-4 text-center text-xs text-[#8C6D56]">
          Tap any menu item to ask the barista about it.
        </p>
      </section>
    </aside>
  );
}
