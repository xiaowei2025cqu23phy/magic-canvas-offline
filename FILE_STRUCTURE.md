# 仓库导航

`npm start` 在根目录提供静态应用。浏览器运行只用树中前六项。开发工具、文档和验证截图不进入离线缓存。

```text
magic-canvas-offline/
├── index.html                       语义化工作台、面板和对话框
├── manifest.webmanifest             安装名称、作用域、入口、图标
├── sw.js                            版本化预缓存、请求匹配和旧缓存回收
├── assets/
│   ├── mark.svg                     原创矢量标志
│   ├── icon-192.png                 安装与主屏幕图标
│   ├── icon-512.png                 高清安装图标
│   ├── maskable-512.png             自适应图标
│   └── outfit-latin.woff2           本地拉丁可变字体
├── src/
│   ├── app.js                       组装画室、编辑命令和草稿状态
│   ├── audio.js                     按需启动 Web Audio
│   ├── files.js                     PNG 下载和可移植工程文件的读写与验证
│   ├── offline.js                   注册 Service Worker 和离线提示
│   ├── storage.js                   IndexedDB 和偏好设置
│   ├── engine/
│   │   ├── studio.js                输入事务、工作画布和临时叠层
│   │   ├── sheet.js                 作品格式、校验和等比尺寸变换
│   │   ├── history.js               多步撤销、重做和分支
│   │   ├── checkpoints.js           有容量上限的重画快照
│   │   ├── styles.js                画笔、主题、参数约束
│   │   ├── brushes.js               沿路径采样、五种笔触和对称绘制
│   │   ├── light.js                 带种子的随机数与发光图元
│   │   ├── particles.js             瞬态粒子池和冲击波
│   │   ├── sky.js                   不透明星空背景
│   │   ├── examples.js              星蝶、行星、花火的参数化绘制
│   │   ├── render.js                持久层重画、缩略图和离屏渲染
│   │   └── replay.js                按笔迹顺序回放
│   ├── input/
│   │   ├── pointer.js               Pointer Events、多指与捕获释放
│   │   ├── keyboard.js              键盘画布、快捷键与帮助列表
│   │   ├── hands.js                 双手关联、平滑、捏合、收笔和骨骼
│   │   └── camera.js                设备授权、Hands 加载与单帧推理
│   ├── ui/
│   │   ├── icons.js                 原创线条图标
│   │   ├── tools.js                 画笔图形、主题、调节和响应式控件
│   │   ├── camera-panel.js          摄像头状态、重试与切换
│   │   ├── environment.js           暂停、专注、动效偏好、尺寸与帧率
│   │   ├── gallery.js               具名收藏、分页、删除确认和示例
│   │   └── player.js                回放控制和速度
│   └── styles/
│       ├── studio.css               视觉变量和桌面工作台
│       ├── panels.css               对话框、回放和摄像头面板
│       └── mobile.css               平板、手机与低高度布局
├── mediapipe/                       原始 @mediapipe/hands 0.4.1675469240
│   ├── hands.js
│   ├── hands.binarypb
│   ├── hands_solution_packed_assets.data
│   ├── hands_solution_packed_assets_loader.js
│   ├── hands_solution_simd_wasm_bin.js
│   ├── hands_solution_simd_wasm_bin.wasm
│   ├── hands_solution_wasm_bin.js
│   ├── hands_solution_wasm_bin.wasm
│   ├── hand_landmark_full.tflite
│   ├── hand_landmark_lite.tflite
│   ├── index.d.ts
│   └── package.json
├── scripts/
│   ├── serve.js                     可配置的 Node 静态服务器
│   ├── cache.js                     同步离线资源清单和版本
│   ├── benchmark.js                 无摄像头的粒子渲染基准
│   └── screenshots.js               通过 UI 生成文档实拍和配套工程
├── tests/
│   ├── unit/
│   │   ├── engine.test.js           快照、粒子、随机数和校验
│   │   ├── hands.test.js            手势判定和关联
│   │   ├── offline.test.js          资源完整性、安装图标和文档链接
│   │   ├── project.test.js          工程文件往返、尺寸与复杂度校验
│   │   ├── server.test.js           路径、类型、端口和访问范围
│   │   └── sheet.test.js            撤销、缩放、主题和数据格式
│   └── e2e/
│       ├── fixtures.js              子路径服务、网络监测和像素读取
│       ├── media.js                 视频流与可控的 Hands 输入
│       ├── camera.spec.js           设备、手势、失败、超时和窄屏预览
│       ├── creation.spec.js         绘制、历史、导出、存储和跨配置续画
│       ├── interaction.spec.js      键盘、触控、布局、回放和无障碍
│       └── offline.spec.js          版本切换、离线冷启动、真实模型和安装资格
├── docs/
│   ├── ARCHITECTURE.md              蓝图、工程决策与验证计划
│   ├── VERIFICATION.md              交付验证记录
│   ├── star-lotus.magic.json        可继续绘制与回放的星海之莲工程
│   └── screenshots/
│       ├── desktop.png
│       ├── mobile.png
│       ├── artwork.png
│       └── gallery.png
├── licenses/
│   ├── Apache-2.0.txt
│   └── Outfit-OFL.txt
├── LICENSE                          GPL v3 原文
├── THIRD_PARTY_NOTICES.md           第三方来源与许可
├── README.md                        使用、部署和开发指南
├── FILE_STRUCTURE.md                本文件
├── package.json                     开发命令和工具
├── package-lock.json                npm 依赖锁
├── eslint.config.js
├── playwright.config.js
├── .prettierrc.json
├── .prettierignore
├── .gitattributes
└── .gitignore
```

`node_modules/`、`.cache/`、`test-results/`、各类测试报告和日志属于本地生成内容，由 Git 忽略。维护离线版本时运行 `npm run cache:update`，新增应用资源应放到 `src/` 或 `assets/`。
