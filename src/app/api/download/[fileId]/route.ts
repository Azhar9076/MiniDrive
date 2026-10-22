import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.string().uuid();

export async function GET(request: NextRequest, context: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await context.params;
  if (!idSchema.safeParse(fileId).success) return new NextResponse("Invalid file ID.", { status: 400 });

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.redirect(new URL("/login", request.url));

  const { data: file, error } = await supabase.from("files").select("storage_path,name").eq("id", fileId).eq("user_id", user.id).maybeSingle();
  if (error) return new NextResponse(`Could not load file details: ${error.message}`, { status: 500 });
  if (!file) return new NextResponse("This file was not found in your drive.", { status: 404 });

  const { data, error: signedUrlError } = await supabase.storage.from("drive").createSignedUrl(file.storage_path, 60, { download: file.name });
  if (signedUrlError) return new NextResponse(`Could not prepare this download: ${signedUrlError.message}`, { status: 500 });
  return NextResponse.redirect(data.signedUrl);
}
