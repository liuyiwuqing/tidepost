// 原创合成音效：纯 Node 生成 16kHz 单声道 PCM WAV，无第三方素材与依赖。
import { mkdirSync, writeFileSync } from 'node:fs'

const RATE = 16000
const TONES = {
  'tone-delivery.wav': [[659, 0.12], [880, 0.16]],
  'tone-whistle.wav': [[330, 0.18], [392, 0.2]],
  'tone-blocked.wav': [[180, 0.1]],
}

function wav(notes) {
  const samples = []
  for (const [freq, duration] of notes) {
    const n = Math.floor(RATE * duration)
    for (let i = 0; i < n; i += 1) {
      const t = i / RATE
      const attack = Math.min(1, t / 0.015)
      const release = Math.min(1, (duration - t) / 0.03)
      const amp = 0.18 * attack * release
      samples.push(Math.round(Math.sin(2 * Math.PI * freq * t) * amp * 32767))
    }
  }
  const data = Buffer.alloc(44 + samples.length * 2)
  data.write('RIFF', 0)
  data.writeUInt32LE(36 + samples.length * 2, 4)
  data.write('WAVEfmt ', 8)
  data.writeUInt32LE(16, 16)
  data.writeUInt16LE(1, 20)
  data.writeUInt16LE(1, 22)
  data.writeUInt32LE(RATE, 24)
  data.writeUInt32LE(RATE * 2, 28)
  data.writeUInt16LE(2, 32)
  data.writeUInt16LE(16, 34)
  data.write('data', 36)
  data.writeUInt32LE(samples.length * 2, 40)
  samples.forEach((v, i) => data.writeInt16LE(v, 44 + i * 2))
  return data
}

mkdirSync('native-assets', { recursive: true })
for (const [name, notes] of Object.entries(TONES)) {
  const data = wav(notes)
  writeFileSync('native-assets/' + name, data)
  console.log(name, data.length, 'bytes')
}
