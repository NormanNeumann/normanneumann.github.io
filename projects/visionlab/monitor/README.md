# VisionLab · 训练与评估

[在线大屏](https://normanneumann.github.io/projects/visionlab/monitor/) · [打开 Colab](https://colab.research.google.com/github/NormanNeumann/normanneumann.github.io/blob/main/projects/visionlab/monitor/VisionLab_Colab.ipynb) · [完整压缩包](https://normanneumann.github.io/projects/visionlab/visionlab-monitor.zip)

## 先试一轮

在线大屏的「实验总览」加载已完成的分割实验。「实时训练 → Colab / Python」默认展示一次真实的离线示例。点上方 Colab 链接，依次运行三个代码单元，可在第二个单元看第三个单元的训练进度。「浏览器实验」可直接运行 RGB K-means。

### 在 Colab 训练

复制示例笔记本前两格到你的训练笔记本。第一格下载本项目并设置数据库位置，第二格启动独立 Python 进程，调用 [Colab 的 iframe 接口](https://github.com/googlecolab/colabtools/blob/main/google/colab/output/_util.py) 展示同一套大屏。训练和监控都在 Colab 虚拟机内运行，电脑只需浏览器。网页每秒拉取一次新增的记录，重连时按最后一条记录续读。默认跟随最新写入的任务，手选任务后锁定，可切回跟随模式。大屏显示最近一次**已上报**的轮次，实际训练可能已经更靠后。

把这一段接到已有 PyTorch 训练循环。这里的 train_one_epoch 和 validate 是你自己的函数。按样本数加权平均 batch loss，验证期间使用相同的损失定义。训练仅输出到控制台时，需要在输出位置加入记录调用。

    import time, tracker
    run = 'seg-' + str(time.time_ns())
    epochs, every = 50, 5
    for epoch in range(1, epochs + 1):
        train_loss = train_one_epoch(...)
        val_loss = validate(...) if epoch % every == 0 or epoch == epochs else None
        tracker.log_epoch(run, epoch, epochs, train_loss, val_loss, every=every)

Keras 可直接添加回调。每轮 validation_data 或 validation_freq 由训练者设置，回调只取日志已有的值。

    model.fit(x, y, epochs=50, validation_data=(x_val, y_val),
              callbacks=[tracker.keras_callback('run-01', every=5)])

- 每 5 轮写入一次，最后一轮强制写入。没有验证值就传 None。日志不含模型权重，保留检查点仍由训练代码负责。提前停止时请另行标记实验结束，当前进度按计划轮数显示。
- 单独的 batch 模式支持 tracker.parse_line('batch-01', 'batch 30/100 loss: 10.6')。同一 run 只能使用一种单位，完全相同的重试会忽略，冲突、倒序和总数变化会报错。多 GPU 只由主进程写入。
- 数据流为训练回调 → 同一虚拟机的 SQLite → 只读增量查询 → 笔记本嵌入大屏。使用训练所在运行时的回环地址，无需个人电脑监听公网。静态作品集不会访问私人 Colab。运行时重置前导出 Markdown，或停止写入后下载 metrics.sqlite3。若嵌入受浏览器策略限制，可将数据库放到本地版目录启动查看。示例笔记本需要联网下载项目。
- 曲线展示最近 1000 个 epoch 记录或 200 个 batch 记录。导出包含已读到的完整外部任务序列。验证损失的最优值只针对已上报的轮次。上报间隔过长时会错过中间的波动。

### 本机运行和模型配置

解压后进入 VisionLab 文件夹。服务使用 Python 3.10+ 标准库。重建数据和运行测试不需要任何密钥。

    python3 prepare.py
    python3 -m unittest -v
    python3 server.py

浏览器打开 http://127.0.0.1:8765/ 。运行示例训练时，在另一个终端进入相同目录，安装 numpy 与 Pillow 后运行 python3 demo.py。可通过 VL_DB 指定同一个数据库的绝对路径。

启动服务前，在本机环境设置 OPENAI_API_KEY，可选 OPENAI_MODEL，默认 gpt-4.1-mini。Colab 可在第二格启动前从 Secrets 读取，不要将密钥直接写在笔记本中。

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

**质量检查**　9 项自动测试覆盖 16 种筛选组合、关键增量复算、清洗异常、预测留出、间隔与缺失值、冲突重试、batch 解析、两种模拟模型协议、返回结构和笔记本语法。浏览器另测暂停恢复、移动端宽度、筛选联动与增量显示。用 12 轮、每 5 轮采样的测试任务确认第 5、10、12 轮可见，第 10 轮缺失验证值保持为空。待实测项为真实 Colab 代理环境、Keras 训练回调和付费模型调用。
