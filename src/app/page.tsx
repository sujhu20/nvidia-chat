import { Suspense } from "react";
import { ChatApp } from "@/components/ChatApp";

export default function HomePage() {
  return (
    <Suspense fallback={<div className="h-dvh w-full bg-[var(--bg-main)]" />}>
      <ChatApp />
    </Suspense>
  );
}
