import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // better-sqlite3 是原生模块，交给 Node.js 直接加载，避免被打包器处理。
  serverExternalPackages: ["better-sqlite3"],
  poweredByHeader: false,
  // 开发模式下同时允许 localhost 与 127.0.0.1 访问，避免 /_next 资源被判定为跨源而拦截。
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  // 关闭 next dev 自动生成 AGENTS.md / 升级提示，保持项目文件干净。
  agentRules: false,
  // 隐藏开发模式左下角的 Next.js 指示器，避免遮挡侧边栏底部按钮。
  devIndicators: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
