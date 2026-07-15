"use client";

import { useState } from "react";
import { Button } from "@/components/ui";

export function CopyButton({
  value,
  label = "Copy",
}: {
  value: string;
  label?: string;
}) {
  const [done, setDone] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      window.setTimeout(() => setDone(false), 2000);
    } catch {
      // Fallback
      const ta = document.createElement("textarea");
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setDone(true);
      window.setTimeout(() => setDone(false), 2000);
    }
  }

  return (
    <Button type="button" variant="secondary" onClick={onCopy}>
      {done ? "Đã copy" : label}
    </Button>
  );
}
