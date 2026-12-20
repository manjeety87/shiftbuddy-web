import type { Metadata } from "next";
import { PeoplePage } from "@/features/admin/PeoplePage";

export const metadata: Metadata = { title: "Admins" };

export default function Page() {
  return <PeoplePage />;
}
