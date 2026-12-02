"use client";
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="wrap page">
      <div className="empty">
        <h1 style={{ fontSize: "2rem" }}>Let’s try that again.</h1>
        <p className="space-top" role="alert">
          We couldn’t load this page. Please check your connection and try
          again. Your saved progress is kept.
        </p>
        <button className="btn btn-pen" onClick={reset}>
          Try again
        </button>
      </div>
    </div>
  );
}
