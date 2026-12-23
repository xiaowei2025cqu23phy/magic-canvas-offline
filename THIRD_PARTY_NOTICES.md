# 第三方资源与工具

Magic Canvas Studio 的项目代码沿用 [GNU GPL v3](LICENSE)。以下资源保留各自的许可和署名。页面上的标志、线条图标、笔刷预览和三幅示例图均为本项目绘制。

## 随应用分发

### MediaPipe Hands

- 来源为 Google 的 [MediaPipe](https://github.com/google-ai-edge/mediapipe)，对应 npm 包 `@mediapipe/hands@0.4.1675469240`。版本和许可可查阅本地 [包信息](mediapipe/package.json)。
- Copyright 2021 The MediaPipe Authors.
- [Apache License 2.0 全文](licenses/Apache-2.0.txt)适用于仓库中已有的 `mediapipe/` 运行时、WebAssembly、图、模型、类型声明和包信息。此次改造未修改该目录。
- 项目原有声明如下。

> Licensed under the Apache License, Version 2.0 (the "License");
> you may not use this file except in compliance with the License.
> You may obtain a copy of the License at
>
> http://www.apache.org/licenses/LICENSE-2.0
>
> Unless required by applicable law or agreed to in writing, software
> distributed under the License is distributed on an "AS IS" BASIS,
> WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
> See the License for the specific language governing permissions and
> limitations under the License.

### Outfit 可变字体

- Copyright 2021 The Outfit Project Authors. [项目源代码](https://github.com/Outfitio/Outfit-Fonts)
- [SIL Open Font License 1.1 全文](licenses/Outfit-OFL.txt)
- `assets/outfit-latin.woff2` 原样取自 [Fontsource](https://github.com/fontsource/font-files) 的 npm 包 `@fontsource-variable/outfit@5.3.1`，对应 `files/outfit-latin-wght-normal.woff2`。汉字使用操作系统字体。

## 仅在开发和测试时使用

| 包                                                  | 来源                                                                                                               | 许可证     |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------- |
| `@playwright/test`、`playwright-core`、`playwright` | [Microsoft Playwright](https://github.com/microsoft/playwright)                                                    | Apache-2.0 |
| `@axe-core/playwright`、`axe-core`                  | [Deque Systems 插件](https://github.com/dequelabs/axe-core-npm)、[axe-core](https://github.com/dequelabs/axe-core) | MPL-2.0    |
| `eslint`、`@eslint/js`                              | [ESLint](https://github.com/eslint/eslint)                                                                         | MIT        |
| `globals`                                           | [Sindre Sorhus](https://github.com/sindresorhus/globals)                                                           | MIT        |
| `prettier`                                          | [Prettier](https://github.com/prettier/prettier)                                                                   | MIT        |

版本、传递依赖和校验值见 [package-lock.json](package-lock.json)。这些工具及测试浏览器均不随静态应用部署。
