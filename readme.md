# Obsidian Project Management

当前设计文档入口：

1. [项目概述](./docs/当前设计文档/01-项目概述.md)
2. [数据存储与模型](./docs/当前设计文档/02-数据存储与模型.md)
3. [导入导出与快速记录格式](./docs/当前设计文档/03-导入导出与快速记录格式.md)
4. [页面与业务逻辑](./docs/当前设计文档/04-页面与业务逻辑.md)
5. [设置项与同步规则](./docs/当前设计文档/05-设置项与同步规则.md)
6. [快速记录格式规范](./docs/markdown——type.md)

## 运行与构建

```bash
npm install
npm run build
```

构建脚本会将 `src/` 编译并合并 `src/styles/*.css` 模块化样式，输出到 `project-manager/`，同时同步根目录 `main.js` 与 `styles.css`。
