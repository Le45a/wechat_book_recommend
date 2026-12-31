const defaultBackgrounds = {
  治愈: '/assets/backgrounds/healing.svg',
  迷茫: '/assets/backgrounds/lost.svg',
  孤独: '/assets/backgrounds/alone.svg',
  成长: '/assets/backgrounds/growth.svg',
  勇气: '/assets/backgrounds/courage.svg',
  平静: '/assets/backgrounds/calm.svg'
}

const defaultPhotoContrast = { ink: 'light', shade: 0.62 }
// Packaged SVGs have a preset for devices that cannot sample SVG pixels.
const defaultMoodContrast = {
  治愈: { ink: 'light', shade: 0.54 },
  迷茫: { ink: 'light', shade: 0.58 },
  孤独: { ink: 'light', shade: 0.47 },
  成长: { ink: 'dark', shade: 0.67 },
  勇气: { ink: 'light', shade: 0.60 },
  平静: { ink: 'dark', shade: 0.61 }
}

function measurePhotoContrast(canvas, image, viewportRatio) {
  const { width, height } = canvas
  // Sample the same centered cover crop that appears on screen.
  const cropWidth = Math.min(image.width, image.height * viewportRatio)
  const cropHeight = Math.min(image.height, image.width / viewportRatio)
  const context = canvas.getContext('2d')
  context.fillStyle = '#151815'
  context.fillRect(0, 0, width, height)
  context.drawImage(image,
    (image.width - cropWidth) / 2, (image.height - cropHeight) / 2, cropWidth, cropHeight,
    0, 0, width, height)
  const { data } = context.getImageData(0, 0, width, height)

  let quoteBrightness = 0
  let quotePixels = 0
  let darkestChannel = 255
  let brightestChannel = 0
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      darkestChannel = Math.min(darkestChannel, r, g, b)
      brightestChannel = Math.max(brightestChannel, r, g, b)
      if (x >= width * 0.07 && x < width * 0.8 && y >= height * 0.28 && y < height * 0.63) {
        quoteBrightness += 0.2126 * r + 0.7152 * g + 0.0722 * b
        quotePixels += 1
      }
    }
  }

  const darkInk = quoteBrightness / quotePixels >= 155
  const neededShade = darkInk
    ? (175 - darkestChannel) / (255 - darkestChannel)
    : 1 - 103 / brightestChannel
  return {
    ink: darkInk ? 'dark' : 'light',
    shade: Math.min(0.74, Math.max(0.2, neededShade + 0.04))
  }
}

const quotes = {
  治愈: { quote: '慢慢来，很多事情自会变好。', book: '小王子', author: '圣埃克苏佩里', interpretation: '给自己一点时间，答案会慢慢出现。' },
  迷茫: { quote: '迷茫不是停下，而是在寻找方向。', book: '月亮与六便士', author: '毛姆', interpretation: '暂时看不清，也不代表走错了。' },
  孤独: { quote: '一个人也可以很好。', book: '瓦尔登湖', author: '梭罗', interpretation: '独处也可以成为认识自己的时刻。' },
  成长: { quote: '生活总会在不经意间，给出温柔的回答。', book: '人生海海', author: '麦家', interpretation: '成长往往发生在回头看的时候。' },
  勇气: { quote: '勇者并非无惧，而是带着恐惧前行。', book: '论勇气', author: '塞涅卡', interpretation: '勇气不是没有害怕，而是仍然选择向前。' },
  平静: { quote: '心安处，便是吾乡。', book: '定风波', author: '苏轼', interpretation: '先安顿好自己，再面对世界。' }
}

