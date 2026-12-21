import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { adminAccess } from "@/lib/admin-access";
import manifest from "@/data/upcoming-exams/manifest.json";

export async function GET(_request: Request, {params}: {params: Promise<{id:string}>}) {
  const headers = {"Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff"};
  try {
    const denied = await adminAccess();
    if (denied) return NextResponse.json({error:"Administrator verification required."},{status:denied,headers});
    const {id} = await params;
    const bank = manifest.banks.find(bank=>bank.id===id);
    if (!bank) return NextResponse.json({error:"Bank not found."},{status:404,headers});
    // The request never supplies a filesystem path. Only checked-in manifest
    // entries can be downloaded, after live account + admin MFA verification.
    const bytes = await readFile(join(process.cwd(),"data/upcoming-exams",bank.file));
    if (createHash("sha256").update(bytes).digest("hex") !== bank.sha256) throw Error("Bank integrity check failed");
    const filename = bank.file.split("/").at(-1)!;
    return new NextResponse(new Uint8Array(bytes),{headers:{...headers,"Content-Type":"text/csv; charset=utf-8","Content-Disposition":`attachment; filename="${filename}"`}});
  } catch {
    return NextResponse.json({error:"The review file could not be loaded. Please try again."},{status:503,headers});
  }
}
