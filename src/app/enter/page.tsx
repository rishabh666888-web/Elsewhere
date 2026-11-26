import type { Metadata } from "next";
import { EnterClient } from "@/components/landing/EnterClient";

export const metadata: Metadata = { title: "Enter" };

export default function EnterPage() {
  return <EnterClient />;
}
