import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const codeSchema = z.string().min(1).max(2048);
const nextSchema = z.string().max(2048);

export async function GET(request: NextRequest) {
  const parsedCode = codeSchema.safeParse(request.nextUrl.searchParams.get("code"));
  const next = nextSchema.safeParse(request.nextUrl.searchParams.get("next") ?? "/drive");
  const destination = next.success && next.data.startsWith("/") && !next.data.startsWith("//") && !next.data.includes("\\")
    ? next.data
    : "/drive";

  if (!parsedCode.success) return NextResponse.redirect(new URL("/login?error=Confirmation%20link%20is%20missing%20or%20expired.", request.url));

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(parsedCode.data);
  if (error) return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(`Confirmation failed: ${error.message}`)}`, request.url));
  return NextResponse.redirect(new URL(destination, request.url));
}
