const { cloud, db, todayString, requireAdmin } = require('../_shared')

exports.main = async (event = {}) => {
  const { OPENID } = cloud.getWXContext()
  const action = event.action || 'today'
  const collection = db.collection('daily_recommendations')
  if (action === 'today') {
    const date = todayString()
    const result = await collection.where({ date, status: 'published' }).get()
    return { date, items: result.data }
  }
  if (action === 'history') {
    const limit = Math.min(Math.max(Number(event.limit) || 30, 1), 100)
    const result = await collection.where({ status: 'published' }).orderBy('date', 'desc').limit(limit).get()
    return { items: result.data }
  }
  if (action === 'detail') {
    if (typeof event.id !== 'string' || !event.id) throw new Error('缺少内容 ID')
    const result = await collection.where({ _id: event.id, status: 'published' }).limit(1).get()
    return { item: result.data[0] || null }
  }
  if (action === 'adminList') {
    requireAdmin(OPENID)
    const date = event.date || todayString()
    const result = await collection.where({ date }).get()
    return { items: result.data }
  }
  if (action === 'adminUpdate') {
    requireAdmin(OPENID)
    const { id, quote, bookTitle, author, interpretation, status } = event
    if (!id) throw new Error('缺少内容 ID')
    const patch = { updatedAt: db.serverDate() }
    if (quote !== undefined) patch.quote = String(quote).trim().slice(0, Number(process.env.QUOTE_MAX_CHARS || 80))
    if (bookTitle !== undefined) patch.bookTitle = String(bookTitle).trim()
    if (author !== undefined) patch.author = String(author).trim()
    if (interpretation !== undefined) patch.interpretation = String(interpretation).trim().slice(0, Number(process.env.INTERPRETATION_MAX_CHARS || 35))
    if (status && ['published', 'withdrawn'].includes(status)) patch.status = status
    await collection.doc(id).update({ data: patch })
    return { ok: true }
  }
  if (action === 'adminDelete') {
    requireAdmin(OPENID)
    if (!event.id) throw new Error('缺少内容 ID')
    await collection.doc(event.id).remove()
    return { ok: true }
  }
  throw new Error('不支持的操作')
}
