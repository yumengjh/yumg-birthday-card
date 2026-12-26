# A little wish. · 生日快乐

铜箔精装、草莓蛋糕与一小束花。一个可交互、可折叠的三维生日贺卡；没有账户、外部字体、追踪或设备权限。

## 本地运行

```sh
pnpm install --frozen-lockfile
pnpm dev
```

浏览器打开终端打印的地址。拖动旋转，移动鼠标让反光流过铜箔边，按钮打开或合上贺卡。键盘 Tab 到贺卡后可用方向键旋转、Enter 或空格折叠、Esc 回正。桌面和触屏共用同一套场景。

## 验证与部署

```sh
pnpm generate-routes
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

在 Vercel 导入新仓库，选择 TanStack Start，Node.js 24，根目录保持默认，无需环境变量、数据库或密钥。工作树保留 [yumengjh/tanstack-start](https://github.com/yumengjh/tanstack-start) 模板的 Router / Start、Nitro、类型检查、测试及安全响应头；上游基线 `e003c08`。保留原 MIT 许可。

## 修改贺卡

- 内页图案：`public/art/left.webp` 与 `right.webp`。比例约 3:4，图中书法与绘画计入图稿，避免跨平台字体差异。封面及封底为同目录独立 SVG。
- 祝词与交互：`src/card/Birthday.tsx`；物理尺寸、摄像机取景与折页：`src/card/physics.ts`；材质、地形和工作室布光：`src/card/scene.ts`。
- 设计与降级：[docs/design.md](docs/design.md)。本项目的 WebP 图稿为本次生日主题生成的原创美术资产，不包含参考照片。
