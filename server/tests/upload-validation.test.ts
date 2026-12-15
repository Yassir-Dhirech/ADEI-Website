import express from 'express';
import request from 'supertest';
import fs from 'fs';
import { upload, validateUploadedFiles } from '../config/upload';
import { errorMiddleware } from '../middleware/errorHandler';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aZsAAAAASUVORK5CYII=', 'base64');
const pdf = Buffer.from('%PDF-1.7\nDocument de test\n%%EOF');

function makeWordDocument(): Buffer {
  const entries: Array<[string, string]> = [
    ['[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
    ['word/document.xml', '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body/></w:document>']
  ];
  const local: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, content] of entries) {
    const filename = Buffer.from(name);
    const data = Buffer.from(content);
    let crc = 0xffffffff;
    for (const byte of data) {
      crc ^= byte;
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    crc = (crc ^ 0xffffffff) >>> 0;
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt32LE(crc, 14);
    header.writeUInt32LE(data.length, 18);
    header.writeUInt32LE(data.length, 22);
    header.writeUInt16LE(filename.length, 26);
    const directory = Buffer.alloc(46);
    directory.writeUInt32LE(0x02014b50, 0);
    directory.writeUInt16LE(20, 4);
    directory.writeUInt16LE(20, 6);
    directory.writeUInt32LE(crc, 16);
    directory.writeUInt32LE(data.length, 20);
    directory.writeUInt32LE(data.length, 24);
    directory.writeUInt16LE(filename.length, 28);
    directory.writeUInt32LE(offset, 42);
    local.push(header, filename, data);
    central.push(directory, filename);
    offset += header.length + filename.length + data.length;
  }
  const centralData = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralData.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, centralData, end]);
}

const app = express();
app.post('/upload', upload.fields([{ name: 'image', maxCount: 1 }, { name: 'document', maxCount: 1 }]),
  validateUploadedFiles, (req, res) => {
    const files = Object.values(req.files as Record<string, Express.Multer.File[]>).flat();
    const names = files.map((file) => file.filename);
    for (const file of files) fs.unlinkSync(file.path);
    res.json({ names });
  });
app.use(errorMiddleware);

describe('Validation des fichiers envoyés', () => {
  test('accepte une image et génère un nom aléatoire', async () => {
    const res = await request(app).post('/upload')
      .attach('image', png, { filename: 'photo.PNG', contentType: 'image/png' }).expect(200);
    expect(res.body.names[0]).toMatch(/^[0-9a-f-]{36}\.png$/);
  });

  test('accepte les documents PDF et texte valides', async () => {
    await request(app).post('/upload').attach('document', pdf, { filename: 'cours.pdf', contentType: 'application/pdf' }).expect(200);
    await request(app).post('/upload').attach('document', Buffer.from('Bonjour\n'), { filename: 'cours.txt', contentType: 'text/plain' }).expect(200);
  });

  test('accepte un document Word Open XML valide', async () => {
    await request(app).post('/upload').attach('document', makeWordDocument(), {
      filename: 'cours.docx', contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    }).expect(200);
  });

  test('refuse un document dans un champ image', async () => {
    await request(app).post('/upload').attach('image', pdf, { filename: 'cours.pdf', contentType: 'application/pdf' }).expect(400);
  });

  test('refuse un contenu falsifié ou une extension trompeuse', async () => {
    await request(app).post('/upload').attach('image', pdf, { filename: 'photo.png', contentType: 'image/png' }).expect(400);
    await request(app).post('/upload').attach('image', png, { filename: 'photo.pnghtml', contentType: 'image/png' }).expect(400);
    await request(app).post('/upload').attach('document', Buffer.from([0, 1, 2]), { filename: 'texte.txt', contentType: 'text/plain' }).expect(400);
    await request(app).post('/upload').attach('document', Buffer.from('PK\x03\x04not a word document'), {
      filename: 'archive.docx', contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    }).expect(400);
  });

  test('refuse les fichiers dépassant 10 Mo', async () => {
    await request(app).post('/upload').attach('document', Buffer.alloc(10 * 1024 * 1024 + 1, 65), {
      filename: 'trop-long.txt', contentType: 'text/plain'
    }).expect(413);
  });
});
