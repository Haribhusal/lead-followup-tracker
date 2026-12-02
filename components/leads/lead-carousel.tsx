"use client";

import useEmblaCarousel from "embla-carousel-react";

import { Card, CardContent } from "@/components/ui/card";

export function LeadCarousel({ items }: { items: Array<{ title: string; value: string }> }) {
  const [emblaRef] = useEmblaCarousel({ loop: true, align: "start" });

  return (
    <div className="overflow-hidden" ref={emblaRef}>
      <div className="flex gap-4">
        {items.map((item) => (
          <div key={item.title} className="min-w-[240px] flex-[0_0_240px]">
            <Card className="border-none bg-gradient-to-br from-[var(--primary)] to-[#14b8a6] text-[var(--primary-contrast)]">
              <CardContent>
                <p className="text-sm opacity-90">{item.title}</p>
                <p className="mt-2 text-2xl font-semibold">{item.value}</p>
              </CardContent>
            </Card>
          </div>
        ))}
      </div>
    </div>
  );
}
