import Link from "next/link";
import { notFound } from "next/navigation";
import { guides, getGuide } from "@/lib/guides";

export function generateStaticParams() {
  return guides.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getGuide(slug);
  return guide
    ? {
        title: guide.title,
        description: guide.description,
        alternates: { canonical: `/guide/${guide.slug}` },
      }
    : { title: "SNAP guide" };
}

export default async function GuideArticle({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();
  const others = guides.filter((g) => g.slug !== guide.slug);
  return (
    <div className="wrap page guide-article">
      <nav className="breadcrumb small" aria-label="Breadcrumb">
        <Link href="/guide">SNAP guide</Link>
        <span aria-hidden="true"> / </span>
        <span>{guide.title}</span>
      </nav>
      <div className="page-head">
        <div>
          <h1>{guide.title}</h1>
          <p className="lead">{guide.intro}</p>
        </div>
        <Link className="btn btn-pen" href="/exams/snap">
          Start a free mock
        </Link>
      </div>
      <article className="sheet pad prose">
        {guide.blocks.map((block) => (
          <section key={block.h}>
            <h2>{block.h}</h2>
            <ul>
              {block.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </article>
      <p className="muted small">
        TestKing is an independent practice platform and is not affiliated with
        Symbiosis International (Deemed University). Confirm official exam
        details on the SNAP website.
      </p>
      <section className="block">
        <h2>More SNAP guides</h2>
        <div className="guide-links">
          {others.map((g) => (
            <Link key={g.slug} href={"/guide/" + g.slug} className="guide-link">
              <b>{g.title}</b>
              <span className="muted small">{g.description}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
