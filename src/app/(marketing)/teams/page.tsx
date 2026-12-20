import { PageIntro } from "@/features/marketing/PageIntro";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata("/teams");

export default function TeamsPage() {
  return <PageIntro title="ShiftBuddy for teams" lead="A version for teams is planned." />;
}
