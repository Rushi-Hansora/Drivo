import type { NextFunction, Request, Response } from 'express';
import {
  approveAdminVehicle,
  getAdminVehicleById,
  listAdminVehicles,
  reinstateAdminVehicle,
  rejectAdminVehicle,
  takedownAdminVehicle,
} from './admin-vehicles.service';
import type {
  AdminVehiclesQuery,
  ApproveVehicleInput,
  CreateDiscountInput,
  CreateOwnerBranchInput,
  CreateVehicleDraftInput,
  OwnerVehiclesQuery,
  PricePreviewQuery,
  PublicVehiclesQuery,
  ReinstateVehicleInput,
  RejectVehicleInput,
  TakedownVehicleInput,
  UpdateDiscountInput,
  UpdateVehicleDraftInput,
} from './listing.schemas';
import { getListingsMetadata } from './listings-meta.service';
import {
  archiveOwnerVehicle,
  createOwnerBranch,
  createOwnerVehicleDraft,
  createVehicleDiscount,
  deleteVehicleDiscount,
  getOwnerVehicleById,
  listOwnerBranches,
  listOwnerVehicles,
  listVehicleDiscounts,
  pauseOwnerVehicle,
  previewVehiclePrice,
  resumeOwnerVehicle,
  submitOwnerVehicle,
  updateOwnerVehicle,
  updateVehicleDiscount,
} from './owner-vehicles.service';
import { getPublicVehicleById, listPublicVehicles } from './public-vehicles.service';
import { deleteVehiclePhoto, uploadVehiclePhoto } from './vehicle-photos.service';

function extractMeta(req: Request) {
  return {
    ipAddress: req.ip,
    userAgent: req.header('user-agent'),
  };
}

function readParam(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : (value?.[0] ?? '');
}

export function getListingsMetadataHandler(_req: Request, res: Response): void {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).json({ success: true, data: getListingsMetadata() });
}

export async function createOwnerVehicleDraftHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const vehicle = await createOwnerVehicleDraft(
      req.ownerBusiness!.id,
      req.auth!.userId,
      req.body as CreateVehicleDraftInput,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function listOwnerVehiclesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await listOwnerVehicles(
      req.ownerBusiness!.id,
      req.query as unknown as OwnerVehiclesQuery,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function getOwnerVehicleHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const vehicle = await getOwnerVehicleById(req.ownerBusiness!.id, readParam(req.params.id));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function updateOwnerVehicleHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const vehicle = await updateOwnerVehicle(
      req.ownerBusiness!.id,
      req.auth!.userId,
      readParam(req.params.id),
      req.body as UpdateVehicleDraftInput,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function submitOwnerVehicleHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const vehicle = await submitOwnerVehicle(
      req.ownerBusiness!.id,
      req.auth!.userId,
      readParam(req.params.id),
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function pauseOwnerVehicleHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const vehicle = await pauseOwnerVehicle(
      req.ownerBusiness!.id,
      req.auth!.userId,
      readParam(req.params.id),
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function resumeOwnerVehicleHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const vehicle = await resumeOwnerVehicle(
      req.ownerBusiness!.id,
      req.auth!.userId,
      readParam(req.params.id),
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function archiveOwnerVehicleHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const vehicle = await archiveOwnerVehicle(
      req.ownerBusiness!.id,
      req.auth!.userId,
      readParam(req.params.id),
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function uploadVehiclePhotoHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as { slot?: unknown } | undefined;
    const vehicle = await uploadVehiclePhoto({
      businessId: req.ownerBusiness!.id,
      userId: req.auth!.userId,
      vehicleId: readParam(req.params.id),
      rawSlot: body?.slot,
      buffer: req.file!.buffer,
      requestId: req.correlationId,
    });
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function deleteVehiclePhotoHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const vehicle = await deleteVehiclePhoto({
      businessId: req.ownerBusiness!.id,
      vehicleId: readParam(req.params.id),
      photoId: readParam(req.params.photoId),
      requestId: req.correlationId,
    });
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function listVehicleDiscountsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const discounts = await listVehicleDiscounts(req.ownerBusiness!.id, readParam(req.params.id));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: discounts });
  } catch (error) {
    next(error);
  }
}

export async function createVehicleDiscountHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const discount = await createVehicleDiscount(
      req.ownerBusiness!.id,
      readParam(req.params.id),
      req.body as CreateDiscountInput,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json({ success: true, data: discount });
  } catch (error) {
    next(error);
  }
}

export async function updateVehicleDiscountHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const discount = await updateVehicleDiscount(
      req.ownerBusiness!.id,
      readParam(req.params.id),
      readParam(req.params.discountId),
      req.body as UpdateDiscountInput,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: discount });
  } catch (error) {
    next(error);
  }
}

export async function deleteVehicleDiscountHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await deleteVehicleDiscount(
      req.ownerBusiness!.id,
      readParam(req.params.id),
      readParam(req.params.discountId),
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function previewVehiclePriceHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = req.query as unknown as PricePreviewQuery;
    const preview = await previewVehiclePrice(
      req.ownerBusiness!.id,
      readParam(req.params.id),
      query.days,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: preview });
  } catch (error) {
    next(error);
  }
}

export async function listOwnerBranchesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const branches = await listOwnerBranches(req.ownerBusiness!.id);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: branches });
  } catch (error) {
    next(error);
  }
}

export async function createOwnerBranchHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const branch = await createOwnerBranch(
      req.ownerBusiness!.id,
      req.body as CreateOwnerBranchInput,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json({ success: true, data: branch });
  } catch (error) {
    next(error);
  }
}

export async function listAdminVehiclesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await listAdminVehicles(req.query as unknown as AdminVehiclesQuery);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function getAdminVehicleHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const vehicle = await getAdminVehicleById(readParam(req.params.id));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function approveAdminVehicleHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as ApproveVehicleInput;
    const vehicle = await approveAdminVehicle(
      req.auth!.userId,
      readParam(req.params.id),
      body.expectedVersion,
      extractMeta(req),
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function rejectAdminVehicleHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as RejectVehicleInput;
    const vehicle = await rejectAdminVehicle(
      req.auth!.userId,
      readParam(req.params.id),
      body.reason,
      body.expectedVersion,
      extractMeta(req),
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function takedownAdminVehicleHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as TakedownVehicleInput;
    const vehicle = await takedownAdminVehicle(
      req.auth!.userId,
      readParam(req.params.id),
      body.reason,
      extractMeta(req),
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function reinstateAdminVehicleHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as ReinstateVehicleInput;
    const vehicle = await reinstateAdminVehicle(
      req.auth!.userId,
      readParam(req.params.id),
      body.reason,
      extractMeta(req),
    );
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}

export async function listPublicVehiclesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await listPublicVehicles(req.query as unknown as PublicVehiclesQuery);
    res.setHeader('Cache-Control', 'public, max-age=30');
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function getPublicVehicleHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const vehicle = await getPublicVehicleById(readParam(req.params.id));
    res.setHeader('Cache-Control', 'public, max-age=30');
    res.status(200).json({ success: true, data: vehicle });
  } catch (error) {
    next(error);
  }
}
