import { deflateSync } from 'node:zlib';

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(name, data) {
  const content = Buffer.concat([Buffer.from(name), data]);
  const info = Buffer.alloc(8);
  info.writeUInt32BE(data.length, 0);
  info.writeUInt32BE(crc32(content), 4);
  return Buffer.concat([info.subarray(0, 4), content, info.subarray(4)]);
}

export function makeIcon(size, color) {
  const bg = Buffer.from(color.slice(1), 'hex');
  const fg = bg[0] * 0.299 + bg[1] * 0.587 + bg[2] * 0.114 > 160 ? [23, 28, 40] : [255, 255, 255];
  const pixels = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;
      const bubble = nx >= 0.27 && nx <= 0.73 && ny >= 0.29 && ny <= 0.62;
      const tail = nx >= 0.33 && nx <= 0.49 && ny > 0.62 && ny <= 0.78 - (nx - 0.33);
      const dash = nx >= 0.36 && nx <= (ny > 0.48 ? 0.57 : 0.64) &&
        ((ny >= 0.38 && ny <= 0.42) || (ny >= 0.49 && ny <= 0.53));
      const ink = (bubble || tail) && !dash ? fg : bg;
      pixels.set(ink, y * (size * 3 + 1) + x * 3 + 1);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0)),
  ]);
}
