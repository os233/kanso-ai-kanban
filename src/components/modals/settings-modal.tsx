"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Loader2,
  PlugZap,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useState, type FormEvent } from "react";

import { Modal, ModalCloseButton } from "@/components/ui/modal";
import {
  getErrorMessage,
  saveSettings,
  testAIConnection,
} from "@/lib/client-api";
import { AI_PRESETS } from "@/lib/constants";
import type { AISettings } from "@/lib/types";
import {
  btnGhost,
  btnPrimary,
  btnSecondary,
  cn,
  inputClass,
  labelClass,
} from "@/lib/ui";
import {
  hasUsableAIConfig,
  isLocalBaseUrl,
  isValidHttpUrl,
  normalizeBaseUrl,
} from "@/lib/url";

interface SettingsModalProps {
  settings: AISettings;
  onClose: () => void;
  onSaved: (settings: AISettings) => void;
}

type TestState =
  | { status: "idle" }
  | { status: "testing" }
  | { status: "success"; latencyMs: number; reply: string }
  | { status: "error"; message: string };

function validateDraft(draft: AISettings): string | null {
  const baseUrl = normalizeBaseUrl(draft.baseUrl);
  if (!baseUrl) return "请填写 API Base URL。";
  if (!isValidHttpUrl(baseUrl)) {
    return "API Base URL 格式不正确，需要以 http:// 或 https:// 开头，例如 https://api.deepseek.com。";
  }
  if (!draft.model.trim()) return "请填写模型名称（Model Name）。";
  if (!draft.apiKey.trim() && !isLocalBaseUrl(baseUrl)) {
    return "请填写 API Key（Ollama 等本地模型可留空，云端服务必须填写）。";
  }
  return null;
}

