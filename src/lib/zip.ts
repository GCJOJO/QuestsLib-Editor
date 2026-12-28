// Petit fichier zip sans compression, pour télécharger plusieurs fichiers d'un coup.

function crc32(bytes: Uint8Array): number {
    let crc = ~0;
    for (const byte of bytes) {
        crc ^= byte;
        for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return ~crc >>> 0;
}

export function zip(files: Record<string, string>): Blob {
    const encoder = new TextEncoder();
    const parts: Uint8Array<ArrayBuffer>[] = [];
    const directory: Uint8Array<ArrayBuffer>[] = [];
    const size = (list: Uint8Array[]) => list.reduce((n, p) => n + p.length, 0);
    const bytes = (...fields: [value: number, length: 2 | 4][]) => {
        const view = new DataView(new ArrayBuffer(fields.reduce((n, [, length]) => n + length, 0)));
        let at = 0;
        for (const [value, length] of fields) {
            if (length === 2) view.setUint16(at, value, true);
            else view.setUint32(at, value, true);
            at += length;
        }
        return new Uint8Array(view.buffer);
    };

    for (const [path, text] of Object.entries(files)) {
        const name = encoder.encode(path);
        const data = encoder.encode(text);
        // version, noms en UTF-8, sans compression, 1er janvier 1980
        const common = [[20, 2], [0x0800, 2], [0, 2], [0, 2], [0x21, 2], [crc32(data), 4], [data.length, 4], [data.length, 4], [name.length, 2], [0, 2]] as [number, 2 | 4][];
        directory.push(bytes([0x02014b50, 4], [20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [size(parts), 4]), name);
        parts.push(bytes([0x04034b50, 4], ...common), name, data);
    }
    const count = Object.keys(files).length;
    const end = bytes([0x06054b50, 4], [0, 2], [0, 2], [count, 2], [count, 2], [size(directory), 4], [size(parts), 4], [0, 2]);
    return new Blob([...parts, ...directory, end], { type: "application/zip" });
}