Page({
  data: {
    mode: 'standard',
    nightMode: false,
    nightColors: {
      治愈: '#a8bf94',
      迷茫: '#9bb6d3',
      孤独: '#b7a2d3',
      成长: '#a5c8a3',
      勇气: '#dcab87',
      平静: '#91c6c4'
    },
    activeTab: 'today',
    tabs: [
      { id: 'today', icon: '▦', label: '今日' },
      { id: 'history', icon: '▤', label: '往期' },
      { id: 'favorites', icon: '☆', label: '收藏' },
      { id: 'profile', icon: '♙', label: '我的' }
    ],
    listItems: [],
    listMessage: '',
    sharedDate: '',
    selectedMood: '治愈',
    moods: [{ name: '治愈', icon: '◌' }, { name: '迷茫', icon: '☁' }, { name: '孤独', icon: '☾' }, { name: '成长', icon: '♧' }, { name: '勇气', icon: '⌃' }, { name: '平静', icon: '≋' }],
    currentQuote: quotes.治愈,
    dailyQuotes: {},
    currentBackground: `url("${defaultBackgrounds.治愈}") center / cover no-repeat`,
    photoContrast: defaultPhotoContrast,
    showInterpretation: true,
    favorited: false,
    favoriteStates: {},
    backgroundConfigOpen: false,
    backgroundOptions: [],
    dateLabel: ''
  },
  async onLoad(options = {}) {
    const savedMode = wx.getStorageSync('view-mode')
    this.setData({
      mode: !options.quoteId && savedMode === 'immersive' ? 'immersive' : 'standard',
      nightMode: wx.getStorageSync('night-mode') === true,
      showInterpretation: !wx.getStorageSync('hide-interpretation')
    })
    this.loadBackground()
    await this.loadToday()
    if (options.quoteId) await this.loadSharedQuote(options.quoteId)
  },
  async loadSharedQuote(id) {
    try {
      const { result } = await wx.cloud.callFunction({ name: 'quotes', data: { action: 'detail', id } })
      const quote = result.item
      if (!quote) throw new Error('书摘已下架')
      this.setData({
        currentQuote: { ...quote, book: quote.bookTitle },
        selectedMood: quote.mood,
        sharedDate: quote.date,
        favorited: !!this.data.favoriteStates[quote._id]
      }, () => this.loadBackground())
    } catch (error) {
      wx.showToast({ title: '分享的书摘暂不可用', icon: 'none' })
    }
  },
  checkShare() {
    if (!this.data.currentQuote._id) wx.showToast({ title: '书摘同步后即可分享', icon: 'none' })
  },
  copyQuote(event) {
    const { quoteIndex } = event.currentTarget.dataset
    const item = quoteIndex === undefined ? this.data.currentQuote : this.data.listItems[quoteIndex]
    const quote = item && item.quote && item.quote.trim()
    if (!quote) {
      wx.showToast({ title: '暂无可复制的书摘', icon: 'none' })
      return
    }

    const book = item.bookTitle || item.book
    const source = [book && '《' + book + '》', item.author].filter(Boolean).join(' ')
    wx.setClipboardData({
      data: source ? quote + '\n—— ' + source : quote,
      fail: () => wx.showToast({ title: '复制失败，请重试', icon: 'none' })
    })
  },
  onShareAppMessage(event) {
    const quote = this.data.currentQuote
    if (event.from === 'button' && quote._id) {
      return {
        title: quote.quote,
        path: '/pages/index/index?quoteId=' + encodeURIComponent(quote._id)
      }
    }
    return { title: '书间一刻', path: '/pages/index/index' }
  },
  async selectTab(event) {
    const activeTab = event.currentTarget.dataset.tab
    const request = (this.tabRequest || 0) + 1
    this.tabRequest = request
    const isList = activeTab === 'history' || activeTab === 'favorites'
    this.setData({ activeTab, listItems: [], listMessage: isList ? '加载中…' : '' })
    wx.pageScrollTo({ scrollTop: 0, duration: 0 })
    if (!isList) return
    try {
      const { result } = await wx.cloud.callFunction(activeTab === 'history'
        ? { name: 'quotes', data: { action: 'history', limit: 30 } }
        : { name: 'favorites', data: { action: 'listQuotes' } })
      if (request !== this.tabRequest) return
      const listItems = result.items
      const favoriteStates = { ...this.data.favoriteStates }
      if (activeTab === 'favorites') {
        listItems.forEach((item) => { favoriteStates[item._id] = true })
      }
      this.setData({
        listItems,
        listMessage: listItems.length ? '' : '暂无内容',
        favoriteStates,
        favorited: !!favoriteStates[this.data.currentQuote._id]
      })
    } catch (error) {
      if (request === this.tabRequest) this.setData({ listMessage: '加载失败，点击底部入口重试' })
    }
  },
  async loadToday() { try { const result = await wx.cloud.callFunction({ name: 'quotes', data: { action: 'today' } }); const rows = result.result.items || []; const dailyQuotes = {}; rows.forEach((row) => { dailyQuotes[row.mood] = { ...row, book: row.bookTitle, interpretation: row.interpretation || '' } }); if (Object.keys(dailyQuotes).length) this.setData({ dailyQuotes, currentQuote: dailyQuotes[this.data.selectedMood] || this.data.currentQuote, dateLabel: result.result.date }) } catch (error) { wx.showToast({ title: '今日内容暂不可用', icon: 'none' }) } },
  selectMood(e) {
    const mood = e.currentTarget.dataset.mood
    const quote = this.data.dailyQuotes[mood] || quotes[mood]
    this.setData({
      selectedMood: mood,
      sharedDate: '',
      currentQuote: { ...quote, book: quote.bookTitle || quote.book },
      favorited: !!this.data.favoriteStates[quote._id]
    }, () => this.loadBackground())
  },
  loadBackground() {
    const mood = this.data.selectedMood
    const customPath = wx.getStorageSync('mood-bg-' + mood)
    const imagePath = customPath || defaultBackgrounds[mood]
    const request = (this.backgroundRequest || 0) + 1
    this.backgroundRequest = request
    this.setData({
      currentBackground: `#151815 url("${imagePath}") center / cover no-repeat`,
      photoContrast: customPath ? defaultPhotoContrast : (defaultMoodContrast[mood] || defaultPhotoContrast)
    })
    if (this.data.mode !== 'immersive' || this.data.nightMode || !wx.createOffscreenCanvas) return

    try {
      const { windowWidth, windowHeight } = wx.getWindowInfo()
      const viewportRatio = windowWidth / windowHeight
      const canvas = wx.createOffscreenCanvas({ type: '2d', width: 48, height: 80 })
      const image = canvas.createImage()
      image.onload = () => {
        if (request !== this.backgroundRequest || this.data.mode !== 'immersive' || this.data.nightMode) return
        try {
          this.setData({ photoContrast: measurePhotoContrast(canvas, image, viewportRatio) })
        } catch (error) {
          // Keep the high-contrast fallback when pixel sampling is unavailable.
        }
      }
      image.src = imagePath
    } catch (error) {
      // Some runtimes cannot decode the background in an offscreen canvas.
    }
  },
  setStandard() { this.setData({ mode: 'standard' }); wx.setStorageSync('view-mode', 'standard') },
  setImmersive() {
    if (this.data.mode === 'immersive') return
    this.setData({ mode: 'immersive' }, () => this.loadBackground())
    wx.setStorageSync('view-mode', 'immersive')
  },
  async toggleFavorite() {
    const id = this.data.currentQuote._id
    if (!id) return wx.showToast({ title: '内容尚未同步', icon: 'none' })
    if (this.favoritePending) return
    this.favoritePending = true
    try {
      const { result } = await wx.cloud.callFunction({
        name: 'favorites',
        data: { action: 'toggle', recommendationId: id }
      })
      const favoriteStates = { ...this.data.favoriteStates, [id]: result.favorited }
      this.setData({ favoriteStates, favorited: !!favoriteStates[this.data.currentQuote._id] })
      wx.showToast({ title: result.favorited ? '已收藏' : '已取消收藏', icon: 'success' })
    } catch (error) {
      wx.showToast({ title: '收藏失败，请重试', icon: 'none' })
    } finally {
      this.favoritePending = false
    }
  },
  toggleNightMode(event) {
    const nightMode = event.detail.value
    this.setData({ nightMode }, () => {
      if (this.data.mode === 'immersive') this.loadBackground()
    })
    wx.setStorageSync('night-mode', nightMode)
  },
  toggleInterpretation(e) { this.setData({ showInterpretation: e.detail.value }); wx.setStorageSync('hide-interpretation', !e.detail.value) },
  toggleBackgroundConfig() {
    const backgroundConfigOpen = !this.data.backgroundConfigOpen
    if (backgroundConfigOpen) this.loadBackgroundOptions()
    this.setData({ backgroundConfigOpen })
  },
  loadBackgroundOptions() {
    const backgroundOptions = this.data.moods.map(({ name }) => {
      const localPath = wx.getStorageSync('mood-bg-' + name)
      return { name, custom: !!localPath, image: localPath || defaultBackgrounds[name] }
    })
    this.setData({ backgroundOptions })
  },
  chooseBackground(event) {
    const { mood } = event.currentTarget.dataset
    if (!defaultBackgrounds[mood]) return
    const key = 'mood-bg-' + mood
    const fs = wx.getFileSystemManager()
    const showError = () => wx.showToast({ title: '图片保存失败', icon: 'none' })
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: ({ tempFiles }) => {
        fs.saveFile({
          tempFilePath: tempFiles[0].tempFilePath,
          success: ({ savedFilePath }) => {
            let previous
            try {
              previous = wx.getStorageSync(key)
              wx.setStorageSync(key, savedFilePath)
            } catch (error) {
              fs.unlink({ filePath: savedFilePath })
              showError()
              return
            }
            if (previous && previous !== savedFilePath) fs.unlink({ filePath: previous })
            this.loadBackgroundOptions()
            this.loadBackground()
            wx.showToast({ title: '已保存到本地', icon: 'success' })
          },
          fail: showError
        })
      },
      fail: (error) => {
        if (!/cancel/i.test(error.errMsg || '')) {
          wx.showToast({ title: '无法选择图片', icon: 'none' })
        }
      }
    })
  },
  resetBackground(event) {
    const { mood } = event.currentTarget.dataset
    if (!defaultBackgrounds[mood]) return
    const key = 'mood-bg-' + mood
    let previous
    try {
      previous = wx.getStorageSync(key)
      wx.removeStorageSync(key)
    } catch (error) {
      wx.showToast({ title: '恢复默认失败', icon: 'none' })
      return
    }
    if (previous) wx.getFileSystemManager().unlink({ filePath: previous })
    this.loadBackgroundOptions()
    this.loadBackground()
    wx.showToast({ title: '已恢复默认', icon: 'success' })
  }
})