function formatLatency(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms} ms`;
}

/** AI 配置弹窗：Base URL / API Key / Model，本地 SQLite 持久化，支持未保存前测试连接。 */
export function SettingsModal({ settings, onClose, onSaved }: SettingsModalProps) {
  const [draft, setDraft] = useState<AISettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [test, setTest] = useState<TestState>({ status: "idle" });
  const [formError, setFormError] = useState<string | null>(null);

  const busy = testing || saving;

  const updateField = (field: keyof AISettings, value: string) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setFormError(null);
    setTest((prev) => (prev.status === "idle" ? prev : { status: "idle" }));
  };

  const applyPreset = (preset: (typeof AI_PRESETS)[number]) => {
    if (busy) return;
    setDraft((prev) => ({ ...prev, baseUrl: preset.baseUrl, model: preset.model }));
    setFormError(null);
    setTest({ status: "idle" });
  };

  const handleTest = async () => {
    if (busy) return;
    setFormError(null);
    const invalid = validateDraft(draft);
    if (invalid) {
      setFormError(invalid);
      setTest({ status: "idle" });
      return;
    }

    setTesting(true);
    setTest({ status: "testing" });
    try {
      const result = await testAIConnection({
        baseUrl: normalizeBaseUrl(draft.baseUrl),
        apiKey: draft.apiKey.trim(),
        model: draft.model.trim(),
      });
      setTest({ status: "success", latencyMs: result.latencyMs, reply: result.reply });
    } catch (error) {
      setTest({ status: "error", message: getErrorMessage(error) });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setFormError(null);
    const invalid = validateDraft(draft);
    if (invalid) {
      setFormError(invalid);
      return;
    }

    setSaving(true);
    try {
      const { settings: saved } = await saveSettings({
        baseUrl: normalizeBaseUrl(draft.baseUrl),
        apiKey: draft.apiKey.trim(),
        model: draft.model.trim(),
      });
      onSaved(saved);
      onClose();
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const localMode = isLocalBaseUrl(draft.baseUrl);
  const activePreset = AI_PRESETS.find(
    (preset) =>
      normalizeBaseUrl(preset.baseUrl) === normalizeBaseUrl(draft.baseUrl) &&
      draft.model.trim() === preset.model,
  );
  const configured = hasUsableAIConfig(draft);

  return (
    <Modal
      labelledBy="settings-title"
      className="max-w-lg"
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <form onSubmit={handleSave} className="flex max-h-[90dvh] flex-col" noValidate>
        <header className="flex shrink-0 items-start gap-3 border-b border-line px-5 py-4 sm:px-6">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-accent-strong">
            <Sparkles size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 id="settings-title" className="text-[15px] font-semibold tracking-tight text-ink">
                AI 服务设置
              </h2>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium leading-none",
                  configured ? "bg-success/12 text-success" : "bg-warning/12 text-warning",
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", configured ? "bg-success" : "bg-warning")} />
                {configured ? "配置可用" : "尚未配置完整"}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              接入任意兼容 OpenAI Chat Completions 的服务：DeepSeek、OpenAI 或本地模型。
            </p>
          </div>
          <ModalCloseButton onClick={onClose} disabled={saving} />
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          <div>
            <p className={labelClass}>快速填充</p>
            <div className="flex flex-wrap gap-1.5">
              {AI_PRESETS.map((preset) => {
                const active = activePreset?.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={busy}
                    onClick={() => applyPreset(preset)}
                    className={cn(
                      "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition duration-150 disabled:opacity-50",
                      active
                        ? "border-accent/45 bg-accent-soft text-accent-strong"
                        : "border-line bg-inset/60 text-muted hover:border-line-strong hover:text-ink",
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-faint">
              {activePreset
                ? `${activePreset.hint}。点击只会填充 Base URL 与模型名称，不会改动你的 API Key。`
                : "点击预设只会填充 Base URL 与模型名称，不会改动你的 API Key；所有字段仍可手动修改。"}
            </p>
          </div>

          <div>
            <label htmlFor="ai-base-url" className={labelClass}>
              API Base URL <span className="text-danger">*</span>
            </label>
            <div className="relative">
              <Link2
                size={14}
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
              />
              <input
                id="ai-base-url"
                type="url"
                inputMode="url"
                value={draft.baseUrl}
                onChange={(event) => updateField("baseUrl", event.target.value)}
                disabled={busy}
                placeholder="https://api.deepseek.com"
                autoComplete="off"
                spellCheck={false}
                className={cn(inputClass, "pl-9 font-mono text-[12.5px]")}
              />
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-faint">
              OpenAI SDK 使用的 baseURL。OpenAI 官方通常需要带 <code className="font-mono text-muted">/v1</code>；DeepSeek 可直接填{" "}
              <code className="font-mono text-muted">https://api.deepseek.com</code>。
            </p>
          </div>

          <div>
            <label htmlFor="ai-api-key" className={labelClass}>
              API Key {localMode ? <span className="font-normal text-faint">· 本地服务可留空</span> : <span className="text-danger">*</span>}
            </label>
            <div className="relative">
              <KeyRound
                size={14}
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
              />
              <input
                id="ai-api-key"
                type={showKey ? "text" : "password"}
                value={draft.apiKey}
                onChange={(event) => updateField("apiKey", event.target.value)}
                disabled={busy}
                placeholder={localMode ? "本地模型可留空，或填写任意占位符" : "sk-…"}
                autoComplete="new-password"
                spellCheck={false}
                className={cn(inputClass, "pl-9 pr-10 font-mono text-[12.5px]")}
              />
              <button
                type="button"
                aria-label={showKey ? "隐藏 API Key" : "显示 API Key"}
                onClick={() => setShowKey((prev) => !prev)}
                disabled={busy}
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-faint transition hover:bg-raised hover:text-ink disabled:opacity-40"
              >
                {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-faint">
              {localMode
                ? "检测到本地地址（localhost / 127.0.0.1），API Key 可以留空，请求时会自动使用占位 Key。"
                : "请填写对应服务商控制台创建的 API Key，注意不要多复制空格。"}
            </p>
          </div>

          <div>
            <label htmlFor="ai-model" className={labelClass}>
              Model Name <span className="text-danger">*</span>
            </label>
            <div className="relative">
              <Cpu
                size={14}
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
              />
              <input
                id="ai-model"
                type="text"
                value={draft.model}
                onChange={(event) => updateField("model", event.target.value)}
                disabled={busy}
                placeholder="deepseek-chat"
                autoComplete="off"
                spellCheck={false}
                className={cn(inputClass, "pl-9 font-mono text-[12.5px]")}
              />
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-faint">
              例如 <code className="font-mono text-muted">deepseek-chat</code>、
              <code className="font-mono text-muted">gpt-4o-mini</code>，本地 Ollama 可填{" "}
              <code className="font-mono text-muted">qwen2.5:7b</code>。
            </p>
          </div>

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-3 text-xs leading-relaxed text-danger"
            >
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <span className="break-words">{formError}</span>
            </div>
          )}

          {test.status === "success" && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-success/25 bg-success-soft px-3.5 py-3"
            >
              <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-success" />
              <div className="min-w-0 text-xs leading-relaxed">
                <p className="font-medium text-success">
                  连接成功 <span className="font-normal text-success/80">· 延迟 {formatLatency(test.latencyMs)}</span>
                </p>
                <p className="mt-1 break-words text-muted">
                  模型回复：<span className="text-ink">{test.reply}</span>
                </p>
              </div>
            </div>
          )}

          {test.status === "error" && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-3 text-xs leading-relaxed text-danger"
            >
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="font-medium">连接测试失败</p>
                <p className="mt-1 break-words">{test.message}</p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2 rounded-xl border border-line/80 bg-inset/60 px-3.5 py-3 text-[11.5px] leading-relaxed text-faint">
            <ShieldCheck size={14} className="mt-0.5 shrink-0 text-muted" />
            <span>
              配置仅保存在本机 SQLite 数据库（<code className="font-mono text-muted">data/kanban.db</code>
              ），不会上传到其他服务；调用 AI 时请求会直接发往你填写的 Base URL。「测试连接」会使用当前表单内容，无需先保存。
            </span>
          </div>
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={() => void handleTest()}
            disabled={busy}
            className={btnSecondary}
            title="使用当前表单里的地址、Key 与模型实际发起一次对话请求"
          >
            {testing ? <Loader2 size={14} className="animate-spin" /> : <PlugZap size={14} />}
            {testing ? "测试中…" : "测试连接"}
          </button>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={onClose} disabled={saving} className={btnGhost}>
              取消
            </button>
            <button type="submit" disabled={busy} className={btnPrimary}>
              {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
              {saving ? "保存中…" : "保存配置"}
            </button>
          </div>
        </footer>
      </form>
    </Modal>
  );
}
