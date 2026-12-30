App({
  globalData: {
    defaultMode: 'standard',
    envId: '填写你的云开发环境ID'
  },
  onLaunch() {
    if (wx.cloud) wx.cloud.init({ env: this.globalData.envId || undefined, traceUser: true })
  }
})
