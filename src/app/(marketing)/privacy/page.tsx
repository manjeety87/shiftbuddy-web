import { PageIntro } from "@/features/marketing/PageIntro";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata("/privacy");

export default function PrivacyPage() {
  return <PageIntro title="Privacy" lead="Our privacy policy is being written. It will be here before the site opens." />;
}
