import { PageIntro } from "@/features/marketing/PageIntro";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata("/pricing");

export default function PricingPage() {
  return <PageIntro title="Pricing" lead="ShiftBuddy is free during early access." />;
}
