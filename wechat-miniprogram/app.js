App({
  globalData: {
    appName: '拼豆小工坊',
    version: '0.1.0'
  },

  onLaunch() {
    // Share configuration is not needed for the first render. Deferring it
    // avoids adding another native bridge call while the simulator boots.
    setTimeout(() => wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    }), 200);
  }
});
