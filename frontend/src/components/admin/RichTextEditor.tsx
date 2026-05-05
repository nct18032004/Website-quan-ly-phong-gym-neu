import { App } from "antd";
import { useCallback, useMemo, useRef } from "react";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";

export type RichTextEditorProps = {
  value?: string;
  onChange?: (html: string) => void;
  placeholder?: string;
  /** Chiều cao tối thiểu vùng soạn (px) */
  minHeight?: number;
  /** Giới hạn kích thước ảnh chèn (bytes) */
  imageMaxBytes?: number;
  className?: string;
};

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Soạn thảo…",
  minHeight = 260,
  imageMaxBytes = 4 * 1024 * 1024,
  className = "",
}: RichTextEditorProps) {
  const { message } = App.useApp();
  const quillRef = useRef<ReactQuill>(null);

  const imageHandler = useCallback(() => {
    const input = document.createElement("input");
    input.setAttribute("type", "file");
    input.setAttribute("accept", "image/png,image/jpeg,image/jpg,image/webp,image/gif");
    input.click();
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        message.warning("Chỉ chấp nhận file ảnh");
        return;
      }
      if (file.size > imageMaxBytes) {
        message.error(`Ảnh tối đa ${Math.round(imageMaxBytes / (1024 * 1024))}MB`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result ?? "");
        if (!dataUrl) return;
        const quill = quillRef.current?.getEditor();
        if (!quill) return;
        const range = quill.getSelection(true);
        const index = range ? range.index : Math.max(0, quill.getLength() - 1);
        quill.insertEmbed(index, "image", dataUrl, "user");
        quill.setSelection(index + 1, 0);
      };
      reader.readAsDataURL(file);
    };
  }, [imageMaxBytes, message]);

  const modules = useMemo(
    () => ({
      toolbar: {
        container: [
          [{ header: [1, 2, 3, false] }],
          ["bold", "italic", "underline", "strike"],
          [{ color: [] }, { background: [] }],
          [{ list: "ordered" }, { list: "bullet" }],
          [{ indent: "-1" }, { indent: "+1" }],
          ["blockquote", "code-block"],
          ["link", "image"],
          ["clean"],
        ],
        handlers: {
          image: imageHandler,
        },
      },
    }),
    [imageHandler]
  );

  const formats = [
    "header",
    "bold",
    "italic",
    "underline",
    "strike",
    "color",
    "background",
    "list",
    "bullet",
    "indent",
    "blockquote",
    "code-block",
    "link",
    "image",
  ];

  return (
    <div className={`rich-quill-wrap rounded-lg border border-slate-200 bg-white ${className}`.trim()}>
      <style>{`
        .rich-quill-wrap .ql-container { min-height: ${minHeight}px; font-size: 14px; }
        .rich-quill-wrap .ql-editor { min-height: ${minHeight}px; }
        .rich-quill-wrap .ql-toolbar { border-top-left-radius: 0.5rem; border-top-right-radius: 0.5rem; flex-wrap: wrap; }
        .rich-quill-wrap .ql-container { border-bottom-left-radius: 0.5rem; border-bottom-right-radius: 0.5rem; }
        .rich-quill-wrap .ql-editor img { max-width: 100%; height: auto; border-radius: 0.375rem; }
      `}</style>
      <ReactQuill
        ref={quillRef}
        theme="snow"
        value={value ?? ""}
        onChange={(html) => onChange?.(html)}
        modules={modules}
        formats={formats}
        placeholder={placeholder}
      />
    </div>
  );
}
