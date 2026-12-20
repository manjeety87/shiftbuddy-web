import { notFound } from "next/navigation";

// The site has two outer frames (the website's and the app's), so Next has no single one to put
// its own 404 in. Every address nothing else answers lands here and gets this frame's not-found page.
export default function MissingPage() {
  notFound();
}
