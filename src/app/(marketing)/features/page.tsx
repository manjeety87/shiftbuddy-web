import { PageIntro } from "@/features/marketing/PageIntro";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata("/features");

export default function FeaturesPage() {
  return <PageIntro title="Features" lead="Shifts from every job, schedule scanning, clash alerts, leave times and pay estimates. Each one gets its own page soon." />;
}
