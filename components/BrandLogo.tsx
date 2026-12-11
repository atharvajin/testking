import Image from "next/image";

export default function BrandLogo({ priority = false }: { priority?: boolean }) {
  return <span className="brand-logo"><Image src="/brand/ilovemocks-logo.png" alt="iLoveMocks — Mocks for all exams in India" width={1600} height={533} sizes="250px" priority={priority}/></span>;
}
