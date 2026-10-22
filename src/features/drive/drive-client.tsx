"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FileText, Folder, FolderPlus, Search, UploadCloud } from "lucide-react";
import type { Database } from "@/types/database";
import { logout } from "@/features/auth/actions";
import { MAX_DRIVE_BYTES, MAX_FILE_BYTES } from "./limits";
import { createFolderAction, deleteFolderAction, moveFileAction, renameFolderAction } from "@/features/folders/actions";
import { deleteFileAction, renameFileAction } from "@/features/files/actions";

type FileRow = Database["public"]["Tables"]["files"]["Row"];
type FolderRow = Database["public"]["Tables"]["folders"]["Row"];
type ListedFile = FileRow & { folderPath: string };
type ListedFolder = FolderRow & { folderPath: string };
type Breadcrumb = { id: string | null; name: string };
type UploadItem = { id: string; name: string; percent: number; error: string | null; done: boolean };

type Props = {
  email: string;
  currentFolderId: string | null;
  currentFolderName: string;
  breadcrumbs: Breadcrumb[];
  folders: ListedFolder[];
  moveOptions: FolderRow[];
  files: ListedFile[];
  search: string;
  error: string | null;
  usage: number;
  usageAvailable: boolean;
};

function formatBytes(value: number) {
  if (value < 1024) return `${value} B`;
  const units = ["KB", "MB", "GB"];
  let size = value / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size.toFixed(size >= 10 ? 0 : 1)} ${units[unit]}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

