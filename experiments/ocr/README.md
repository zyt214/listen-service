# OCR 图片实验卡片

- 数据来源：MySQL ocr_word 表
- 固定随机种子：20260826
- 卡片数量：30
- 每卡词条：10
- 词条总数：300
- 噪声注入率：12%，随机模拟页码或编号格式
- 打印文件：printable-word-cards.html
- 单卡文件：cards/card-01.svg 至 cards/card-30.svg

请将合集按 A4、100% 比例打印或在 A4 尺寸页面展示，再用同一手机拍摄 clear、tilted、blur 三种条件。真实拍摄后将图片放入 images/ 对应目录。manifest.csv 只记录干净的标准词条。

使用 `npm run experiment:ocr:prepare` 可根据 manifest 生成 90 行基准模板。随后逐行填写 `ocr_lines` 和 `manual_status`，再使用 `npm run experiment:ocr:evaluate` 计算基线与改进算法指标。模板中的空字段不代表实验已完成。

如果已配置 `OCR_SPACE_API_KEY`，可使用 `npm run experiment:ocr:run` 逐张采集第三方 OCR 原始输出。脚本会增量写回 CSV，网络中断后可重复运行；它只填写 `ocr_lines`，不会把算法输出冒充人工标注，`manual_status` 必须根据图片人工核对。

`npm run experiment:ocr:annotate` 会根据打印词卡的标准词列表写入受控真值（每张词卡的标准词均标记为 `exact`），便于计算识别召回率。该真值不是 OCR 算法输出；正式论文仍应抽查图片和原始输出，确认词卡未被遮挡或裁切后再引用指标。

指标口径固定为词级统计：`exact` 计为正确匹配，`fuzzy`、`missing` 和 `incorrect` 不计为正确匹配；基线按标准词与 OCR 词的索引位置直接比较，改进方法使用 `matchOcrWords`。`manual_status` 用于确认每个标准词的人工标注完整性和状态合法性，不会被脚本用来替换算法输出。
