/** Gỡ thẻ HTML để hiển thị đoạn trích (danh sách, thẻ). */
export function stripHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Giảm rủi ro XSS khi render nội dung từ editor (tin tưởng admin). */
export function sanitizeRichHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
    .replace(/\son\w+\s*=/gi, " data-removed=");
}

/** Nội dung Quill rỗng thường là `<p><br></p>`. */
export function isEmptyRichText(html: string): boolean {
  const t = html
    .replace(/<[^>]+>/g, "")
    .replace(/\u00a0|&nbsp;/gi, " ")
    .trim();
  return t.length < 2;
}
