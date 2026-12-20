import { PageIntro } from "@/features/marketing/PageIntro";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata("/contact");

export default function ContactPage() {
  return <PageIntro title="Contact" lead="A way to reach us will be here before the site opens." />;
}