function UploadQueue({ folderId, usage }: { folderId: string | null; usage: number }) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function uploadSelection(selection: FileList | null) {
    if (!selection?.length) return;
    const picked = Array.from(selection);
    if (inputRef.current) inputRef.current.value = "";
    const total = picked.reduce((sum, file) => sum + file.size, 0);
    const newItems = picked.map((file) => ({ id: crypto.randomUUID(), name: file.name, percent: 0, error: null, done: false }));
    setItems((current) => [...newItems, ...current].slice(0, 12));

    const tooLarge = picked.map((file) => file.size > MAX_FILE_BYTES);
    const wouldOverfill = usage + total > MAX_DRIVE_BYTES;
    for (let index = 0; index < picked.length; index += 1) {
      const file = picked[index];
      const item = newItems[index];
      if (tooLarge[index]) {
        setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, error: "Each file must be 50 MB or smaller." } : entry));
        continue;
      }
      if (wouldOverfill) {
        setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, error: "These files exceed your remaining 500 MB drive space. Choose fewer or smaller files." } : entry));
        continue;
      }

      const body = new FormData();
      body.set("file", file);
      body.set("name", file.name);
      body.set("folderId", folderId ?? "");
      await new Promise<void>((resolve) => {
        const request = new XMLHttpRequest();
        request.open("POST", "/api/upload");
        request.upload.addEventListener("progress", (event) => {
          if (event.lengthComputable) {
            const percent = Math.round((event.loaded / event.total) * 100);
            setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, percent } : entry));
          }
        });
        request.addEventListener("load", () => {
          let error = "The server could not save this file. Try again.";
          try {
            const response: unknown = JSON.parse(request.responseText);
            if (typeof response === "object" && response !== null && "error" in response && typeof response.error === "string") error = response.error;
          } catch {
            error = "The server returned an unreadable upload response. Try again.";
          }
          if (request.status >= 200 && request.status < 300) {
            setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, percent: 100, done: true } : entry));
          } else {
            setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, error } : entry));
          }
          resolve();
        });
        request.addEventListener("error", () => {
          setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, error: "The upload connection was interrupted. Try again." } : entry));
          resolve();
        });
        request.send(body);
      });
    }
    router.refresh();
  }

  return (
    <div>
      <div className="upload-box">
        <span className="upload-icon"><UploadCloud size={17} /></span>
        <div className="upload-copy"><strong>Drop files into your drive</strong><p>Up to 50 MB each · 500 MB total storage</p></div>
        <label className="button soft upload-button">Choose files<input ref={inputRef} type="file" multiple aria-label="Choose files to upload" onChange={(event) => void uploadSelection(event.currentTarget.files)} /></label>
      </div>
      {items.length > 0 && <div className="upload-list" aria-live="polite">{items.map((item) => (
        <div className="upload-item" key={item.id}>
          <div className="upload-item-head"><span>{item.name}</span><span className={`upload-status${item.error ? " failed" : ""}`}>{item.error ?? (item.done ? "Uploaded" : `${item.percent}%`)}</span></div>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${item.error ? 100 : item.percent}%`, background: item.error ? "var(--red)" : undefined }} /></div>
        </div>
      ))}</div>}
    </div>
  );
}

export function DriveClient(props: Props) {
  const {
    email, currentFolderId, currentFolderName, breadcrumbs, folders, moveOptions,
    files, search, error, usage, usageAvailable,
  } = props;
  const used = Math.max(0, usage);
  const ratio = Math.min(100, (used / MAX_DRIVE_BYTES) * 100);
  const initials = email.slice(0, 1).toUpperCase();
  const shownHeading = search ? `Search results` : currentFolderName;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/drive"><span className="brand-mark">M</span> MiniDrive</Link>
        <p className="side-label">YOUR SPACE</p>
        <Link className="side-link active" href="/drive"><Folder size={15} /> My drive</Link>
        <div className="storage-box">
          <div className="storage-head"><span>Storage</span><span>{Math.round(ratio)}%</span></div>
          <p className="storage-sub">{usageAvailable ? `${formatBytes(used)} of 500 MB used` : "Storage usage is unavailable"}</p>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${ratio}%` }} /></div>
        </div>
          <div className="user-footer">
          <span className="avatar">{initials}</span>
          <div className="user-copy"><strong>Your account</strong><span>{email}</span></div>
          <form action={logout}><button className="logout" type="submit" aria-label="Sign out">↗</button></form>
        </div>
      </aside>

      <main className="main-panel">
        <div className="content-wrap">
          <div className="mobile-top">
            <Link className="brand" href="/drive"><span className="brand-mark">M</span> MiniDrive</Link>
            <form action={logout}><button type="submit">Sign out</button></form>
          </div>
          <div className="topline">
            <nav className="crumbs" aria-label="Breadcrumbs">
              <Link href="/drive">My drive</Link>
              {breadcrumbs.map((crumb) => <span className="crumb-sep" key={crumb.id ?? "root"}>/</span>)}
              {breadcrumbs.map((crumb) => <Link href={crumb.id ? `/drive/${crumb.id}` : "/drive"} key={`link-${crumb.id ?? "root"}`}>{crumb.name}</Link>)}
            </nav>
            <span className="top-note">Private by design</span>
          </div>

          <div className="page-heading">
            <div><h1>{shownHeading}</h1><p>{search ? `Files and folders matching “${search}”` : "Everything you keep, close at hand."}</p></div>
            <span className="heading-mark"><Folder size={20} /></span>
          </div>

          <div className="toolbar">
            <form className="search-form" action="/drive" role="search">
              <Search size={15} /><input className="toolbar-input" type="search" name="q" defaultValue={search} placeholder="Search your whole drive" aria-label="Search your whole drive" />
            </form>
            {!search && <form action={createFolderAction} className="folder-create">
              <input name="name" type="text" placeholder="New folder name" maxLength={255} aria-label="New folder name" required />
              <input type="hidden" name="parentFolderId" value={currentFolderId ?? ""} />
              <button className="button primary" type="submit"><FolderPlus size={14} /> New folder</button>
            </form>}
          </div>

          {error && <div className="error-panel" role="alert">{error}</div>}
          <section className="section-card" aria-labelledby="folders-title">
            <div className="section-title"><h2 id="folders-title">Folders</h2><span>{folders.length} {folders.length === 1 ? "folder" : "folders"}</span></div>
            {folders.length === 0 ? <div className="empty-state"><span className="empty-orb"><Folder size={18} /></span><strong>{search ? "No matching folders" : "No folders here yet"}</strong><p>{search ? "Try another name or a shorter search." : "Create a folder to give your files a little order."}</p></div> : <>
              <div className="list-head"><span>Name</span><span>Kind</span><span>Updated</span><span></span></div>
              {folders.map((folder) => <div className="list-row" key={folder.id}>
                <div className="name-cell"><span className="item-icon"><Folder size={15} /></span><div className="item-name"><Link href={`/drive/${folder.id}`}>{folder.name}</Link>{search && <small className="path-pill">{folder.folderPath || "My drive"}</small>}</div></div>
                <span className="cell-muted">Folder</span><span className="cell-muted cell-date">{formatDate(folder.updated_at)}</span>
                <div className="row-actions">
                  <form action={renameFolderAction} className="inline-form"><input type="hidden" name="id" value={folder.id} /><input type="hidden" name="currentFolderId" value={currentFolderId ?? ""} /><input className="row-input" name="name" type="text" defaultValue={folder.name} aria-label={`Rename ${folder.name}`} maxLength={255} required /><button className="button ghost small" type="submit">Rename</button></form>
                  <form action={deleteFolderAction} onSubmit={(event) => { if (!window.confirm(`Delete “${folder.name}” and everything inside it?`)) event.preventDefault(); }}><input type="hidden" name="id" value={folder.id} /><input type="hidden" name="currentFolderId" value={currentFolderId ?? ""} /><button className="button danger small" type="submit">Delete</button></form>
                </div>
              </div>)}
            </>}
          </section>

          <section className="section-card" aria-labelledby="files-title">
            <div className="section-title"><h2 id="files-title">Files</h2><span>{files.length} {files.length === 1 ? "file" : "files"}</span></div>
            {files.length === 0 ? <div className="empty-state"><span className="empty-orb"><FileText size={18} /></span><strong>{search ? "No matching files" : "Your files will live here"}</strong><p>{search ? "Try another name or a shorter search." : "Upload a file to see it appear in your drive."}</p></div> : <>
              <div className="list-head"><span>Name</span><span>Size</span><span>Uploaded</span><span></span></div>
              {files.map((file) => <div className="list-row" key={file.id}>
                <div className="name-cell"><span className="item-icon file"><FileText size={15} /></span><div className="item-name"><a href={`/api/download/${file.id}`}>{file.name}</a><small>{file.mime_type}{search ? ` · ${file.folderPath || "My drive"}` : ""}</small></div></div>
                <span className="cell-muted cell-size">{formatBytes(file.size)}</span><span className="cell-muted cell-date">{formatDate(file.created_at)}</span>
                <div className="row-actions">
                  <form action={renameFileAction} className="inline-form"><input type="hidden" name="id" value={file.id} /><input type="hidden" name="currentFolderId" value={currentFolderId ?? ""} /><input className="row-input" name="name" type="text" defaultValue={file.name} aria-label={`Rename ${file.name}`} maxLength={255} required /><button className="button ghost small" type="submit">Rename</button></form>
                  {!search && <form action={moveFileAction} className="inline-form"><input type="hidden" name="id" value={file.id} /><input type="hidden" name="currentFolderId" value={currentFolderId ?? ""} /><select className="move-select" name="targetFolderId" defaultValue={file.folder_id ?? ""} aria-label={`Move ${file.name}`}><option value="">My drive</option>{moveOptions.map((folder) => <option value={folder.id} key={folder.id}>{folder.name}</option>)}</select><button className="button soft small" type="submit">Move</button></form>}
                  <form action={deleteFileAction} onSubmit={(event) => { if (!window.confirm(`Delete “${file.name}” permanently?`)) event.preventDefault(); }}><input type="hidden" name="id" value={file.id} /><input type="hidden" name="currentFolderId" value={currentFolderId ?? ""} /><button className="button danger small" type="submit">Delete</button></form>
                </div>
              </div>)}
            </>}
          </section>

          {!search && <UploadQueue folderId={currentFolderId} usage={used} />}
        </div>
      </main>
    </div>
  );
}
