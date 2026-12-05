import bcrypt from 'bcryptjs';
import { Router, type Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { ConflictError, UnauthorizedError } from '../../shared/errors.js';
import {
  type AuthRole,
  requireAuth,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../shared/middleware/auth.js';
import { asyncHandler } from '../../shared/middleware/errorHandler.js';
import { authRateLimiter } from '../../shared/middleware/rateLimit.js';
import { validate } from '../../shared/middleware/validate.js';
import { isValidIanaTimeZone } from '../../shared/time/slotEngine.js';
import { DoctorModel } from '../doctors/doctor.model.js';
import { UserModel } from '../users/user.model.js';

export const authRouter = Router();

const REFRESH_COOKIE_NAME = 'cp_refresh_token';

const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  phone: z.string().trim().max(30).optional().default(''),
  timeZone: z
    .string()
    .optional()
    .default('UTC')
    .refine((tz) => isValidIanaTimeZone(tz), 'Invalid IANA time zone'),
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
  role: z.enum(['PATIENT', 'DOCTOR', 'ADMIN']).default('PATIENT'),
});

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/api/v1/auth',
  });
}

authRouter.post(
  '/register',
  authRateLimiter,
  validate({ body: registerSchema }),
  asyncHandler(async (req, res) => {
    const { name, email, password, phone, timeZone } = req.body as z.infer<typeof registerSchema>;

    const existing = await UserModel.findOne({ email }).lean();
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await UserModel.create({
      name,
      email,
      passwordHash,
      role: 'PATIENT',
      phone,
      timeZone,
    });

    const payload = {
      sub: user._id.toString(),
      role: 'PATIENT' as const,
      email: user.email,
      tv: user.tokenVersion,
    };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);
    setRefreshCookie(res, refreshToken);

    res.status(201).json({
      success: true,
      data: {
        accessToken,
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
          timeZone: user.timeZone,
          avatarUrl: user.avatarUrl,
        },
      },
    });
  }),
);

authRouter.post(
  '/login',
  authRateLimiter,
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const { email, password, role } = req.body as z.infer<typeof loginSchema>;

    if (role === 'DOCTOR') {
      const doctor = await DoctorModel.findOne({ email }).select('+passwordHash');
      if (!doctor) {
        throw new UnauthorizedError('Invalid email or password');
      }
      const valid = await bcrypt.compare(password, doctor.passwordHash);
      if (!valid) {
        throw new UnauthorizedError('Invalid email or password');
      }

      const payload = {
        sub: doctor._id.toString(),
        role: 'DOCTOR' as const,
        email: doctor.email,
        tv: doctor.tokenVersion,
      };
      const accessToken = signAccessToken(payload);
      const refreshToken = signRefreshToken(payload);
      setRefreshCookie(res, refreshToken);

      res.json({
        success: true,
        data: {
          accessToken,
          user: {
            id: doctor._id.toString(),
            name: doctor.name,
            email: doctor.email,
            role: 'DOCTOR' as AuthRole,
            slug: doctor.slug,
            speciality: doctor.speciality,
            avatarUrl: doctor.avatarUrl,
            imageSlotId: doctor.imageSlotId,
          },
        },
      });
      return;
    }

    const user = await UserModel.findOne({ email, role }).select('+passwordHash');
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const payload = {
      sub: user._id.toString(),
      role: user.role as AuthRole,
      email: user.email,
      tv: user.tokenVersion,
    };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);
    setRefreshCookie(res, refreshToken);

    res.json({
      success: true,
      data: {
        accessToken,
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
          timeZone: user.timeZone,
          avatarUrl: user.avatarUrl,
        },
      },
    });
  }),
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!token) {
      throw new UnauthorizedError('Refresh token missing');
    }

    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      clearRefreshCookie(res);
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    if (payload.role === 'DOCTOR') {
      const doc = await DoctorModel.findById(payload.sub).lean();
      if (!doc || doc.tokenVersion !== payload.tv) {
        clearRefreshCookie(res);
        throw new UnauthorizedError('Session revoked');
      }
      const nextPayload = {
        sub: doc._id.toString(),
        role: 'DOCTOR' as const,
        email: doc.email,
        tv: doc.tokenVersion,
      };
      setRefreshCookie(res, signRefreshToken(nextPayload));
      res.json({
        success: true,
        data: {
          accessToken: signAccessToken(nextPayload),
          user: {
            id: doc._id.toString(),
            name: doc.name,
            email: doc.email,
            role: 'DOCTOR',
            slug: doc.slug,
            speciality: doc.speciality,
            avatarUrl: doc.avatarUrl,
            imageSlotId: doc.imageSlotId,
          },
        },
      });
      return;
    }

    const user = await UserModel.findById(payload.sub).lean();
    if (!user || user.tokenVersion !== payload.tv || user.role !== payload.role) {
      clearRefreshCookie(res);
      throw new UnauthorizedError('Session revoked');
    }
    const nextPayload = {
      sub: user._id.toString(),
      role: user.role as AuthRole,
      email: user.email,
      tv: user.tokenVersion,
    };
    setRefreshCookie(res, signRefreshToken(nextPayload));
    res.json({
      success: true,
      data: {
        accessToken: signAccessToken(nextPayload),
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
          timeZone: user.timeZone,
          avatarUrl: user.avatarUrl,
        },
      },
    });
  }),
);

authRouter.post(
  '/logout',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { id, role } = req.auth!;
    if (role === 'DOCTOR') {
      await DoctorModel.findByIdAndUpdate(id, { $inc: { tokenVersion: 1 } });
    } else {
      await UserModel.findByIdAndUpdate(id, { $inc: { tokenVersion: 1 } });
    }
    clearRefreshCookie(res);
    res.json({ success: true, message: 'Signed out' });
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { id, role } = req.auth!;
    if (role === 'DOCTOR') {
      const doctor = await DoctorModel.findById(id).lean();
      if (!doctor) throw new UnauthorizedError('Account no longer exists');
      res.json({
        success: true,
        data: {
          id: doctor._id.toString(),
          name: doctor.name,
          email: doctor.email,
          role: 'DOCTOR',
          slug: doctor.slug,
          speciality: doctor.speciality,
          degree: doctor.degree,
          experienceYears: doctor.experienceYears,
          about: doctor.about,
          clinicAddress: doctor.clinicAddress,
          acceptingBookings: doctor.acceptingBookings,
          avatarUrl: doctor.avatarUrl,
          imageSlotId: doctor.imageSlotId,
        },
      });
      return;
    }

    const user = await UserModel.findById(id).lean();
    if (!user) throw new UnauthorizedError('Account no longer exists');
    res.json({
      success: true,
      data: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        gender: user.gender,
        dob: user.dob,
        address: user.address,
        timeZone: user.timeZone,
        avatarUrl: user.avatarUrl,
      },
    });
  }),
);
