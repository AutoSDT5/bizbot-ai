import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "BizBot Ai — AI-Powered WhatsApp Chatbot",
  description:
    "Let BizBot Ai handle your customer conversations with an AI-powered WhatsApp chatbot. Capture leads, book appointments, and answer FAQs automatically.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>{children}</body>
    </html>
  )
}