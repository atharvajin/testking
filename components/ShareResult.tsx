"use client";
import { useRef, useState } from "react";

export default function ShareResult({ text }: { text: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");
  function open() {
    setUrl(window.location.origin + window.location.pathname);
    setMessage("");
    dialog.current?.showModal();
  }
  async function copy(value: string, success: string) {
    try { await navigator.clipboard.writeText(value); setMessage(success); }
    catch { setMessage("Clipboard access is unavailable. Select the result link and copy it manually."); }
  }
  async function share() {
    if (!navigator.share) return copy(`${text}\n${url}`, "Summary and link copied.");
    try {
      await navigator.share({ title: "My ILoveMocks result", text, url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setMessage("Sharing is unavailable. You can still copy the link.");
    }
  }
  return (
    <div className="share-card">
      <p className="share-line">{text}</p>
      <button className="btn btn-ghost btn-sm" onClick={open}>Share this result</button>
      <dialog ref={dialog} className="modal" aria-labelledby="share-result-title" data-heatmap-private>
        <h2 id="share-result-title">Share your progress</h2>
        <p>{text}</p>
        <div className="field"><label htmlFor="result-share-link">Result link</label><input id="result-share-link" value={url} readOnly onFocus={event=>event.currentTarget.select()} /></div>
        <p className="muted small">Your full result stays private. This link requires signing in to the account that took the mock. Share the summary to show others your score.</p>
        <p role="status" aria-live="polite">{message}</p>
        <div className="cta-row"><button className="btn btn-pen" onClick={()=>void copy(url,"Result link copied.")}>Copy link</button><button className="btn btn-ghost" onClick={()=>void share()}>Share summary</button><button className="btn btn-quiet" onClick={()=>dialog.current?.close()}>Close</button></div>
      </dialog>
    </div>
  );
}
