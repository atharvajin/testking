"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";

export default function TimedSample({ startHref }: { startHref: string }) {
  const [started, setStarted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const start = useRef(0);
  useEffect(() => {
    if (!started || choice !== null) return;
    const timer = setInterval(
      () => setSeconds(Math.floor((Date.now() - start.current) / 1000)),
      250,
    );
    return () => clearInterval(timer);
  }, [started, choice]);
  const begin = () => {
    start.current = Date.now();
    setSeconds(0);
    setChoice(null);
    setStarted(true);
  };
  const answer = (index: number) => {
    setSeconds(Math.floor((Date.now() - start.current) / 1000));
    setChoice(index);
  };
  const options = ["₹1,800", "₹1,900", "₹2,000", "₹2,100"];
  return (
    <aside className="try" aria-labelledby="try-title">
      <div className="try-head">
        <h2 id="try-title">Try a practice question, timed</h2>
        <span className="try-clock" aria-label="Elapsed time">
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </span>
      </div>
      {!started ? (
        <div className="try-start">
          <p>
            A strong student answers this in about 25 seconds. Start the clock
            when you’re ready.
          </p>
          <button className="btn btn-pen" onClick={begin}>
            Start the clock
          </button>
        </div>
      ) : (
        <>
          <p className="try-q">
            A shop marks an item 25% above its cost price, then gives a 20%
            discount. If the selling price is ₹2,000, what is the cost price?
          </p>
          <div className="try-opts">
            {options.map((option, index) => (
              <button
                key={option}
                className={
                  "opt" +
                  (choice !== null && index === 2
                    ? " is-correct"
                    : choice === index
                      ? " is-wrong"
                      : "")
                }
                onClick={() => answer(index)}
                disabled={choice !== null}
              >
                <span className="key">{String.fromCharCode(65 + index)}</span>
                <span>{option}</span>
                {choice !== null && (index === 2 || choice === index) && (
                  <span className="tag">
                    {index === 2 ? "Correct" : "Your answer"}
                  </span>
                )}
              </button>
            ))}
          </div>
          {choice !== null && (
            <div
              className={"verdict " + (choice === 2 ? "is-right" : "is-wrong")}
              role="status"
            >
              <strong>
                {choice === 2 ? "Right" : "Not quite"}, in {seconds} second
                {seconds === 1 ? "" : "s"}.
              </strong>
              <p>
                The two changes cancel: 1.25 × 0.80 = 1. The selling price
                equals the cost price, ₹2,000.
              </p>
              <p>
                {seconds <= 25
                  ? "That’s inside the target time."
                  : "Look for the multiplier shortcut before calculating each amount."}
              </p>
              <div className="row space-top">
                <Link className="btn btn-pen btn-sm" href={startHref}>
                  Take a full mock
                </Link>
                <button className="btn btn-ghost btn-sm" onClick={begin}>
                  Try again
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </aside>
  );
}
