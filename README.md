# JianKey

基于 **WXT + React 19 + TypeScript** 构建的 Chrome / Edge 浏览器扩展（Manifest V3）。

## 环境要求

- Node.js >= 22
- pnpm 11

## 快速开始

```bash
pnpm install
pnpm dev
```

`pnpm dev` 只会启动 WXT 开发服务器，并持续构建到 `.output/chrome-mv3-dev`，**不会自动打开浏览器**。首次运行后，在浏览器扩展管理页手动加载该目录即可；后续修改代码会自动重新构建，刷新扩展后生效。

## 常用命令

| 命令           | 说明                                  |
| -------------- | ------------------------------------- |
| `pnpm dev`     | 启动开发服务器（不打开浏览器）        |
| `pnpm build`   | 构建生产版本到 `.output/chrome-mv3`   |
| `pnpm zip`     | 打包为可上传的 zip（`.output/*.zip`） |
| `pnpm compile` | TypeScript 类型检查                   |
| `pnpm lint`    | Biome 代码检查                        |
| `pnpm format`  | Biome 格式化                          |
| `pnpm check`   | Biome 检查并自动修复                  |

## 开发模式说明

- `pnpm dev` 仅启动开发服务器，不会启动任何浏览器
- 首次开发：打开 `chrome://extensions` 或 `edge://extensions`，开启「开发者模式」，加载 `.output/chrome-mv3-dev`
- 修改代码后 WXT 会自动重新构建；在扩展管理页点击「刷新」，或在任意页面按 `Alt+R` 重新加载扩展
- `.output/chrome-mv3-dev` 依赖本地开发服务器（页面脚本从 `localhost` 加载），停止 `pnpm dev` 后弹窗和设置页将无法打开；日常使用请加载生产构建 `.output/chrome-mv3`
- 开发产物使用 Chrome 目标构建，Chrome 与 Edge 均可直接加载
- 如确实希望开发时自动打开浏览器，可自行安装 `web-ext` 并在 `wxt.config.ts` 中配置 `webExt`（项目默认不启用）

## 加载扩展

1. 打开 `chrome://extensions`（Edge 为 `edge://extensions`）
2. 打开右上角「开发者模式」
3. 点击「加载已解压的扩展程序」
4. 选择目录：
   - 开发调试：`.output/chrome-mv3-dev`
   - 生产构建：`.output/chrome-mv3`

> 构建产物使用 Chrome 目标，但同样可以直接加载到 Edge。

## 目录结构

```text
src/
├── entrypoints/
│   ├── background.ts      # Service worker
│   ├── content.ts         # 内容脚本（页面信息、PULU 开关标记同步）
│   ├── pulu-force.content.ts # MAIN world：修正 PULU 钢琴简谱渲染
│   ├── popup/             # 工具栏弹窗（React）
│   └── options/           # 设置页（React）
├── public/
│   └── icon/              # 扩展图标
├── styles/
│   └── global.css         # 全局样式与主题变量
└── utils/
    ├── messages.ts        # 消息类型定义
    ├── pulu-force.ts      # PULU 详情响应改写逻辑
    ├── sites.ts           # 支持网站与功能注册表
    └── settings.ts        # 存储读写（设置）
```

`@` 别名指向 `src/`，例如 `import { getSettings } from '@/utils/settings'`。

## 工程规范

- **Biome**：代码检查与格式化（单引号、分号、多行尾随逗号、对象括号内空格）
- **lefthook**：提交前对暂存文件执行 `biome check --write`
- **TypeScript**：`pnpm compile` 进行类型检查

## 下一步

- 在 `wxt.config.ts` 的 `manifest` 中补充权限、快捷键等配置
- 在 `src/entrypoints/` 下新增页面或脚本（WXT 按目录自动注册入口）
- 在 `src/utils/` 中沉淀可复用的业务逻辑
