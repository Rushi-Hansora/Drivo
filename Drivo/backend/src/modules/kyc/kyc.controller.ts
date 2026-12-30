// Added 2026-12-29 (Ticket KYC-04)
import type { KycDocumentSlot } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/appError';
import type {
  AdminApproveKycInput,
  AdminListKycQuery,
  AdminRejectKycInput,
  AdminRequestKycChangesInput,
  OwnerVerifyBookingKycInput,
  SubmitKycInput,
} from './kyc.schemas';
import {
  approveCustomerKyc,
  deleteCustomerKycDocument,
  getAdminKycDetail,
  getAdminKycSignedDocuments,
  getCustomerKyc,
  getCustomerKycDocumentUrl,
  getOwnerBookingKyc,
  listAdminKycProfiles,
  rejectCustomerKyc,
  requestCustomerKycChanges,
  submitCustomerKyc,
  uploadCustomerKycDocument,
  verifyOwnerBookingKyc,
} from './kyc.service';
import { defaultLocalPrivateKycStorage, verifyPrivateFileToken } from './private-media-storage';

function setPrivateNoStore(res: Response): void {
  res.setHeader('Cache-Control', 'no-store, private');
}

export async function getCustomerKycHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getCustomerKyc(req.auth!.userId);
    setPrivateNoStore(res);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function uploadCustomerKycDocHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.file) {
      throw new AppError(
        'No document file received in the upload request.',
        400,
        'UPLOAD_INCOMPLETE',
      );
    }
    const data = await uploadCustomerKycDocument(
      req.auth!.userId,
      req.params.slot as KycDocumentSlot,
      req.file.buffer,
      { ipAddress: req.ip, userAgent: req.header('user-agent') },
    );
    setPrivateNoStore(res);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function deleteCustomerKycDocHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await deleteCustomerKycDocument(
      req.auth!.userId,
      req.params.slot as KycDocumentSlot,
      { ipAddress: req.ip, userAgent: req.header('user-agent') },
    );
    setPrivateNoStore(res);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getCustomerKycDocUrlHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getCustomerKycDocumentUrl(
      req.auth!.userId,
      req.params.slot as KycDocumentSlot,
    );
    setPrivateNoStore(res);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function submitCustomerKycHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await submitCustomerKyc(req.auth!.userId, req.body as SubmitKycInput, {
      ipAddress: req.ip,
      userAgent: req.header('user-agent'),
    });
    setPrivateNoStore(res);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function streamPrivateKycFileHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const verified = verifyPrivateFileToken(String(req.params.token));
    const bytes = await defaultLocalPrivateKycStorage.readLocalBytes(verified.storageKey);
    setPrivateNoStore(res);
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.status(200).send(bytes);
  } catch (err) {
    next(err);
  }
}

export async function listAdminKycHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listAdminKycProfiles(req.query as unknown as AdminListKycQuery);
    setPrivateNoStore(res);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getAdminKycDetailHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getAdminKycDetail(String(req.params.profileId));
    setPrivateNoStore(res);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getAdminKycDocumentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getAdminKycSignedDocuments(req.auth!.userId, String(req.params.profileId), {
      ipAddress: req.ip,
      userAgent: req.header('user-agent'),
    });
    setPrivateNoStore(res);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function approveAdminKycHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await approveCustomerKyc(
      req.auth!.userId,
      String(req.params.profileId),
      req.body as AdminApproveKycInput,
      { ipAddress: req.ip, userAgent: req.header('user-agent') },
    );
    setPrivateNoStore(res);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function requestAdminKycChangesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await requestCustomerKycChanges(
      req.auth!.userId,
      String(req.params.profileId),
      req.body as AdminRequestKycChangesInput,
      { ipAddress: req.ip, userAgent: req.header('user-agent') },
    );
    setPrivateNoStore(res);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function rejectAdminKycHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await rejectCustomerKyc(
      req.auth!.userId,
      String(req.params.profileId),
      req.body as AdminRejectKycInput,
      { ipAddress: req.ip, userAgent: req.header('user-agent') },
    );
    setPrivateNoStore(res);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getOwnerBookingKycHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await getOwnerBookingKyc(
      req.auth!.userId,
      req.ownerBusiness!.id,
      String(req.params.bookingId),
      { ipAddress: req.ip, userAgent: req.header('user-agent') },
    );
    setPrivateNoStore(res);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function verifyOwnerBookingKycHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await verifyOwnerBookingKyc(
      req.auth!.userId,
      req.ownerBusiness!.id,
      String(req.params.bookingId),
      req.body as OwnerVerifyBookingKycInput,
      { ipAddress: req.ip, userAgent: req.header('user-agent') },
    );
    setPrivateNoStore(res);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
