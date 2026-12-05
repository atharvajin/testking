"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteQuestionBank } from "@/lib/question-bank-actions";

export function DeleteBankButton({ bankId }: { bankId: string }) {
  const [isPending, startDelete] = useTransition();
  const router = useRouter();

  const remove = () => {
    if (
      !window.confirm(
        "Delete this question bank? Its mock test and all student attempts/results will also be removed permanently.",
      )
    )
      return;
    startDelete(async () => {
      const result = await deleteQuestionBank(bankId);
      if (result.ok) router.refresh();
    });
  };

  return (
    <button type="button" className="btn btn-ghost btn-sm" onClick={remove} disabled={isPending}>
      {isPending ? "Deleting…" : "Delete"}
    </button>
  );
}
