# TTS 缓存性能实验

`run-tts-benchmark.js` 通过真实 HTTP 接口连续请求同一文本，记录 `cached`、`latencyMs`、缓存键和第三方调用次数。

运行前提：

1. 启动后端服务并完成数据库、对象存储和 MiniMax 配置。
2. 登录系统获取 Bearer token。
3. 设置 `TTS_BEARER_TOKEN`。

```bash
TTS_BEARER_TOKEN='your-token' npm run experiment:tts:benchmark
```

脚本至少执行 10 次请求。第一次运行前应清理对应音频资产，确保能够观察到一次未命中；后续再次运行时，全部命中属于预期结果。输出文件默认为 `tts-benchmark.json`，不得用估算耗时替代真实记录。

## OCR 单词表 100 词实验

`run-ocr-word-benchmark.js` 从实际 `ocr_word` 表查询非空单词，按固定种子 `20260827` 去重并随机抽取 100 个单词。每个单词连续请求 2 次，总计 200 次串行请求。实验保留现有 `audio_assets` 缓存，因此首次请求可能已经命中；所有历史命中都会在结果中如实记录。

```bash
TTS_BEARER_TOKEN='your-token' npm run experiment:tts:ocr-words
```

输出文件：

- `ocr-word-tts-raw.json`：100 个抽样单词和 200 条逐次请求记录；
- `ocr-word-tts-summary.json`：成功/失败、缓存命中率、首请求与第二次请求延迟、均值、中位数、P95 和第三方调用次数。

可选变量：`TTS_SAMPLE_SIZE`、`TTS_REPEAT_COUNT`、`TTS_BENCHMARK_SEED`、`TTS_TEXT_FIELD`、`TTS_RAW_RESULTS_PATH`、`TTS_RESULTS_PATH`、`TTS_BEARER_TOKEN`、`TTS_BASE_URL`、`TTS_LANG`。
