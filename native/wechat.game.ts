// 潮汐邮局 · 微信原生入口（仅 wx API，无 DOM/BOM）
import { mount, type HostInfo, type NativeHost, type TouchLike } from '../src/native-runtime.ts'

type Touch = { clientX: number, clientY: number, identifier?: number }
type Metrics = HostInfo & {
  windowWidth: number
  windowHeight: number
  pixelRatio?: number
}
interface WechatHost extends NativeHost<Touch> {
  getWindowInfo(): Metrics
}
declare const wx: WechatHost

mount(wx, wx.getWindowInfo(), (t): TouchLike => ({ x: t.clientX, y: t.clientY, identifier: t.identifier }))
