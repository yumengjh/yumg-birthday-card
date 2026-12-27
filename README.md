# 鱼梦纸间 · 生日快乐

一份可以拿起、翻看与合起的手作生日贺卡。四面原创中文图稿、纤维纸张、薄贴箔反光；全空间旋转和真实折页。没有账户、外部字体、追踪或设备权限。

[打开贺卡](https://yumg-birthday-card.vercel.app/)

## 本地使用

```sh
pnpm install --frozen-lockfile
pnpm dev
```

拖动贺卡即可自由转动（横竖无角度限制，能看到封面和封底）。按钮开合、回正。键盘 Tab 到贺卡后使用方向键旋转；Shift+左／右沿视轴旋转；Enter 或空格折叠／展开，Esc 回正。

## 验证与部署

```sh
pnpm generate-routes
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

部署到 Vercel，框架 TanStack Start、Node.js 24，根目录默认，无需环境变量或数据库。依托 [yumengjh/tanstack-start](https://github.com/yumengjh/tanstack-start)（基线 e003c08），保留 TanStack Router/Start、Nitro、测试与安全响应头，沿用原 MIT 许可。

## 更新图稿和交互

- `public/art/{left,right,cover,verso}.webp`：四面图稿，约 3:4。中文艺术字为本次原创美术的一部分，避免跨平台字体差异；没有包含原参考照片。
- `src/card/physics.ts`：尺寸、折叠、四元数旋转、镜头取景；`src/card/scene.ts`：纸面形状、纸边、折脊、薄贴箔、材质及布光；`src/card/Birthday.tsx`：交互与界面。
- [设计与维护文档](docs/design.md) 记录第二版改造和降级实现。
