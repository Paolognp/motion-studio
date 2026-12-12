import { expect, test } from 'vitest'
import { commands, ffLimit, runTool } from '../../src/core/ffmpeg'
const video = {
  streams: [{ codec_type: 'video', codec_name: 'h264', height: 1080, width: 1920 }],
  format: { duration: '5', format_name: 'mov' },
}
const wav = {
  streams: [{ codec_type: 'audio', codec_name: 'pcm_s16le' }],
  format: { duration: '5', format_name: 'wav' },
}
const movie = { ...video, streams: [...video.streams, ...wav.streams] }

test('trim re-encodes a bounded interval, protecting original source paths', () => {
  const [cmd] = commands({ format: 'mp4', op: 'trim', start: 1, duration: 2 }, [movie])
  expect(cmd).toContain('libx264')
  expect(cmd).toContain('aac')
  expect(cmd.slice(0, 8)).toEqual([
    '-ss',
    '1',
    '-protocol_whitelist',
    'file',
    '-i',
    '/input/media0',
    '-t',
    '2',
  ])
  expect(cmd.at(-1)).toBe('result.mp4')
})
test('reject invalid ranges and missing required streams', () => {
  expect(() => commands({ format: 'mp4', op: 'trim', duration: 0 }, [movie])).toThrow()
  expect(() => commands({ format: 'mp4', op: 'trim', start: -1 }, [movie])).toThrow()
  expect(() => commands({ format: 'mp4', op: 'resize', width: 721 }, [movie])).toThrow()
  expect(() => commands({ format: 'mp4', op: 'concat' }, [movie])).toThrow()
  expect(() => commands({ format: 'wav', op: 'extract' }, [video])).toThrow()
  expect(() => commands({ format: 'mp4', op: 'combine' }, [video, video])).toThrow()
  expect(() => commands({ format: 'webm', op: 'proxy', height: 2000 }, [video])).toThrow()
})
test('proxy video references only one silent stream and limits GOP length', () => {
  const [cmd] = commands({ format: 'webm', op: 'proxy', height: 360 }, [movie])
  expect(cmd).toContain('libvpx')
  expect(cmd).toContain('-an')
  expect(cmd).not.toContain('0:a:0')
  expect(cmd[cmd.indexOf('-g') + 1]).toBe('12')
})
test('delivering MP4 with a separate PCM buffer copies the existing AVC track', () => {
  const [cmd] = commands({ op: 'mux', format: 'mp4' }, [video, wav])
  expect(cmd).toContain('copy')
  expect(cmd).toContain('1:a:0')
  expect(cmd).not.toContain('libx264')
})
test('concatenating silent video and a movie pads the missing audio only', () => {
  const [cmd] = commands({ op: 'concat', format: 'mp4' }, [video, movie])
  expect(cmd.join(' ')).toContain('anullsrc')
  expect(cmd.join(' ')).toContain('[1:a:0]')
  expect(cmd.join(' ')).toContain('concat=n=2:v=1:a=1')
})
test('empty, oversized and cancelled jobs stop before worker allocation', async () => {
  const options = { op: 'convert', format: 'mp4' } as const
  await expect(runTool([new Blob()], options)).rejects.toThrow('0 B')
  await expect(runTool([{ size: ffLimit + 1 } as Blob], options)).rejects.toThrow('512 MiB')
  await expect(runTool([new Blob(['x'])], { ...options, signal: AbortSignal.abort() })).rejects.toMatchObject(
    { name: 'AbortError' },
  )
})
