import { Router } from 'express';
import mongoose from 'mongoose';
import { requireAuth, requireRole } from '../../shared/middleware/auth.js';
import { asyncHandler } from '../../shared/middleware/errorHandler.js';
import { AppointmentModel } from '../bookings/appointment.model.js';
import { DoctorModel } from '../doctors/doctor.model.js';
import { UserModel } from '../users/user.model.js';

export const analyticsRouter = Router();

function buildDailySeries(
  rows: Array<{ _id: string; visits: number; revenue: number }>,
  days: number,
): Array<{ date: string; visits: number; revenue: number }> {
  const map = new Map(rows.map((r) => [r._id, r]));
  const out: Array<{ date: string; visits: number; revenue: number }> = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    const hit = map.get(key);
    out.push({
      date: key,
      visits: hit?.visits ?? 0,
      revenue: hit?.revenue ?? 0,
    });
  }
  return out;
}

// Doctor Dashboard Analytics (MongoDB $facet aggregation; excludes cancelled from revenue!)
analyticsRouter.get(
  '/doctor/analytics',
  requireAuth,
  requireRole('DOCTOR'),
  asyncHandler(async (req, res) => {
    const doctorObjId = new mongoose.Types.ObjectId(req.auth!.id);
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 86_400_000);

    const [result] = await AppointmentModel.aggregate([
      { $match: { doctorId: doctorObjId } },
      {
        $facet: {
          upcomingCount: [
            { $match: { status: { $in: ['PENDING', 'ACCEPTED'] }, endUtc: { $gte: now } } },
            { $count: 'count' },
          ],
          completed30d: [
            { $match: { status: 'COMPLETED', startUtc: { $gte: thirtyDaysAgo } } },
            { $count: 'count' },
          ],
          noShow30d: [
            { $match: { status: 'NO_SHOW', startUtc: { $gte: thirtyDaysAgo } } },
            { $count: 'count' },
          ],
          revenue30d: [
            {
              $match: {
                startUtc: { $gte: thirtyDaysAgo },
                status: { $nin: ['CANCELLED', 'REJECTED'] },
                $or: [{ status: 'COMPLETED' }, { paymentStatus: 'PAID' }],
              },
            },
            { $group: { _id: null, total: { $sum: '$amount' } } },
          ],
          dailySeries: [
            {
              $match: {
                startUtc: { $gte: fourteenDaysAgo },
                status: { $nin: ['CANCELLED', 'REJECTED'] },
              },
            },
            {
              $group: {
                _id: { $dateToString: { format: '%Y-%m-%d', date: '$startUtc' } },
                visits: { $sum: 1 },
                revenue: {
                  $sum: {
                    $cond: [
                      { $or: [{ $eq: ['$status', 'COMPLETED'] }, { $eq: ['$paymentStatus', 'PAID'] }] },
                      '$amount',
                      0,
                    ],
                  },
                },
              },
            },
          ],
        },
      },
    ]);

    const upcoming = result?.upcomingCount?.[0]?.count ?? 0;
    const completed = result?.completed30d?.[0]?.count ?? 0;
    const noShows = result?.noShow30d?.[0]?.count ?? 0;
    const revenue = result?.revenue30d?.[0]?.total ?? 0;
    const resolvedTotal = completed + noShows;
    const noShowRate = resolvedTotal > 0 ? Math.round((noShows / resolvedTotal) * 100) : 0;

    const todayStart = new Date(now);
    todayStart.setUTCHours(0, 0, 0, 0);
    const nextQueue = await AppointmentModel.find({
      doctorId: doctorObjId,
      status: { $in: ['PENDING', 'ACCEPTED'] },
      endUtc: { $gte: now },
    })
      .sort({ startUtc: 1 })
      .limit(6)
      .lean();

    res.json({
      success: true,
      data: {
        kpis: {
          upcomingVisits: upcoming,
          completed30d: completed,
          netRevenue30d: revenue,
          noShowRate,
        },
        series: buildDailySeries(result?.dailySeries ?? [], 14),
        nextQueue,
      },
    });
  }),
);

// Admin Platform Analytics
analyticsRouter.get(
  '/admin/analytics',
  requireAuth,
  requireRole('ADMIN'),
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 86_400_000);

    const [activeDoctors, totalDoctors, totalPatients, [apptFacet]] = await Promise.all([
      DoctorModel.countDocuments({ acceptingBookings: true }),
      DoctorModel.countDocuments({}),
      UserModel.countDocuments({ role: 'PATIENT' }),
      AppointmentModel.aggregate([
        {
          $facet: {
            total30d: [{ $match: { createdAt: { $gte: thirtyDaysAgo } } }, { $count: 'count' }],
            cancelled30d: [
              { $match: { createdAt: { $gte: thirtyDaysAgo }, status: 'CANCELLED' } },
              { $count: 'count' },
            ],
            revenue30d: [
              {
                $match: {
                  createdAt: { $gte: thirtyDaysAgo },
                  status: { $nin: ['CANCELLED', 'REJECTED'] },
                  $or: [{ status: 'COMPLETED' }, { paymentStatus: 'PAID' }],
                },
              },
              { $group: { _id: null, total: { $sum: '$amount' } } },
            ],
            bySpeciality: [
              { $match: { status: { $nin: ['CANCELLED', 'REJECTED'] } } },
              {
                $group: {
                  _id: '$doctorSnapshot.speciality',
                  visits: { $sum: 1 },
                  revenue: { $sum: '$amount' },
                },
              },
              { $sort: { visits: -1 } },
              { $limit: 6 },
            ],
            dailySeries: [
              {
                $match: {
                  startUtc: { $gte: fourteenDaysAgo },
                  status: { $nin: ['CANCELLED', 'REJECTED'] },
                },
              },
              {
                $group: {
                  _id: { $dateToString: { format: '%Y-%m-%d', date: '$startUtc' } },
                  visits: { $sum: 1 },
                  revenue: { $sum: '$amount' },
                },
              },
            ],
          },
        },
      ]),
    ]);

    const total30d = apptFacet?.total30d?.[0]?.count ?? 0;
    const cancelled30d = apptFacet?.cancelled30d?.[0]?.count ?? 0;
    const revenue30d = apptFacet?.revenue30d?.[0]?.total ?? 0;
    const cancellationRate = total30d > 0 ? Math.round((cancelled30d / total30d) * 100) : 0;

    res.json({
      success: true,
      data: {
        kpis: {
          activeDoctors,
          totalDoctors,
          totalPatients,
          scheduled30d: total30d,
          confirmedRevenue30d: revenue30d,
          cancellationRate,
        },
        series: buildDailySeries(apptFacet?.dailySeries ?? [], 14),
        bySpeciality: (apptFacet?.bySpeciality ?? []).map(
          (row: { _id: string; visits: number; revenue: number }) => ({
            speciality: row._id,
            visits: row.visits,
            revenue: row.revenue,
          }),
        ),
      },
    });
  }),
);
