import type { Metadata } from "next";
import { ErrorsPage } from "@/features/admin/ErrorsPage";

export const metadata: Metadata = { title: "Errors" };

export default function Page() {
  return <ErrorsPage />;
}
