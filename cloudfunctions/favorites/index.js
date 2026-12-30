const { cloud, db } = require('../_shared')
exports.main = async (event = {}) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) throw new Error('请先登录微信')
  const collection = db.collection('favorites')
  if (event.action === 'listQuotes') {
    const result = await collection.where({ openid: OPENID }).orderBy('createdAt', 'desc').limit(30).get()
    const ids = result.data.map((item) => item.recommendationId)
    if (!ids.length) return { items: [] }
    const quotes = await db.collection('daily_recommendations')
      .where({ _id: db.command.in(ids), status: 'published' })
      .limit(ids.length)
      .get()
    const byId = new Map(quotes.data.map((item) => [item._id, item]))
    return { items: ids.map((id) => byId.get(id)).filter(Boolean) }
  }
  if (event.action === 'list') {
    const result = await collection.where({ openid: OPENID }).orderBy('createdAt', 'desc').limit(100).get()
    return { items: result.data }
  }
  if (event.action === 'toggle') {
    if (!event.recommendationId) throw new Error('缺少推荐内容 ID')
    const existing = await collection.where({ openid: OPENID, recommendationId: event.recommendationId }).limit(1).get()
    if (existing.data.length) {
      await collection.doc(existing.data[0]._id).remove()
      return { favorited: false }
    }
    await collection.add({ data: { openid: OPENID, recommendationId: event.recommendationId, createdAt: db.serverDate() } })
    return { favorited: true }
  }
  throw new Error('不支持的操作')
}
