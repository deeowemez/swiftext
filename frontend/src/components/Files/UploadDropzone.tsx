import { DragEvent, ReactNode, useRef, useState } from "react";
import { ACCEPTED_UPLOAD_TYPES } from "../../lib/api";
import uploadIcon from "../../assets/images/upload-2.svg";

interface UploadDropzoneProps {
  onFiles: (files: File[]) => void;
  children?: ReactNode;
  // "large" is the empty-state drop area; "wrap" turns its children into a drop target.
  variant: "large" | "wrap";
}

export const UploadDropzone = ({ onFiles, children, variant }: UploadDropzoneProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer?.files ?? []);
    if (files.length) onFiles(files);
  };

  const dropProps = {
    onDrop,
    onDragOver: (event: DragEvent) => {
      event.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
  };

  const input = (
    <input
      ref={inputRef}
      type="file"
      multiple
      accept={ACCEPTED_UPLOAD_TYPES}
      className="hidden"
      data-testid="file-input"
      onChange={(event) => {
        const files = Array.from(event.target.files ?? []);
        event.target.value = "";
        if (files.length) onFiles(files);
      }}
    />
  );

  if (variant === "wrap") {
    return (
      <div
        {...dropProps}
        className={`relative ${dragging ? "rounded-lg ring-2 ring-[#FF903D]" : ""}`}
      >
        {children}
      </div>
    );
  }

  return (
    <div {...dropProps} className="flex flex-grow items-center justify-center p-4">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className={`m-4 flex w-full max-w-3xl flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-6 py-24 font-sserif text-gray-500 hover:border-gray-400 hover:text-gray-600 md:py-40 ${dragging ? "border-[#FF903D] bg-[#FFF9F5]" : "border-gray-300"}`}
      >
        <img src={uploadIcon} alt="" />
        <span>Upload a PDF or Word file</span>
        <span className="text-xs">Click or drop a file here · up to 10 MB</span>
      </button>
      {input}
    </div>
  );
};
