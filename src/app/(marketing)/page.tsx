import { PageIntro } from "@/features/marketing/PageIntro";
import { organizationMarkup, pageMetadata, siteState } from "@/lib/site";

export const metadata = pageMetadata("/");

export default function LandingPage() {
  const markup = organizationMarkup(siteState(process.env));

  return (
    <>
      {markup && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(markup).replace(/</g, "\\u003c") }} />}
      <PageIntro
        title="Every shift from every job, in one place."
        lead="Add your shifts or scan a photo of your schedule. See when jobs clash, when to leave and what you’ll earn."
      />
    </>
  );
}
