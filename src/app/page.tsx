import { Clock, Coffee } from "lucide-react";
import { DailyBrewExperience } from "@/components/DailyBrewExperience";
import { STORE_HOURS } from "@/lib/store-data";

export default function Home() {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,_#F5E8D8_0%,_#FAF6F0_45%,_#F5EDE3_100%)] flex flex-col">
      {/* Top Brand Header */}
      <header className="border-b border-[#E5D5C3]/80 bg-[#FAF6F0]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2B1B12] text-[#E6B88A] shadow-sm shadow-[#2B1B12]/20">
              <Coffee className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#2B1B12] sm:text-[26px]">
                Daily Brew
              </h1>
              <p className="text-xs font-medium tracking-wide text-[#7D5A44] sm:text-sm">
                AI Coffee Assistant • Artisanal Cold Brew &amp; Bakery
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-[#DECBB6] bg-[#FFFDF9] px-3.5 py-1.5 text-xs font-semibold text-[#4A2E20] shadow-2xs">
            <Clock className="h-3.5 w-3.5 text-[#C67D3B]" aria-hidden="true" />
            <span>
              {STORE_HOURS.days}: {STORE_HOURS.label}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <DailyBrewExperience />
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E5D5C3]/70 bg-[#F7EFE4]/70 py-4 text-center text-xs text-[#7D5A44]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          Daily Brew – AI Coffee Assistant • Open Daily {STORE_HOURS.label}
        </div>
      </footer>
    </div>
  );
}
