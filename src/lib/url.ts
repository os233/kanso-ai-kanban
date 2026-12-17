/** 把用户填写的 Base URL 规范化：去掉首尾空白与末尾斜杠，并容错地移除误填的 /chat/completions。 */
export function normalizeBaseUrl(raw: string): string {
  let value = raw.trim();
  if (!value) return "";
  value = value.replace(/\/+$/, "");
  value = value.replace(/\/chat\/completions$/i, "");
  value = value.replace(/\/+$/, "");
  return value;
}

export function isValidHttpUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/** 是否为本地模型服务（允许不填 API Key）。 */
export function isLocalBaseUrl(raw: string): boolean {
  try {
    const url = new URL(normalizeBaseUrl(raw));
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.endsWith(".local")
    );
  } catch {
    return false;
  }
}

export function hasUsableAIConfig(settings: {
  baseUrl: string;
  apiKey: string;
  model: string;
}): boolean {
  const baseUrl = normalizeBaseUrl(settings.baseUrl);
  if (!isValidHttpUrl(baseUrl) || !settings.model.trim()) return false;
  return Boolean(settings.apiKey.trim()) || isLocalBaseUrl(baseUrl);
}
