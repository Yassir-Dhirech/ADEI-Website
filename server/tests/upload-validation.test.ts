import fs from 'fs';
import os from 'os';
import path from 'path';
import { Request, Response, NextFunction } from 'express';
import { validateUploadedFiles } from '../config/upload';

describe('Validation réelle des fichiers', () => {
  let directory: string;

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'adei-upload-test-'));
  });

  afterEach(() => {
    for (const name of fs.readdirSync(directory)) fs.unlinkSync(path.join(directory, name));
    fs.rmdirSync(directory);
  });

  test.each([
    ['image PNG valide', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aZsAAAAASUVORK5CYII=', 'base64'), true],
    ['contenu texte déguisé en PNG', Buffer.from('contenu non valide'), false]
  ])('%s', async (_label, content, valid) => {
    const filePath = path.join(directory, 'image.png');
    fs.writeFileSync(filePath, content);
    const req = { file: { path: filePath, originalname: 'image.png' } } as Request;
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const res = { status } as unknown as Response;
    const next = jest.fn() as NextFunction;
    await validateUploadedFiles(req, res, next);
    if (valid) {
      expect(next).toHaveBeenCalledWith();
      expect(status).not.toHaveBeenCalled();
    } else {
      expect(status).toHaveBeenCalledWith(400);
      expect(fs.existsSync(filePath)).toBe(false);
    }
  });
});
