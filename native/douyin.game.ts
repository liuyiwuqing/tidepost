// 潮汐邮局 · 抖音原生入口（仅 tt API，无 DOM/BOM）
import { mount, type HostInfo, type NativeHost, type TouchLike } from '../src/native-runtime.ts'

type Touch = { screenX: number, screenY: number, identifier?: number }
type Metrics = HostInfo & {
  windowWidth: number
  windowHeight: number
  pixelRatio?: number
}
interface DouyinHost extends NativeHost<Touch> {
  getSystemInfoSync(): Metrics
}
declare const tt: DouyinHost

mount(tt, tt.getSystemInfoSync(), (t): TouchLike => ({ x: t.screenX, y: t.screenY, identifier: t.identifier }))
