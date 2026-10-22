import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { MAX_DRIVE_BYTES, MAX_FILE_BYTES } from "@/features/drive/limits";

const uploadSchema = z.object({
  name: z.string().trim().min(1).max(255).refine((name) => !name.includes("/")),
  folderId: z.union([z.literal(""), z.string().uuid()]),
});

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in before uploading files." }, { status: 401 });

  let body: FormData;
  try {
    body = await request.formData();
  } catch {
    return NextResponse.json({ error: "The upload could not be read. Select the file again." }, { status: 400 });
  }

  const parsed = uploadSchema.safeParse({ name: body.get("name"), folderId: body.get("folderId") });
  const item = body.get("file");
  if (!parsed.success || !(item instanceof File)) return NextResponse.json({ error: "Choose a valid file and folder." }, { status: 400 });
  if (item.size > MAX_FILE_BYTES) return NextResponse.json({ error: "Each file must be 50 MB or smaller." }, { status: 413 });

  const { data: usage, error: usageError } = await supabase.rpc("get_storage_usage");
  if (usageError) return NextResponse.json({ error: `Storage usage could not be checked: ${usageError.message}` }, { status: 500 });
  if (usage + item.size > MAX_DRIVE_BYTES) return NextResponse.json({ error: "This upload would exceed your 500 MB drive limit. Delete files or choose a smaller file." }, { status: 413 });

  const id = crypto.randomUUID();
  const storagePath = `${user.id}/${id}`;
  const { error: uploadError } = await supabase.storage.from("drive").upload(storagePath, item, {
    contentType: item.type || "application/octet-stream",
    upsert: false,
  });
  if (uploadError) return NextResponse.json({ error: `Upload failed: ${uploadError.message}` }, { status: 500 });

  const { error: rowError } = await supabase.from("files").insert({
    id,
    user_id: user.id,
    name: parsed.data.name,
    size: item.size,
    mime_type: item.type || "application/octet-stream",
    storage_path: storagePath,
    folder_id: parsed.data.folderId || null,
  });
  if (rowError) {
    const { error: cleanupError } = await supabase.storage.from("drive").remove([storagePath]);
    if (cleanupError) return NextResponse.json({ error: `The file row could not be saved (${rowError.message}), and its uploaded object could not be cleaned up (${cleanupError.message}).` }, { status: 500 });
    const message = rowError.code === "23505" ? "A file or folder with that name already exists here. Choose a different name." : `File details could not be saved: ${rowError.message}`;
    return NextResponse.json({ error: message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
