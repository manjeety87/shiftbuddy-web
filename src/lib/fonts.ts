import { Inter } from "next/font/google";

// Only for devices without a system UI face of their own; the optical-size axis
// gives large titles their display cut
export const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  axes: ["opsz"],
});
