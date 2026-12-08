"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { archiveQuestionBank } from "@/lib/question-bank-actions";

export function ArchiveBankButton({ bankId }: { bankId: string }) {
  const [isPending, startDelete] = useTransition();
  const router = useRouter();
  const [error,setError]=useState("");

  const remove = () => {
    if (
      !window.confirm(
        "Archive this bank and remove its mock from Exams? Existing student attempts and results will be kept.",
      )
    )
      return;
    startDelete(async () => {
      setError("");
      try{const result = await archiveQuestionBank(bankId);
      if (result.ok) router.refresh();else setError(result.error||"Could not archive the bank.");}
      catch{setError("Could not connect. Please try again.");}
    });
  };

  return (
    <><button type="button" className="btn btn-ghost btn-sm" onClick={remove} disabled={isPending}>
      {isPending ? "Archiving…" : "Archive"}
    </button>{error&&<p role="alert">{error}</p>}</>
  );
}
