# 文振宇 · Colin Wen · [个人作品集](https://normanneumann.github.io/)

静态 HTML、CSS 与原生 JavaScript，发布自 main 分支根目录。首页按方向单选筛选，支持 [Agent](https://normanneumann.github.io/#agent)、[计算机视觉](https://normanneumann.github.io/#cv)、[NLP](https://normanneumann.github.io/#nlp)、[产品](https://normanneumann.github.io/#product) 和 [前后端](https://normanneumann.github.io/#engineering) 直达。

| 项目 | 体验与证据 |
| --- | --- |
| [VisionLab Agent](projects/visionlab/) | [实验治理](projects/visionlab/studio/#digits) · [自主读码](projects/visionlab/studio/#zxing) · [视觉诊断](projects/visionlab/studio/#vision) |
| [轻量级 GPT 五句故事生成器](projects/nanogpt/) | 三阶段困惑度与两段不同配置的真实输出 |
| [AutoCAD 绘改助手](projects/cad/) | [指令预览、人工复核与 DXF 导出](projects/cad/review/) |
| [无监督建筑图像分割](projects/vision/) | [图像与实验来源](https://github.com/NormanNeumann/single-image-segmentation-showcase) |
| [CyberNations](projects/cybernations/) | [Godot 客户端与原图](https://github.com/CyberNations01/Cybernations_Godot_Engine#readme) · [五会话复测](projects/cybernations/verify_room.py) · [原始记录](projects/cybernations/room-trace.json) |

## VisionLab v0.4.6

[本机研究工作台](https://github.com/NormanNeumann/VisionLabAgent/tree/product/local-workbench) 使用 FastAPI，支持 SQLite 和 MySQL / Cloud SQL，包含任务书修订、预算与训练审批、封存集查重和外部标签复算。网页体验仅回放历史结果和模拟访客决策，不运行训练或调用模型。

- 数字识别使用 v0.4.6 本机实验快照。读码记录来自 [v0.3 验收](https://github.com/NormanNeumann/VisionLabAgent/blob/35ac242f455cf5963894fc953654c9a7a2e3c9f1/docs/v0.3.md) 和五组复验 JSON，2,640 张合成图来自 240 个编码。分割数据来自 [确认集](projects/visionlab/confirmation.csv)。更新快照时同时核对来源、样本分区和导出摘要。
- [分层路由成本](projects/visionlab/research/#calculator) 是特定输入量、模型单价和返工率下的情景估算。保留[早期立项](projects/visionlab/proposal-v0.5.html)和[监控大屏 v0.1](projects/visionlab/monitor/)供追溯。
- [产品设计流大纲](projects/visionlab/product-plan.html) 与[开发日志](projects/visionlab/development.html) 从已发布的 Agent 源文件生成。在装有 Python-Markdown 的环境运行 `python scripts/render_visionlab_docs.py /path/to/VisionLabAgent`。日志顶部版本保持原顺序，早期按日期追加的内容倒序显示。
- 需要本机静态服务时运行 `python3 -m http.server 8080`。禁止把未脱敏简历、私人联系号码、凭据和实验数据库加入站点。
