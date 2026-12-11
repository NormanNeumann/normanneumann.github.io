# VisionLab · 训练与评估

[在线大屏](https://normanneumann.github.io/projects/visionlab/monitor/) · [打开 Colab](https://colab.research.google.com/github/NormanNeumann/normanneumann.github.io/blob/main/projects/visionlab/monitor/VisionLab_Colab.ipynb) · [完整压缩包](https://normanneumann.github.io/projects/visionlab/visionlab-monitor.zip)

## Colab 图表 API

打开示例笔记本，依次运行两个代码单元。第一格下载项目，第二格训练模型。每次采样直接在当前格更新一张 SVG 图，显示进度、训练与验证损失、最低验证损失及所在轮次、可选 mIoU。全程无需端口、网页、iframe 或 API 密钥。示例训练数据留在当前运行时，清除运行时前请保存 metrics.sqlite3。

在自己的训练笔记本执行示例的第一格，再把以下代码接入训练循环。train_one_epoch 和 validate 代表已有函数。请传入按样本数加权的整轮平均值。每 5 轮和最后一轮写入，缺失的验证值传 None。当前格的输出会被刷新，其他日志可写文件。

    from visionlab import Monitor
    monitor = Monitor(epochs=100, every=5)
    for epoch in range(1, 101):
        train_loss = train_one_epoch(...)
        val_loss = validate(...) if epoch % 5 == 0 else None
        monitor.log(epoch, train_loss, val_loss)

Keras 通过回调读取已有日志。使用 verbose=0 关闭框架进度输出。

    monitor = Monitor(epochs=50, every=5)
    history = model.fit(x, y, epochs=50, validation_data=(x_val, y_val),
                        callbacks=[monitor.keras_callback()], verbose=0)

调用 monitor.show() 重新显示图表。指定相同 run 与 epochs 可读取已存记录，每个新实验默认使用独立编号。多 GPU 仅主进程写入。无需图表时仍可调用 tracker.log_epoch 或 tracker.log。

### 可选 HTTP 接口

启动 server.py 后，其他本机进程可用 GET /api/status 获取 nonce，使用 Content-Type 为 application/json、X-VisionLab 为该 nonce 的 POST /api/epochs 写入记录。请求体示例如下。

    {"run":"seg-01","epoch":5,"epochs":50,"train_loss":0.51,"val_loss":0.63,"every":5}

写入成功返回 201，按间隔跳过或重复上报返回 200 和 written=false，冲突或参数无效返回 400。GET /api/events?run=seg-01&after=0 增量读取。该服务仅限本机，公开作品集不能访问私人运行时。Colab 内联曲线直接使用 Python API，无需启动这个服务。

### 本机运行和模型配置

解压后进入 VisionLab 文件夹。服务使用 Python 3.10+ 标准库。重建数据和运行测试不需要任何密钥。

    python3 prepare.py
    python3 -m unittest -v
    python3 server.py

浏览器打开 http://127.0.0.1:8765/ 。运行示例训练时，在另一个终端进入相同目录，安装 numpy 与 Pillow 后运行 python3 demo.py。可通过 VL_DB 指定同一个数据库的绝对路径。

启动服务前，在本机环境设置 OPENAI_API_KEY，可选 OPENAI_MODEL，默认 gpt-4.1-mini。Colab 的图表不调用模型。另行使用分析服务时，可从 Secrets 读取密钥。

    from google.colab import userdata
    os.environ['OPENAI_API_KEY'] = userdata.get('OPENAI_API_KEY')

服务默认调用 OpenAI Responses API，关闭 store，要求结构化 JSON。切换到兼容 Chat Completions 的服务时设置 VL_PROVIDER=compatible、VL_BASE_URL（含 /v1）、VL_MODEL 和独立的 VL_API_KEY。兼容端必须支持 JSON 对象输出。新增提供方可适配 server.py 的 config 和 analyze。不要对外暴露本机演示服务。

点击生成才发送本轮快照，包含任务标识及聚合指标，可能产生费用。避免在任务名中写敏感信息。训练中解读标明采样步，继续训练后需重新生成。未配置时提供离线规则解读，模型异常时仍可查看指标。模型不执行代码，规则模块独立给出下一轮判断。请对照导出的原始快照核实模型解读。

## 数据分析报告

**对象和问题**　工程师关注训练与验证走势，研究者比较跨种子表现，产品负责人决定能否接受关键类别退步。核心问题是提高均值是否足以切换配置。

**来源与清洗**　[分割项目固定版本](https://github.com/NormanNeumann/single-image-segmentation-showcase/tree/44b976c68dbad504c02f9370a6618092a13ca75d/experiments) 的 multi_image_results/training.csv、k_results/selection_by_seed.csv 和 k_results/confirmation.csv 分别保存为 training、selection、evaluation 三张 CSV。24 条训练、90 条选型、24 条评测全部通过，重复和无效均为 0。主键分别为种子/训练组/步数、种子/外观簇数/区域簇数、评测集/训练组/种子/配置。脚本保留原始数据、校验初始权重摘要和四类均值，完整字段字典、原表下载与 SHA-256 在大屏「数据与口径」。日志只有聚合值，无法还原逐像素预测。

**分维度结果**　确认集多图组，三个种子等权均值。4/4 与 8/8 表示外观和区域簇数。各类 IoU 按整个评测集累积的交并比计算，四类等权。百分点差在四舍五入前计算。

|指标|4/4|8/8|变化（百分点）|
|---|---:|---:|---:|
|mIoU|22.16%|32.06%|+9.90|
|建筑 IoU|26.79%|76.55%|+49.76|
|天空 IoU|61.15%|51.19%|−9.96|
|窗户 IoU|0.05%|0.20%|+0.16|
|楼梯 IoU|0.66%|0.31%|−0.35|
|建筑暗部召回|11.79%|94.90%|+83.11|

建筑这一类给平均分贡献约 12.44 个百分点，超过总体净增益。三个种子的天空均退步。另在历史复核集，平均分由 17.12% 升至 26.24%，天空仍从 35.92% 降至 31.50%。这说明退步幅度依赖样本。无法从这些汇总值断言是类别不均衡还是簇映射导致。

**下一轮**　采用演示阈值 5 个百分点时暂缓替换基线。固定编码器与映射规则，在选型集分别检查 4/8 和 8/4，输出建筑与天空的混淆计数。锁定配置后用新样本复验，避免反复按确认集调参。若应用关心窗户或楼梯，需另外定义最低可接受水平。

**预测回测**　按训练组与种子分成 6 条序列。每 128 步形成一个窗口。用第 384 步均值加上首尾变化的一半，最低截断到零，预测第 512 步。趋势法 MAE 为 0.01794，沿用上一窗口为 0.01833。差距仅约 0.00040，每条序列只有一次留出预测，不能证明长期优势。重建损失不能推算语义 mIoU。

**实时示例**　另用同一张图的灰度图块训练 16 → 5 → 16 自编码器。取上方 80% 图块训练，下方 20% 验证。第 5 至第 50 轮训练 MSE 从 0.008678 降至 0.002287，验证 MSE 从 0.029042 降至 0.004844。单图内空间切分只用于验证采集流程，不能代表跨图泛化。

**质量检查**　自动测试覆盖 16 种筛选组合、关键增量复算、清洗异常、预测留出、间隔与缺失值、冲突重试、batch 解析、两种模拟模型协议、返回结构和笔记本语法。浏览器另测暂停恢复、移动端宽度、筛选联动与增量显示。用 12 轮、每 5 轮采样的测试任务确认第 5、10、12 轮可见，第 10 轮缺失验证值保持为空。待实测项为真实 Colab 运行时、Keras 训练回调和付费模型调用。

## Agent 决策与执行日志

公开大屏回放一次离线 Agent 对合成类别映射错误的诊断。本地大屏按事件序号读取 VisionLab Agent 的 SQLite 任务库，每秒刷新。每次调用在执行前记录可核对的观测、假设和决策摘要，执行结束时用同一编号记录成功或失败。只有决策事件时，表示尚未收到执行结果。

同时使用本地 Agent 工作台时，在大屏目录运行以下命令，将路径换为实际任务库位置，然后打开终端显示的地址。默认工作台使用 8765，大屏可另用 8766。

    VL_AGENT_DB=/absolute/path/to/visionlab.sqlite3 VL_MONITOR_PORT=8766 python3 server.py

可在 Agent 仓库运行 `python -m visionlab run 任务名` 或在工作台推进任务。大屏展示接入日志功能后产生的记录，浏览器显示当地时间。滚动向上查看旧记录时保留阅读位置，回到底部会继续跟随新记录。

## 训练视图

「实时训练」左侧可选择视图，自动、单列或双列并排显示。右侧是 Agent 决策与 Act 结果，来源在日志标题下方标明。浏览器实验使用真实的逐轮聚类输出绘制误差曲线、颜色通道投影和图像重建。公开 Python 示例提供已有训练记录的曲线与采样表。

本机 Python 训练可将任意绘图结果按任务、视图名和步数发布给左侧网格。例如，在有 Matplotlib 的训练脚本里将同一轮的两幅图写入大屏使用的指标库。训练进程和大屏服务应指向同一个 `VL_DB`。

    from io import BytesIO
    from tracker import log_visual

    for name, figure in [("类别投影", embedding_figure), ("重建对比", reconstruction_figure)]:
        stream = BytesIO()
        figure.savefig(stream, format="png")
        log_visual(run, name, step, stream.getvalue())

接口也接受 JPEG 字节，每帧最多 8 MiB。每个视图保留最新帧，与曲线共用任务选择器。只有图像、尚无 loss 的任务也能显示。Colab 单元格原有的内联曲线用法保持兼容。
