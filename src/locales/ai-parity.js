const en = {
  model: 'AI model', systemModel: 'System model', modelSearch: 'Search models', retry: 'Retry', details: 'Details',
  input: 'Input', output: 'Output', cache_read: 'Cache read', cache_write: 'Cache write', rates: 'Credits / 1M tokens',
  usage: 'AI usage', unknown: 'Usage unavailable', charged: '{count} credits charged', pending: 'Settling', calls: '{count} calls', incomplete: 'Usage is incomplete; unavailable values are not zero.',
  attachment: 'Add image or document', document: 'Document', pasted: 'Pasted text', remove: 'Remove', close: 'Close',
  localNote: 'Parsed on this device. Only selected text is sent with your message; the original file is not uploaded. No OCR or formula recalculation.',
  selected: '{selected}/{total} excerpts', select: 'Select excerpt', page: 'Page {n}', paragraph: 'Paragraph {n}', table: 'Table {n}', part: 'Part {n}',
  reading: 'Reading…', fileError: 'Cannot read this file. Use an unencrypted text PDF, DOCX, CSV or XLSX (up to 10 MB).',
  textLimit: 'Select fewer excerpts: each message supports up to 20,000 characters.', fileLimit: 'Up to 5 documents per message.',
  noSelection: 'Select at least one excerpt from each document.', preview: 'Attachment preview',
  reportDirect: 'Professional analysis', reportCost: 'Charged by actual model usage.',
  requestFailed: 'Request not completed. Model usage may have been charged. Check history before retrying; this request was not automatically repeated.',
  routingUnavailable: 'The app could not determine how to handle this request. Analysis has not started. Any model usage appears below.',
  task: 'Research task', queued: 'Queued', running: 'Running', waiting: 'Waiting', completed: 'Completed', approval: 'Awaiting approval', attention: 'Needs attention', cancelled: 'Cancelled', failed: 'Failed',
  partial: 'Some steps failed. Review the result before using it.', connection: 'Could not refresh the task. Retry to reconnect.',
  cancel: 'Stop task', approve: 'Validate adjustment', approvalScope: 'Creates an offline experiment from this exact proposal. Does not modify a live strategy or place orders.',
  result: 'Experiment result', returnDelta: 'Return change', drawdownDelta: 'Drawdown change', pp: 'pp', snapshot: 'Historical comparison, not a forecast.',
  taskError: 'Research did not complete. No successful result is claimed.', steps: 'Steps',
  thinking: 'Thinking effort', thinkingMode: 'Thinking mode', thinkingHint: 'Applies to the current model. Default uses its own settings.', none: 'None', minimal: 'Minimal', max: 'Maximum', default: 'Default', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Extra high', off: 'Off', on: 'On'
}
const zh = {
  model: 'AI 模型', systemModel: '系统模型', modelSearch: '搜索模型', retry: '重试', details: '详情',
  input: '输入', output: '输出', cache_read: '缓存读取', cache_write: '缓存写入', rates: '积分 / 百万 Token',
  usage: 'AI 用量', unknown: '用量暂不可用', charged: '实际扣除 {count} 积分', pending: '结算中', calls: '{count} 次调用', incomplete: '用量尚不完整，缺失值不代表零。',
  attachment: '添加图片或文档', document: '文档', pasted: '粘贴文本', remove: '移除', close: '关闭',
  localNote: '在本机解析，仅将选中文本随消息发送，原文件不上传。不支持扫描件 OCR，也不会重新计算公式。',
  selected: '已选 {selected}/{total} 个片段', select: '选择片段', page: '第 {n} 页', paragraph: '第 {n} 段', table: '表格 {n}', part: '片段 {n}',
  reading: '读取中…', fileError: '无法读取文件。支持未加密的文字 PDF、DOCX、CSV、XLSX，文件不超过 10 MB。',
  textLimit: '请减少选中片段，每条消息最多发送 20,000 字符。', fileLimit: '每条消息最多添加 5 份文档。',
  noSelection: '请为每份文档至少选择一个片段。', preview: '附件预览',
  reportDirect: '专业分析', reportCost: '按实际模型用量计费。',
  requestFailed: '本次请求未完成，模型调用可能已产生用量。请先查看历史再重试，系统没有自动重复请求。',
  routingUnavailable: '本次意图识别未完成，分析尚未开始。已产生的模型用量会显示在下方。',
  task: '研究任务', queued: '排队中', running: '进行中', waiting: '等待中', completed: '已完成', approval: '待确认', attention: '需处理', cancelled: '已停止', failed: '失败',
  partial: '部分步骤失败，请核对结果后再使用。', connection: '暂时无法刷新任务，可重试连接。',
  cancel: '停止任务', approve: '验证调整', approvalScope: '仅根据此方案创建离线验证实验，不修改实盘策略，也不会下单。',
  result: '实验结果', returnDelta: '收益变化', drawdownDelta: '回撤变化', pp: '个百分点', snapshot: '历史区间对照，不代表未来表现。',
  taskError: '研究未完成，当前不能视为有效结果。', steps: '执行步骤',
  thinking: '思考强度', thinkingMode: '思考模式', thinkingHint: '仅对当前模型生效，默认遵循模型自身设置。', none: '无', minimal: '最低', max: '最高', default: '默认', low: '低', medium: '中', high: '高', xhigh: '更高', off: '关闭', on: '开启'
}
export default {
  'en-US': en, 'zh-CN': zh,
  'zh-TW': { ...zh, routingUnavailable: '本次意圖辨識未完成，分析尚未開始。已產生的模型用量會顯示在下方。', thinking: '思考強度', thinkingMode: '思考模式', thinkingHint: '僅對目前模型生效，預設遵循模型本身設定。', default: '預設', none: '無', minimal: '最低', max: '最高', off: '關閉', on: '開啟', model: 'AI 模型', retry: '重試', close: '關閉', reportDirect: '專業分析', usage: 'AI 用量', charged: '實際扣除 {count} 積分', attachment: '新增圖片或文件', localNote: '在本機解析，僅將選取文字隨訊息傳送，原檔不會上傳。不支援掃描件 OCR，也不會重新計算公式。', requestFailed: '本次請求未完成，模型呼叫可能已產生用量。請先查看歷史再重試，系統沒有自動重複請求。' },
  'ja-JP': { ...en, routingUnavailable: 'リクエストの意図を特定できず、分析は開始されていません。モデルの利用量が発生した場合は下に表示されます。', thinking: '思考の強度', thinkingMode: '思考モード', thinkingHint: '現在のモデルに適用されます。デフォルトではモデルの設定に従います。', default: 'デフォルト', none: 'なし', minimal: '最小', low: '低', medium: '中', high: '高', xhigh: '非常に高い', max: '最大', off: 'オフ', on: 'オン', model: 'AI モデル', close: '閉じる', retry: '再試行', reportDirect: '詳細分析', attachment: '画像・文書を追加', usage: 'AI 使用量' },
  'ko-KR': { ...en, routingUnavailable: '요청의 의도를 확인하지 못해 분석이 시작되지 않았습니다. 발생한 모델 사용량은 아래에 표시됩니다.', thinking: '사고 강도', thinkingMode: '사고 모드', thinkingHint: '현재 모델에 적용됩니다. 기본값은 모델 자체 설정을 따릅니다.', default: '기본값', none: '없음', minimal: '최소', low: '낮음', medium: '보통', high: '높음', xhigh: '매우 높음', max: '최대', off: '끄기', on: '켜기', model: 'AI 모델', close: '닫기', retry: '다시 시도', reportDirect: '전문 분석', attachment: '이미지 또는 문서 추가', usage: 'AI 사용량' }
}
