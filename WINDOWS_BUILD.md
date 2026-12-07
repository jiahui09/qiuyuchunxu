# 打包为 Windows 桌面应用（.exe）

本项目已完成纯静态离线重构，可在 Windows 上通过以下两种方式作为独立桌面应用运行：

## 方式一：一键打包为 Windows `.exe` 安装包 / 绿色免安装版（推荐分发）

在安装有 Node.js（18+）的 Windows 电脑上，在项目根目录依次执行：

```powershell
# 1. 安装依赖（首次执行）
npm install

# 2. 安装 Windows 桌面打包工具（仅开发打包需要）
npm install -D electron electron-builder

# 3. 构建静态资源（使用相对路径，适配桌面端离线加载）
npm run build:desktop

# 4. 生成 Windows 安装包（.exe）与绿色便携版
npx electron-builder --win --config electron-builder.yml
```

打包完成后，可在 `release/` 目录中找到：
- `LineNote-Setup-1.0.0-x64.exe`（Windows 安装向导）
- `LineNote-Portable-1.0.0-x64.exe`（绿色免安装单文件版）

---

## 方式二：通过 Windows Edge / Chrome 直接安装（零打包环境）

使用任意静态服务器或部署静态目录 `dist/` 后，在 Windows Edge 或 Chrome 打开页面，点击顶部 **“安装到桌面”**（或浏览器地址栏右侧安装图标），即可生成独立 Windows 开始菜单应用与桌面快捷方式，并支持完全离线运行。

---

## 离线词典资源说明

- 应用已内置核心高频英汉词库，断网即可直接查词与发音（调用系统英文 TTS）。
- 如需数十万级完整离线词库，可在软件右上角 **“导入文本 → 离线词库”** 中直接导入开源词典文件（原生兼容 **ECDICT `ecdict.csv`**、TSV/CSV 词表与 JSON 词典），导入后永久缓存在本地。
