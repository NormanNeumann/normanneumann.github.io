# Colin Wen · [个人作品集](https://normanneumann.github.io/)

[产品](https://normanneumann.github.io/#product) · [计算机视觉](https://normanneumann.github.io/#cv) · [Agent & Harness](https://normanneumann.github.io/#agent) · [前后端](https://normanneumann.github.io/#engineering) · [NLP](https://normanneumann.github.io/#nlp)

| 项目 | 标签 |
| --- | --- |
| [VisionLab Agent · 自主科研产品立项 v0.5](https://normanneumann.github.io/projects/visionlab/) · [模型选型调研](https://normanneumann.github.io/projects/visionlab/research/) | 产品、计算机视觉、Agent & Harness |
| [CyberNations](projects/cybernations/) · [团队主页](https://sites.google.com/view/cybernations2025/home) | 前后端 |
| [无监督建筑图像分割](projects/vision/) | 计算机视觉 |
| [五句故事生成器](projects/nanogpt/) | NLP |
| [中国设计院 AutoCAD 绘改助手](projects/cad/) | 产品、Agent & Harness |

使用 `python3 -m http.server 8080` 后访问 http://localhost:8080/ 。多选标签取交集，可通过 [组合链接](https://normanneumann.github.io/#product+cv+agent) 分享筛选结果。

建筑照片和实验数据取自[无监督分割项目](https://github.com/NormanNeumann/single-image-segmentation-showcase)。VisionLab 报告展示 30 组配置、验收模拟、研究流程与架构。交互在浏览器本地运行，分割结果来自前期实验，自主科研系统仍处于立项阶段。[图纸绘改工作台](projects/cad/review/) 支持指令预览、按图复核和 DXF 导出。

CyberNations 界面截图来自[团队 Godot 仓库](https://github.com/CyberNations01/Cybernations_Godot_Engine#readme)。[五会话复测脚本](projects/cybernations/verify_room.py)和[记录](projects/cybernations/room-trace.json)针对独立 C++ 房间服务器，复测范围与运行说明见项目页。

### VisionLab 产品文档

[产品立项](projects/visionlab/)介绍立项背景与功能展望。[产品设计流大纲](projects/visionlab/product-plan.html)是后续实现和验收的需求基线。[设计与开发日志](projects/visionlab/development.html)按日期记录设计思路、实操方法与更新，可从中查阅早期设计 v0.2。

维护时先在 VisionLabAgent 仓库更新 `docs/product-plan.md` 或向 `docs/development.md` 追加带日期的条目，再从本仓库运行 `python scripts/render_visionlab_docs.py /path/to/VisionLabAgent`，使用已发布的源文件重新生成两个阅读页。脚本使用 VisionLabAgent 开发环境已有的 Python-Markdown。
