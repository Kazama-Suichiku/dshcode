import { gunzipSync, inflateRawSync } from 'node:zlib';

// Minimal, dependency-free archive extraction (ZIP + gzipped tar) using only
// Node built-ins. Only the single node binary entry is decompressed, and the
// archive's leading directory is dropped so the binary lands directly at
// sidecar/node/<bin>.

const ZIP_EOCD = 0x06054b50; // end of central directory
const ZIP_CDH = 0x02014b50; // central directory file header
const ZIP_LFH = 0x04034b50; // local file header

const readU16 = (buf, off) => buf.readUInt16LE(off);
const readU32 = (buf, off) => buf.readUInt32LE(off);

const basename = (name) => name.split('/').filter(Boolean).pop() ?? name;

function findEocd(buf) {
  const minStart = Math.max(0, buf.length - 0xffff - 22);
  for (let i = buf.length - 22; i >= minStart; i -= 1) {
    if (readU32(buf, i) === ZIP_EOCD) return i;
  }
  throw new Error('ZIP: end-of-central-directory record not found');
}

/**
 * Extract one entry from a ZIP archive by its basename (e.g. `node.exe`).
 * @param {Buffer} zipBuffer
 * @param {string} entryBasename
 * @returns {Buffer} decompressed entry bytes
 */
export function extractZipEntry(zipBuffer, entryBasename) {
  const eocd = findEocd(zipBuffer);
  const cdOffset = readU32(zipBuffer, eocd + 16);
  const total = readU16(zipBuffer, eocd + 10);
  let p = cdOffset;
  for (let i = 0; i < total; i += 1) {
    if (readU32(zipBuffer, p) !== ZIP_CDH) {
      throw new Error(`ZIP: expected central-directory header at offset ${p}`);
    }
    const method = readU16(zipBuffer, p + 10);
    const compSize = readU32(zipBuffer, p + 20);
    const nameLen = readU16(zipBuffer, p + 28);
    const extraLen = readU16(zipBuffer, p + 30);
    const commentLen = readU16(zipBuffer, p + 32);
    const localOffset = readU32(zipBuffer, p + 42);
    const name = zipBuffer.toString('utf8', p + 46, p + 46 + nameLen);
    if (basename(name) === entryBasename) {
      if (readU32(zipBuffer, localOffset) !== ZIP_LFH) {
        throw new Error(`ZIP: expected local file header for "${name}"`);
      }
      const lNameLen = readU16(zipBuffer, localOffset + 26);
      const lExtraLen = readU16(zipBuffer, localOffset + 28);
      const dataStart = localOffset + 30 + lNameLen + lExtraLen;
      const compressed = zipBuffer.subarray(dataStart, dataStart + compSize);
      if (method === 0) return Buffer.from(compressed); // stored
      if (method === 8) return inflateRawSync(compressed); // deflate
      throw new Error(`ZIP: unsupported compression method ${method} for "${name}"`);
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error(`ZIP: entry "${entryBasename}" not found`);
}

const TAR_BLOCK = 512;

/**
 * Extract one entry from a gzipped tar archive by its basename (e.g. `node`).
 * @param {Buffer} tarGzBuffer
 * @param {string} entryBasename
 * @returns {Buffer} entry bytes
 */
export function extractTarGzEntry(tarGzBuffer, entryBasename) {
  const buf = gunzipSync(tarGzBuffer);
  let off = 0;
  while (off + TAR_BLOCK <= buf.length) {
    const header = buf.subarray(off, off + TAR_BLOCK);
    if (header.every((b) => b === 0)) break; // two zero blocks end the archive
    const name = header.toString('utf8', 0, 100).replace(/\0.*$/, '');
    const prefix = header.toString('utf8', 345, 500).replace(/\0.*$/, '');
    const sizeStr = header.toString('utf8', 124, 136).replace(/\0.*$/, '').trim();
    const size = sizeStr === '' ? 0 : parseInt(sizeStr, 8);
    const typeflag = String.fromCharCode(header[156]);
    const fullName = prefix ? `${prefix}/${name}` : name;
    const dataStart = off + TAR_BLOCK;
    if ((typeflag === '0' || typeflag === '\0') && basename(fullName) === entryBasename) {
      return Buffer.from(buf.subarray(dataStart, dataStart + size));
    }
    off = dataStart + Math.ceil(size / TAR_BLOCK) * TAR_BLOCK;
  }
  throw new Error(`TAR: entry "${entryBasename}" not found`);
}
