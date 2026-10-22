# MiniDrive

MiniDrive is a private cloud drive for organizing folders and files. It uses Next.js App Router, TypeScript, Tailwind CSS, Supabase Auth, Postgres, and a private Supabase Storage bucket.

## Setup

1. Install the pinned dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_SITE_URL`. The project URL and publishable key are client credentials; the app does not use a service role key.
3. Apply the SQL files in `supabase/migrations/` in timestamp order for a new Supabase project. They create the profiles, folders, files, private `drive` bucket, policies, indexes, usage function, and folder cycle guard.
4. In Supabase Auth URL Configuration, set the Site URL to your local app URL and add `http://localhost:3000/auth/callback` to the redirect URL allow list.
5. Start the app with `npm run dev`.

The connected Supabase project already had the first eight MiniDrive migrations applied. The MCP exposes their names and versions but not their SQL bodies or a migration-pull action. The local migration files for that pre-existing schema were reconstructed from the live schema inspection; the final four migration files match the changes applied through the MCP during this task.

## RLS model

Every profile, folder, and file row is scoped to the authenticated user. Folder and file writes also require any parent folder to belong to that user, backed by composite foreign keys. Storage objects live at `{user_id}/{file_id}` in the private `drive` bucket, and Storage policies compare the first path component to `auth.uid()`. Downloads are issued as 60-second signed URLs only after the server confirms the file row belongs to the signed-in user. Folder deletion removes its descendant storage objects before cascading the database rows.

## Limits and behavior

- The drive quota is 500 MB per user and the maximum file size is 50 MB. The browser checks both limits before upload; the bucket enforces the per-file limit too.
- Names are unique without regard to case within a folder. Conflicts are reported instead of auto-renamed.
- Search covers all folders and files in the signed-in user's drive and displays each result's parent path.
- Email confirmation is supported through `/auth/callback`. The connected MCP does not expose the project's email confirmation toggle, so its current value could not be read here.
- Drag and drop, grid view, sorting, and dark mode are deferred. Folder deletion can remove many objects but Storage removals are not transactional with Postgres; if a removal fails, the folder rows are left in place.
- No screenshots are included because none were captured from a running app.

## Vercel deployment

Set these environment variables in the Vercel project for every deployment environment:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_SITE_URL` (the deployed site origin, such as `https://your-domain.example`)

In Supabase Auth URL Configuration, set the Site URL to the production origin and add `https://your-domain.example/auth/callback` to the redirect URL allow list. Keep the local callback URL in the allow list for development. Do not add a service role key to Vercel for this app.
