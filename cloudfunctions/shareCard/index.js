const { cloud, db } = require('../_shared')
exports.main = async (event = {}) => {
  if (!event.recommendationId) throw new Error('缺少推荐内容 ID')
  const quote = await db.collection('daily_recommendations').doc(event.recommendationId).get()
  const page = event.page || 'pages/index/index'
  const result = await cloud.openapi.wxacode.getUnlimited({ scene: `q=${event.recommendationId}`, page, checkPath: false, envVersion: process.env.MINIPROGRAM_ENV_VERSION || 'release', width: 430 })
  return { quote: quote.data, qrCodeBuffer: result.buffer }
}
