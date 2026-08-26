# 论文实验材料

`npm run experiment:review` 从现有教材词库固定抽取 300 个词，以固定随机种子模拟 30 天学习过程，并输出个性化调度与随机抽题的对比 JSON。结果属于可复现实验，不可表述为真实教学干预效果。

OCR 基准集应在 `ocr-benchmark.csv` 中登记 90 张经人工标注的图片：清晰、倾斜、轻度模糊各 30 张。每行保存标准词、OCR 原始行和人工判定，使用 `exact/fuzzy/missing/incorrect` 计算 Precision、Recall、F1 与整词判定准确率。

TTS 性能实验对同一文本连续请求至少 10 次，记录接口的 `cached` 与 `latencyMs` 字段，分别报告首请求和缓存命中请求的平均响应时间。
