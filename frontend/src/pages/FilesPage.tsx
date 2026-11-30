import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../components/Homepage/Header";
import Footer from "../components/Homepage/Footer";
import Modal from "../components/Modal";
import Toast, { ToastMessage } from "../components/Toast";
import Thumbnail from "../components/Files/Thumbnail";
import { UploadDropzone } from "../components/Files/UploadDropzone";
import { useAuthDialog } from "../auth/useAuthDialog";
import { ACCEPTED_UPLOAD_TYPES, api, checkUpload, errorMessage } from "../lib/api";
import type { FileInfo } from "../lib/types";
import trashCanIcon from "../assets/images/trash-can.svg";
import searchIcon from "../assets/images/search.svg";
import plusIcon from "../assets/images/plus.svg";

type SortKey = "lastModified" | "createdAt" | "filename";

interface UploadProgress {
  name: string;
  fraction: number;
}

const formatSize = (bytes: number | null) => {
  if (bytes == null) return null;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

const FilesPage = () => {
  const dialog = useAuthDialog();
  const pickerRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("lastModified");
  const [upload, setUpload] = useState<UploadProgress | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [pendingDelete, setPendingDelete] = useState<FileInfo | null>(null);
  const [editing, setEditing] = useState<{
    id: number;
    field: "filename" | "tag";
    value: string;
  } | null>(null);

  const loadFiles = useCallback(async () => {
    try {
      setFiles(await api.listFiles());
      setLoadError(null);
    } catch (err) {
      setLoadError(errorMessage(err, "Couldn't load your files."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  const clearToast = useCallback(() => setToast(null), []);

  const handleFiles = async (selected: File[]) => {
    for (const file of selected) {
      const problem = checkUpload(file);
      if (problem) {
        setToast({ kind: "error", text: `${file.name}: ${problem}` });
        continue;
      }
      setUpload({ name: file.name, fraction: 0 });
      try {
        const created = await api.uploadFile(file, (fraction) =>
          setUpload({ name: file.name, fraction }),
        );
        setFiles((prev) => [created, ...prev]);
        setToast({ kind: "success", text: `Uploaded ${created.filename}` });
      } catch (err) {
        setToast({ kind: "error", text: `${file.name}: ${errorMessage(err, "Upload failed.")}` });
      } finally {
        setUpload(null);
      }
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    try {
      await api.deleteFile(target.id);
      setFiles((prev) => prev.filter((f) => f.id !== target.id));
      setToast({ kind: "success", text: `Deleted ${target.filename}` });
    } catch (err) {
      setToast({ kind: "error", text: errorMessage(err, "Couldn't delete the file.") });
    }
  };

  const saveEdit = async () => {
    if (!editing) return;
    const { id, field, value } = editing;
    setEditing(null);
    const trimmed = value.trim();
    const current = files.find((f) => f.id === id);
    if (!current) return;
    if (field === "filename" && (!trimmed || trimmed === current.filename)) return;
    if (field === "tag" && (trimmed || null) === current.tag) return;
    try {
      const updated = await api.updateFile(
        id,
        field === "filename" ? { filename: trimmed } : { tag: trimmed || null },
      );
      setFiles((prev) => prev.map((f) => (f.id === id ? updated : f)));
    } catch (err) {
      setToast({ kind: "error", text: errorMessage(err, "Couldn't save the change.") });
    }
  };

  const tags = useMemo(
    () => Array.from(new Set(files.map((f) => f.tag).filter((t): t is string => !!t))).sort(),
    [files],
  );

  const visibleFiles = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = files.filter(
      (f) =>
        (!query || f.filename.toLowerCase().includes(query)) && (!tagFilter || f.tag === tagFilter),
    );
    return filtered.sort((a, b) =>
      sortKey === "filename"
        ? a.filename.localeCompare(b.filename)
        : new Date(b[sortKey]).getTime() - new Date(a[sortKey]).getTime(),
    );
  }, [files, search, tagFilter, sortKey]);

  let body;
  if (loading) {
    body = (
      <p className="flex flex-1 items-center justify-center text-gray-500">Loading your files…</p>
    );
  } else if (loadError) {
    body = (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-gray-600">
        <p role="alert">{loadError}</p>
        <button
          type="button"
          className="rounded-md bg-[#FF903D] px-4 py-2 text-white"
          onClick={loadFiles}
        >
          Try again
        </button>
      </div>
    );
  } else if (files.length === 0) {
    // Branch on the full list, not the filtered one, so a search with no matches
    // never hides the search box.
    body = <UploadDropzone variant="large" onFiles={handleFiles} />;
  } else {
    body = (
      <UploadDropzone variant="wrap" onFiles={handleFiles}>
        <div className="flex flex-1 flex-col px-4 py-10 md:px-12 lg:px-36">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex h-[35px] w-full rounded-lg bg-[#F4F4F4] md:w-1/2">
              <img src={searchIcon} alt="" className="absolute left-[15px] top-[12px] w-[12px]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search files"
                aria-label="Search files"
                className="w-full bg-transparent pl-[40px] pr-3 text-[#333333] outline-none"
              />
            </div>
            <div className="flex items-center gap-3 text-sm text-[#5A5959]">
              <label className="flex items-center gap-2">
                Sort by
                <select
                  value={sortKey}
                  onChange={(e) => setSortKey(e.target.value as SortKey)}
                  className="rounded-md bg-[#F4F4F4] px-2 py-1"
                >
                  <option value="lastModified">Last modified</option>
                  <option value="createdAt">Date added</option>
                  <option value="filename">Name</option>
                </select>
              </label>
              <button
                type="button"
                onClick={() => pickerRef.current?.click()}
                aria-label="Upload a file"
                title="Upload a file"
                className="rounded-full p-2 hover:bg-[#FFE7D4]"
              >
                <img src={plusIcon} alt="" className="w-[20px]" />
              </button>
              <input
                ref={pickerRef}
                type="file"
                multiple
                accept={ACCEPTED_UPLOAD_TYPES}
                className="hidden"
                data-testid="file-input"
                onChange={(e) => {
                  const selected = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  if (selected.length) handleFiles(selected);
                }}
              />
            </div>
          </div>

          {tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2 text-sm" aria-label="Filter by tag">
              {[null, ...tags].map((tag) => (
                <button
                  key={tag ?? "__all"}
                  type="button"
                  aria-pressed={tagFilter === tag}
                  onClick={() => setTagFilter(tag)}
                  className={`rounded-2xl px-3 py-1 ${tagFilter === tag ? "bg-[#F8968E] text-white" : "bg-[#F4F4F4] text-[#5A5959]"}`}
                >
                  {tag ? `#${tag}` : "All"}
                </button>
              ))}
            </div>
          )}

          {visibleFiles.length === 0 ? (
            <p className="py-10 text-center text-gray-500">No files match your search.</p>
          ) : (
            <ul className="flex w-full flex-col gap-2 py-6">
              {visibleFiles.map((file) => {
                const isEditingName = editing?.id === file.id && editing.field === "filename";
                const isEditingTag = editing?.id === file.id && editing.field === "tag";
                const details = [
                  file.pageCount != null
                    ? `${file.pageCount} page${file.pageCount === 1 ? "" : "s"}`
                    : null,
                  formatSize(file.sizeBytes),
                  `Modified ${formatDate(file.lastModified)}`,
                ].filter(Boolean);
                return (
                  <li
                    key={file.id}
                    className="group flex w-full items-center gap-4 rounded-md bg-[#F4F4F4] px-4 py-3 shadow-sm"
                  >
                    <Thumbnail fileId={file.id} version={file.lastModified} />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      {isEditingName ? (
                        <input
                          autoFocus
                          aria-label="File name"
                          value={editing.value}
                          maxLength={255}
                          onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                          onBlur={saveEdit}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") saveEdit();
                            if (e.key === "Escape") setEditing(null);
                          }}
                          className="rounded border border-gray-300 px-2 py-1"
                        />
                      ) : (
                        <Link
                          to={`/edit/${file.id}`}
                          className="truncate text-left hover:underline"
                        >
                          {file.filename}
                        </Link>
                      )}
                      <div className="flex flex-wrap items-center gap-x-3 text-xs text-[#5A5959]">
                        <span>{details.join(" · ")}</span>
                        {isEditingTag ? (
                          <input
                            autoFocus
                            aria-label="Tag"
                            placeholder="tag"
                            value={editing.value}
                            maxLength={50}
                            onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                            onBlur={saveEdit}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") saveEdit();
                              if (e.key === "Escape") setEditing(null);
                            }}
                            className="w-28 rounded border border-gray-300 px-1"
                          />
                        ) : file.tag ? (
                          <span className="rounded-2xl bg-[#F8968E] px-2 text-white">
                            #{file.tag}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-[#5A5959]">
                      <button
                        type="button"
                        className="rounded px-2 py-1 hover:bg-[#FFE7D4]"
                        onClick={() =>
                          setEditing({ id: file.id, field: "filename", value: file.filename })
                        }
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        className="rounded px-2 py-1 hover:bg-[#FFE7D4]"
                        onClick={() =>
                          setEditing({ id: file.id, field: "tag", value: file.tag ?? "" })
                        }
                      >
                        {file.tag ? "Edit tag" : "Add tag"}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${file.filename}`}
                        title="Delete"
                        className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-red-200"
                        onClick={() => setPendingDelete(file)}
                      >
                        <img src={trashCanIcon} alt="" className="w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </UploadDropzone>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col font-sserif">
      <div className="border-[1px] border-gray-100">
        <Header
          onLoginClick={() => dialog.open("login")}
          onSignUpClick={() => dialog.open("createAccount")}
        />
      </div>
      <main className="flex flex-1 flex-col">{body}</main>

      {upload && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-40 w-80 -translate-x-1/2 rounded-lg bg-white p-3 text-sm shadow-lg"
        >
          <p className="mb-2 truncate">
            {upload.fraction < 1 ? "Uploading" : "Processing"} {upload.name}…
          </p>
          <div className="h-2 w-full overflow-hidden rounded bg-gray-200">
            <div
              className="h-full bg-[#FF903D] transition-all"
              style={{ width: `${Math.round(upload.fraction * 100)}%` }}
            />
          </div>
        </div>
      )}

      {pendingDelete && (
        <Modal title="Delete file?" onClose={() => setPendingDelete(null)}>
          <p className="mb-6 text-sm text-gray-600">
            “{pendingDelete.filename}” and all its highlights will be deleted. This can’t be undone.
          </p>
          <div className="flex justify-end gap-3 text-sm">
            <button
              type="button"
              className="rounded-md bg-gray-300 px-6 py-2 text-gray-700 hover:bg-gray-400"
              onClick={() => setPendingDelete(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="rounded-md bg-red-500 px-6 py-2 text-white hover:bg-red-600"
              onClick={confirmDelete}
            >
              Delete
            </button>
          </div>
        </Modal>
      )}

      <Toast message={toast} onDone={clearToast} duration={4000} />
      {dialog.element}
      <Footer />
    </div>
  );
};

export default FilesPage;
