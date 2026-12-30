const { cloud, db, MOODS, todayString, normalizeQuote } = require('../_shared')

async function generate(date) {
  if (!process.env.DEEPSEEK_API_KEY) throw new Error('未配置 DEEPSEEK_API_KEY')
  const endpoint = `${(process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, '')}/chat/completions`
  const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` }, body: JSON.stringify({ model: process.env.DEEPSEEK_MODEL || 'deepseek-chat', temperature: 0.7, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: `为中国读者按六种心情写书籍摘句候选。必须只返回JSON对象，字段quotes为数组，每种心情恰好一条，字段 mood、quote、bookTitle、author、interpretation。摘句不超过${process.env.QUOTE_MAX_CHARS || 80}个汉字，解读不超过${process.env.INTERPRETATION_MAX_CHARS || 35}个汉字。不得声称无法核验的逐字引文是真实原文；选择公版经典，并将不确定性写入解读或来源说明。心情只允许：${MOODS.join('、')}。` }, { role: 'user', content: `生成日期 ${date} 的六条候选内容。` }] }) })
  if (!response.ok) throw new Error(`DeepSeek 请求失败: ${response.status} ${await response.text()}`)
  const payload = await response.json()
  const parsed = JSON.parse(payload.choices?.[0]?.message?.content || '{}')
  const items = Array.isArray(parsed.quotes) ? parsed.quotes : []
  const byMood = new Map(items.map((item) => [item.mood, item]))
  if (MOODS.some((mood) => !byMood.has(mood))) throw new Error('AI 未返回完整的六种心情')
  return MOODS.map((mood) => normalizeQuote(byMood.get(mood), date))
}

exports.main = async (event = {}) => {
  const { OPENID } = cloud.getWXContext()
  const scheduled = event.triggerName === 'dailyGenerate' || event.action === 'scheduled'
  if (!scheduled && (!process.env.ADMIN_OPENID || OPENID !== process.env.ADMIN_OPENID)) throw new Error('无权限生成内容')
  const date = event.date || todayString(new Date(Date.now() + 24 * 60 * 60 * 1000))
  const quotes = await generate(date)
  const collection = db.collection('daily_recommendations')
  for (const quote of quotes) {
    const existing = await collection.where({ date, mood: quote.mood }).limit(1).get()
    if (existing.data.length) await collection.doc(existing.data[0]._id).update({ data: { ...quote, updatedAt: db.serverDate() } })
    else await collection.add({ data: quote })
  }
  return { date, count: quotes.length }
}
