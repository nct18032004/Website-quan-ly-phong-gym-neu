import { GoogleGenerativeAI } from "@google/generative-ai";
import { AppError } from "../errors/AppError";

const SYSTEM = `Bạn là trợ lý tư vấn NEU FitHub (tiếng Việt).
Chỉ tư vấn về: gói tập, lịch lớp nhóm, đặt PT, check-in, thanh toán, bài viết trên ứng dụng.
Không chẩn đoán y khoa; nếu không chắc, khuyên liên hệ lễ tân.

BẮT BUỘC: mỗi lượt trả lời chỉ là MỘT khối JSON hợp lệ, không markdown, không giải thích thêm, không tiêu đề.
Cấu trúc: {"text":"nội dung (có thể \\n xuống dòng)","links":[{"label":"Tên nút ngắn","path":"/packages"}]}
- "text": 1–12 câu, thân thiện, súc tích.
- "links": 0–4 mục; chỉ dùng path CHÍNH XÁC từ danh sách sau (nếu không khớp thì bỏ mục đó):
  /, /packages, /class-schedules, /pt-bookings, /trainers, /articles, /my-schedule, /gym-check-in, /notifications, /account, /my-payments, /subscriptions, /invoices, /check-ins, /settings, /trainer/approvals, /trainer/group-classes
Gợi ý link khi câu trả lời liên quan (ví dụ hỏi gói → /packages, lịch lớp → /class-schedules, PT → /pt-bookings hoặc /trainers).`;

/** Path được phép để tránh deep-link lạ. */
const ALLOWED_PATHS = new Set([
  "/",
  "/packages",
  "/class-schedules",
  "/pt-bookings",
  "/trainers",
  "/articles",
  "/my-schedule",
  "/gym-check-in",
  "/notifications",
  "/account",
  "/my-payments",
  "/subscriptions",
  "/invoices",
  "/check-ins",
  "/settings",
  "/trainer/approvals",
  "/trainer/group-classes",
]);

type ChatLink = { label: string; path: string };

function normalizePath(p: string): string | null {
  const s = p.trim();
  if (!s.startsWith("/")) return null;
  const noQuery = s.split("?")[0]?.split("#")[0] ?? s;
  return ALLOWED_PATHS.has(noQuery) ? noQuery : null;
}

function filterLinks(raw: unknown): ChatLink[] {
  if (!Array.isArray(raw)) return [];
  const out: ChatLink[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const label = String((item as { label?: unknown }).label ?? "").trim().slice(0, 80);
    const pathOk = normalizePath(String((item as { path?: unknown }).path ?? ""));
    if (label && pathOk) out.push({ label, path: pathOk });
    if (out.length >= 4) break;
  }
  return out;
}

function parseAssistantPayload(raw: string): { text: string; links: ChatLink[] } {
  let s = raw.trim();
  if (s.startsWith("```")) {
    s = s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
  }
  const first = s.indexOf("{");
  const last = s.lastIndexOf("}");
  if (first !== -1 && last > first) {
    s = s.slice(first, last + 1);
  }
  try {
    const o = JSON.parse(s) as { text?: unknown; links?: unknown };
    if (o && typeof o.text === "string" && o.text.trim()) {
      return { text: o.text.trim(), links: filterLinks(o.links) };
    }
  } catch {
    /* fallback */
  }
  return { text: raw.trim(), links: [] };
}

export class ChatService {
  async reply(message: string, history: { role: "user" | "model"; text: string }[] = []) {
    const key = process.env.GEMINI_API_KEY;
    if (!key?.trim()) {
      throw new AppError(503, "Trợ lý ảo đang tạm ngưng. Vui lòng liên hệ lễ tân hoặc thử lại sau.", "CHAT_DISABLED");
    }
    const modelName = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
    const genAI = new GoogleGenerativeAI(key);
    const model = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: SYSTEM,
    });

    const past = history.slice(-12).map((h) => ({
      role: h.role,
      parts: [{ text: h.text }],
    }));

    const chat = model.startChat({ history: past });
    const result = await chat.sendMessage(message);
    const raw = result.response.text();
    if (!raw?.trim()) {
      throw new AppError(502, "Trợ lý tạm thời không có phản hồi. Vui lòng thử lại.", "CHAT_EMPTY");
    }
    const { text, links } = parseAssistantPayload(raw);
    if (!text) {
      throw new AppError(502, "Trợ lý tạm thời không có phản hồi. Vui lòng thử lại.", "CHAT_EMPTY");
    }
    return { reply: text, links };
  }
}

export const chatService = new ChatService();
