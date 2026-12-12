import { end, makeClip, type Clip, type Sequence } from './model'
function timestamp(value: string) {
  const parts = value.replace(',', '.').split(':').map(Number)
  return parts.reduce((a, b) => a * 60 + b, 0)
}
export function readCaptions(data: string, s: Sequence) {
  const result: Clip[] = []
  for (const block of data
    .replace(/^\uFEFF/, '')
    .replace(/\r/g, '')
    .trim()
    .split(/\n\s*\n/)) {
    const lines = block.split('\n'),
      i = lines.findIndex((l) => l.includes('-->'))
    if (i < 0) continue
    const range = lines[i].match(
      /^\s*((?:\d+:)?\d{2}:\d{2}[.,]\d{3})\s+-->\s+((?:\d+:)?\d{2}:\d{2}[.,]\d{3})/,
    )
    if (!range) throw Error('SRT/VTT · ' + lines[i])
    const [a, b] = range.slice(1).map((v) => Math.round(timestamp(v) * s.fps))
    const text = lines
      .slice(i + 1)
      .join('\n')
      .replace(/<[^>]*>/g, '')
      .trim()
    if (b <= a || !text || b > 1e8) throw Error('SRT/VTT · ' + lines[i])
    result.push({
      ...makeClip('caption', text.slice(0, 36), a, b - a),
      text,
      bg: '#12141edd',
      fontSize: Math.round(s.height * 0.052),
      y: Math.round(s.height * 0.36),
    })
  }
  if (!result.length || result.length > 5000) throw Error('SRT/VTT · 1–5000')
  return result
}
export function writeCaptions(clips: Clip[], fps: number, vtt = false) {
  const time = (f: number) => {
    const ms = Math.round((f * 1000) / fps)
    return (
      [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
        .map((n) => String(n).padStart(2, '0'))
        .join(':') +
      (vtt ? '.' : ',') +
      String(ms % 1000).padStart(3, '0')
    )
  }
  return (
    (vtt ? 'WEBVTT\n\n' : '') +
    [...clips]
      .sort((a, b) => a.start - b.start)
      .map(
        (c, i) => (vtt ? '' : i + 1 + '\n') + time(c.start) + ' --> ' + time(end(c)) + '\n' + c.text + '\n',
      )
      .join('\n')
  )
}
