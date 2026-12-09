import { SITE_URL } from "@/lib/public-routes";

export const organization = {
  "@type": "Organization", "@id": SITE_URL + "/#organization",
  name: "iLoveMocks", url: SITE_URL, logo: SITE_URL + "/brand/ilovemocks-logo.png",
  email: "support@ilovemocks.in",
};
export const homeStructuredData = {
  "@context": "https://schema.org", "@graph": [organization, {
    "@type": "WebSite", "@id": SITE_URL + "/#website", url: SITE_URL,
    name: "iLoveMocks", inLanguage: "en-IN", publisher: { "@id": organization["@id"] },
  }],
};
export function guideStructuredData(path: string, title: string, description: string) {
  const url = SITE_URL + path;
  return { "@context": "https://schema.org", "@graph": [organization, {
    "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Exam guides", item: SITE_URL + "/guides" },
      { "@type": "ListItem", position: 3, name: title, item: url },
    ],
  }, {
    "@type": "Article", "@id": url + "#article", headline: title, description,
    mainEntityOfPage: url, url, inLanguage: "en-IN", publisher: { "@id": organization["@id"] },
    image: SITE_URL + "/social-preview",
    // Personal authors and publication dates are omitted until supplied and verified.
  }] };
}
export function serializeStructuredData(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
