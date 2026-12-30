const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const MOODS = ['治愈', '迷茫', '孤独', '成长', '勇气', '平静']
const MAX_QUOTE = Number(process.env.QUOTE_MAX_CHARS || 80)
const MAX_INTERPRETATION = Number(process.env.INTERPRETATION_MAX_CHARS || 35)

function requireAdmin(openid) {
  if (!process.env.ADMIN_OPENID || openid !== process.env.ADMIN_OPENID) throw new Error('无管理员权限')
}
function todayString(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: process.env.GENERATION_TIMEZONE || 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}
function cleanText(value, max) { return String(value || '').trim().slice(0, max) }
function normalizeQuote(item, date) {
  if (!item || !MOODS.includes(item.mood) || !item.quote || !item.bookTitle || !item.author) throw new Error('AI 返回字段不完整')
  return { date, mood: item.mood, quote: cleanText(item.quote, MAX_QUOTE), bookTitle: cleanText(item.bookTitle, 80), author: cleanText(item.author, 60), interpretation: cleanText(item.interpretation, MAX_INTERPRETATION), status: 'published', sourceType: 'ai_generated', createdAt: db.serverDate(), updatedAt: db.serverDate() }
}
async function getCollection(name) { return db.collection(name) }
module.exports = { cloud, db, _, MOODS, todayString, cleanText, normalizeQuote, requireAdmin }
