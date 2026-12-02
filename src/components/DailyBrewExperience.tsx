"use client";

import { useState } from "react";
import { ChatAssistant } from "./ChatAssistant";
import { MenuSidebar } from "./MenuSidebar";

export function DailyBrewExperience() {
  const [queuedQuestion, setQueuedQuestion] = useState<{
    text: string;
    seq: number;
  } | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  function handleSelectMenuItem(question: string) {
    if (isBusy) return;
    setQueuedQuestion((prev) => ({
      text: question,
      seq: (prev?.seq ?? 0) + 1,
    }));
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr] lg:items-start">
      <div className="order-2 lg:order-1">
        <MenuSidebar
          onSelectMenuItem={handleSelectMenuItem}
          disabled={isBusy}
        />
      </div>
      <div className="order-1 lg:order-2">
        <ChatAssistant
          queuedQuestion={queuedQuestion}
          onBusyChange={setIsBusy}
        />
      </div>
    </div>
  );
}
