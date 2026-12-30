/* CloudBase web SDK must be configured with the user's CloudBase env ID.
   Admin identity is enforced again by the quotes cloud function via ADMIN_OPENID. */
const app = window.cloudbase && window.cloudbase.init({ env: window.ADMIN_CONFIG && window.ADMIN_CONFIG.envId || '' })
const dateInput = document.querySelector('#date')
const cards = document.querySelector('#cards')
const notice = document.querySelector('#notice')
dateInput.value = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
async function call(name, data) { if (!app) throw new Error('CloudBase Web SDK 未加载'); const result = await app.callFunction({ name, data }); return result.result }
function showError(error) { notice.textContent = error.message || '操作失败'; notice.classList.add('error') }
async function load() {
  try {
    notice.textContent = '正在读取…'
    const result = await call('quotes', { action: 'adminList', date: dateInput.value })
    cards.innerHTML = result.items.map((item) => `<article class="card" data-id="${esc(item._id)}"><h2>${esc(item.mood)} <span class="status">${item.status === 'published' ? '已发布' : '已撤回'}</span></h2><label>摘录<textarea data-field="quote">${esc(item.quote)}</textarea></label><label>书名<input data-field="bookTitle" value="${esc(item.bookTitle)}"></label><label>作者<input data-field="author" value="${esc(item.author)}"></label><label>AI 解读<textarea data-field="interpretation">${esc(item.interpretation)}</textarea></label><div class="actions"><button data-action="save">保存修改</button><button data-action="toggle">${item.status === 'published' ? '撤回' : '发布'}</button><button data-action="delete">删除</button></div></article>`).join('') || '<p>当天尚无内容。</p>'
    notice.textContent = `读取完成：${result.items.length} 条`
  } catch (error) { showError(error) }
}
cards.addEventListener('click', async (event) => {
  const action = event.target.dataset.action
  if (!action) return
  const card = event.target.closest('.card')
  const id = card.dataset.id
  try {
    if (action === 'save') {
      const data = { action: 'adminUpdate', id }
      card.querySelectorAll('[data-field]').forEach((el) => { data[el.dataset.field] = el.value })
      await call('quotes', data)
    } else if (action === 'toggle') {
      const status = card.querySelector('.status').textContent === '已发布' ? 'withdrawn' : 'published'
      await call('quotes', { action: 'adminUpdate', id, status })
    } else if (action === 'delete') {
      if (!window.confirm('确定删除这条推荐吗？')) return
      await call('quotes', { action: 'adminDelete', id })
    }
    await load()
  } catch (error) { showError(error) }
})
document.querySelector('#load').addEventListener('click', load)
document.querySelector('#reload').addEventListener('click', load)
document.querySelector('#generate').addEventListener('click', async () => { try { notice.textContent = '正在生成次日内容…'; const result = await call('generateDaily', { date: dateInput.value }); notice.textContent = `已生成 ${result.count} 条`; await load() } catch (error) { showError(error) } })
