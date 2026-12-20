import { PageIntro } from "@/features/marketing/PageIntro";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata("/faq");

export default function FaqPage() {
  return <PageIntro title="Questions and answers" lead="We’re writing these now." />;
}
