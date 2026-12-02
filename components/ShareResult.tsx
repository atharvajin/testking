"use client";
import { useState } from "react";

export default function ShareResult({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="share-card">
      <p className="share-line">{text}</p>
      <button className="btn btn-ghost btn-sm" onClick={share}>
        {copied ? "Copied to clipboard" : "Share this result"}
      </button>
    </div>
  );
}
