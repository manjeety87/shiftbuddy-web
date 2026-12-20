import { robotsOf, siteState } from "@/lib/site";

export default function robots() {
  return robotsOf(siteState(process.env));
}
