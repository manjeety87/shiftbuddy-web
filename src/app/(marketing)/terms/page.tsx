import { PageIntro } from "@/features/marketing/PageIntro";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata("/terms");

export default function TermsPage() {
  return <PageIntro title="Terms" lead="Our terms are being written. They will be here before the site opens." />;
}
