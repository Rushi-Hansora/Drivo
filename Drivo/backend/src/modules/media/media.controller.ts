import type { NextFunction, Request, Response } from 'express';
import type { DeleteMediaInput, SignUploadInput } from './media.schemas';
import { createSignedUpload, deleteMediaAsset, getMediaConfigStatus } from './media.service';

export function getMediaConfigHandler(_req: Request, res: Response): void {
  res.status(200).json({
    success: true,
    data: getMediaConfigStatus(),
  });
}

export function signUploadHandler(req: Request, res: Response, next: NextFunction): void {
  try {
    const body = req.body as SignUploadInput;
    const signed = createSignedUpload(req.auth!.userId, req.auth!.role, body.purpose);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      success: true,
      data: signed,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteMediaHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as DeleteMediaInput;
    const outcome = await deleteMediaAsset(req.auth!.userId, req.auth!.role, body.publicId);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      success: true,
      data: outcome,
    });
  } catch (error) {
    next(error);
  }
}
