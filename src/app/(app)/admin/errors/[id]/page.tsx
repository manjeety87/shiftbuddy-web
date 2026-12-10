import type { Metadata } from "next";
import { ErrorDetail } from "@/features/admin/ErrorDetail";

export const metadata: Metadata = { title: "Error" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ErrorDetail id={id} />;
}
