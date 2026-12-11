const translations = {
  'en-US': { positions: 'Positions updated {time}', balance: 'Balance updated {time}', syncing: 'Syncing…', failed: 'Update failed · last snapshot retained', waiting: 'Waiting for account data' },
  'zh-CN': { positions: '持仓同步于 {time}', balance: '余额同步于 {time}', syncing: '同步中…', failed: '同步失败 · 保留上次数据', waiting: '等待账户数据' },
  'zh-TW': { positions: '持倉同步於 {time}', balance: '餘額同步於 {time}', syncing: '同步中…', failed: '同步失敗 · 保留上次資料', waiting: '等待帳戶資料' },
  'ja-JP': { positions: 'ポジション更新 {time}', balance: '残高更新 {time}', syncing: '同期中…', failed: '更新失敗 · 前回のデータを表示', waiting: '口座データを待機中' },
  'ko-KR': { positions: '포지션 업데이트 {time}', balance: '잔액 업데이트 {time}', syncing: '동기화 중…', failed: '업데이트 실패 · 이전 데이터 유지', waiting: '계좌 데이터 대기 중' }
}
export default Object.fromEntries(['en-US', 'zh-CN', 'zh-TW', 'de-DE', 'fr-FR', 'ja-JP', 'ko-KR', 'ru-RU', 'th-TH', 'vi-VN', 'ar-SA'].map(lang => [
  lang, Object.fromEntries(Object.entries(translations[lang] || translations['en-US']).map(([key, value]) => ['tradeSync.' + key, value]))
]))
