# 学习打卡 App

面向学生的学习打卡类移动端 App，以「阅读视频打卡 + 计算作业图片打卡」为两大基础场景，并在此之上扩展「词语表默写、日积月累默写、读课文、跳绳」四项可配置的拓展打卡，以及「语文复习、数学复习、英语复习」三科 7 项可配置的学科复习。结合积分激励、里程碑奖励与虚拟/实物礼品兑换机制，帮助用户养成持续学习习惯。

## 技术栈

- 前端：React 18 + Vite 5 + React Router 6
- UI：lucide-react 图标库、手写 CSS 变量设计系统
- 原生壳：Capacitor 6（Android WebView）
- 数据存储：localStorage（业务状态）+ IndexedDB（媒体文件）

## 开发

```bash
npm install
npm run dev      # 本地开发
npm run build    # 生产构建到 dist/
```

## 构建 Android

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease
```

## 演示账号

- 学员：`student` / `123456`
- 管理员：`admin` / `admin123`

## 分支说明

- `main` — 稳定版本（v1.7.0），所有已实现功能的完整合并点
- `trae/agent-iZnhSX` — Trae 开发分支，按需求迭代功能
