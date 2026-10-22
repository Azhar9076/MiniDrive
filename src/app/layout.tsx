import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MiniDrive — your personal cloud",
  description: "A private, simple place for the files you want to keep.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
