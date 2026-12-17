import type { Metadata, Viewport } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Kanso · AI 原生任务与项目看板",
  description:
    "极简的 AI 原生任务看板：三列拖拽任务、Markdown 文档与纪要、AI 纪要转任务、一键生成周报，数据保存在本地 SQLite。",
  applicationName: "Kanso",
  icons: {
    icon: [
      {
        url:
          "data:image/svg+xml," +
          encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#5865f2"/><g fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 8.5v15"/><path d="M17 8.5 11 16l6.5 7.5"/><path d="M20.5 11.5h3.5M20.5 16h3.5M20.5 20.5h2.5" opacity=".85"/></g></svg>`,
          ),
        type: "image/svg+xml",
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
    { media: "(prefers-color-scheme: light)", color: "#fafafb" },
  ],
};

// 在首屏绘制前恢复主题，默认深色，避免闪白。
const themeInitScript = `(function(){try{var t=localStorage.getItem("kanso-theme");var d=t==="light"?"light":"dark";document.documentElement.dataset.theme=d;document.documentElement.style.colorScheme=d;}catch(e){document.documentElement.dataset.theme="dark";document.documentElement.style.colorScheme="dark";}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
