import { headers } from "next/headers";
import { serializeStructuredData } from "@/lib/structured-data";

export default async function StructuredData({ data }: { data: unknown }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // Browsers hide the nonce attribute in the DOM. Keep the actual CSP nonce,
  // while avoiding an attribute-only hydration mismatch on public guide pages.
  return <script type="application/ld+json" suppressHydrationWarning nonce={nonce} dangerouslySetInnerHTML={{ __html: serializeStructuredData(data) }} />;
}
