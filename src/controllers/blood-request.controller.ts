import type { Request, Response } from 'express';
import validator from 'validator';
import {
	BloodComponent,
	BloodGroup,
	BloodRequestStatus,
	DonationStatus,
} from '../generated/prisma/enums.js';
import type {
	BloodGroup as BloodGroupType,
	BloodRequestStatus as BloodRequestStatusType,
} from '../generated/prisma/enums.js';
import { prismaClient as prisma } from '../lib/prisma.js';
import type { AuthLocals } from '../middlewares/auth.middleware.js';

const requestInclude = {
	candidates: {
		select: {
			id: true,
			firstName: true,
			lastName: true,
			bloodGroup: true,
			verificationStatus: true,
		},
	},
} as const;

const donationInclude = {
	appointmentSlot: {
		select: {
			id: true,
			startsAt: true,
			capacity: true,
		},
	},
	bloodRequest: {
		select: {
			id: true,
			status: true,
		},
	},
} as const;

class RequestActionError extends Error {
	constructor(
		message: string,
		readonly statusCode: number,
	) {
		super(message);
	}
}

const statusTransitions: Record<
	BloodRequestStatusType,
	readonly BloodRequestStatusType[]
> = {
	PENDING: ['COORDINATING', 'CANCELLED'],
	COORDINATING: ['SCHEDULED', 'CANCELLED'],
	SCHEDULED: ['FULFILLED', 'CANCELLED'],
	FULFILLED: [],
	CANCELLED: [],
};

const isBloodGroup = (value: unknown): value is BloodGroupType =>
	Object.values(BloodGroup).some((bloodGroup) => bloodGroup === value);

const isBloodRequestStatus = (
	value: unknown,
): value is BloodRequestStatusType =>
	Object.values(BloodRequestStatus).some((status) => status === value);

const getRouteParam = (value: string | string[] | undefined) =>
	Array.isArray(value) ? value[0] : value;

const getStaffForRequest = async (
	res: Response<unknown, AuthLocals>,
) => {
	const session = res.locals.session;
	if (!session || session.type !== 'staffMember') return null;

	return prisma.staffMember.findUnique({
		where: { id: session.id },
		select: { id: true, hospitalId: true },
	});
};

const isEditableRequestStatus = (
	status: BloodRequestStatusType,
): boolean => status === 'PENDING' || status === 'COORDINATING';

const getRequestStatusTimestamp = (
	status: BloodRequestStatusType,
	changedAt: Date,
) => {
	switch (status) {
		case 'PENDING':
			return { pendingAt: changedAt };
		case 'COORDINATING':
			return { coordinatingAt: changedAt };
		case 'SCHEDULED':
			return { scheduledAt: changedAt };
		case 'FULFILLED':
			return { fulfilledAt: changedAt };
		case 'CANCELLED':
			return { cancelledAt: changedAt };
	}
};

const isSerializationConflict = (
	err: unknown,
): err is { code: string } =>
	typeof err === 'object'
	&& err !== null
	&& 'code' in err
	&& err.code === 'P2034';

export const getAllRequests = async (
	_req: Request,
	res: Response,
): Promise<void> => {
	try {
		const requests = await prisma.bloodRequest.findMany({
			include: requestInclude,
			orderBy: { createdAt: 'desc' },
		});

		res.status(200).json({
			ok: true,
			message: 'Blood requests retrieved successfully',
			data: requests,
		});
	} catch (err) {
		const message =
			err instanceof Error ? err.message : 'Could not retrieve blood requests';
		res.status(500).json({ ok: false, message });
	}
};

export const getRequest = async (
	req: Request,
	res: Response,
): Promise<void> => {
	const id = getRouteParam(req.params.id);
	if (!id || !validator.isUUID(id)) {
		res.status(400).json({
			ok: false,
			message: 'A valid blood request id is required',
		});
		return;
	}

	try {
		const request = await prisma.bloodRequest.findUnique({
			where: { id },
			include: requestInclude,
		});
		if (!request) {
			res.status(404).json({ ok: false, message: 'Blood request not found' });
			return;
		}

		res.status(200).json({
			ok: true,
			message: 'Blood request retrieved successfully',
			data: request,
		});
	} catch (err) {
		const message =
			err instanceof Error ? err.message : 'Could not retrieve blood request';
		res.status(500).json({ ok: false, message });
	}
};

export const getRequestAppointments = async (
	req: Request,
	res: Response,
): Promise<void> => {
	const id = getRouteParam(req.params.id);
	if (!id || !validator.isUUID(id)) {
		res.status(400).json({
			ok: false,
			message: 'A valid blood request id is required',
		});
		return;
	}

	try {
		const request = await prisma.bloodRequest.findUnique({
			where: { id },
			select: {
				id: true,
				hospitalId: true,
				requiredBy: true,
				status: true,
			},
		});
		if (!request) {
			res.status(404).json({ ok: false, message: 'Blood request not found' });
			return;
		}
		if (
			request.status === BloodRequestStatus.FULFILLED
			|| request.status === BloodRequestStatus.CANCELLED
		) {
			res.status(409).json({
				ok: false,
				message: 'Appointments are unavailable for a closed request',
			});
			return;
		}

		const appointments = await prisma.appointmentSlot.findMany({
			where: {
				hospitalId: request.hospitalId,
				startsAt: {
					gt: new Date(),
					...(request.requiredBy ? { lte: request.requiredBy } : {}),
				},
			},
			select: {
				id: true,
				startsAt: true,
				capacity: true,
				_count: { select: { donations: true } },
			},
			orderBy: { startsAt: 'asc' },
		});
		const availableAppointments = appointments
			.filter(({ capacity, _count }) => _count.donations < capacity)
			.map(({ _count, ...appointment }) => ({
				...appointment,
				bookedCount: _count.donations,
				availableCapacity: appointment.capacity - _count.donations,
			}));
		res.status(200).json({
			ok: true,
			message: 'Appointment options retrieved successfully',
			data: availableAppointments,
		});
	} catch (err) {
		const message =
			err instanceof Error
				? err.message
				: 'Could not retrieve appointment options';
		res.status(500).json({ ok: false, message });
	}
};

export const createAppointmentOption = async (
	req: Request,
	res: Response<unknown, AuthLocals>,
): Promise<void> => {
	const body = req.body as Record<string, unknown> | undefined;
	if (!body || typeof body !== 'object' || Array.isArray(body)) {
		res.status(400).json({
			ok: false,
			message: 'A JSON object body is required',
		});
		return;
	}
	let capacity = 1;
	if (Object.hasOwn(body, 'capacity')) {
		if (
			typeof body.capacity !== 'number'
			|| !Number.isInteger(body.capacity)
			|| body.capacity < 1
			|| body.capacity > 2_147_483_647
		) {
			res.status(400).json({
				ok: false,
				message: 'capacity must be a positive 32-bit integer',
			});
			return;
		}
		capacity = body.capacity;
	}
	if (
		typeof body.startsAt !== 'string'
		|| !body.startsAt.includes('T')
		|| !validator.isISO8601(body.startsAt, { strict: true })
		|| Number.isNaN(Date.parse(body.startsAt))
		|| new Date(body.startsAt) <= new Date()
	) {
		res.status(400).json({
			ok: false,
			message: 'startsAt must be a future ISO 8601 date-time',
		});
		return;
	}

	try {
		const staff = await getStaffForRequest(res);
		if (!staff) {
			res.status(403).json({
				ok: false,
				message: 'Only hospital staff can offer appointment options',
			});
			return;
		}

		const appointment = await prisma.appointmentSlot.create({
			data: {
				hospitalId: staff.hospitalId,
				startsAt: new Date(body.startsAt),
				capacity,
			},
			select: { id: true, startsAt: true, capacity: true },
		});
		res.status(201).json({
			ok: true,
			message: 'Appointment option created successfully',
			data: appointment,
		});
	} catch (err) {
		const message =
			err instanceof Error
				? err.message
				: 'Could not create appointment option';
		res.status(500).json({ ok: false, message });
	}
};

export const acceptRequest = async (
	req: Request,
	res: Response<unknown, AuthLocals>,
): Promise<void> => {
	const id = getRouteParam(req.params.id);
	const body = req.body as Record<string, unknown> | undefined;
	if (!id || !validator.isUUID(id)) {
		res.status(400).json({
			ok: false,
			message: 'A valid blood request id is required',
		});
		return;
	}
	if (
		!body
		|| typeof body !== 'object'
		|| Array.isArray(body)
		|| typeof body.appointmentSlotId !== 'string'
		|| !validator.isUUID(body.appointmentSlotId)
	) {
		res.status(400).json({
			ok: false,
			message: 'A valid appointmentSlotId is required',
		});
		return;
	}
	const appointmentSlotId = body.appointmentSlotId;

	const session = res.locals.session;
	if (!session || session.type !== 'donor') {
		res.status(403).json({
			ok: false,
			message: 'Only donors can accept a blood request',
		});
		return;
	}

	try {
		const donation = await prisma.$transaction(
			async (tx) => {
				const request = await tx.bloodRequest.findUnique({
					where: { id },
					select: {
						id: true,
						hospitalId: true,
						bloodGroup: true,
						requiredBy: true,
						status: true,
					},
				});
				if (!request) {
					throw new RequestActionError('Blood request not found', 404);
				}
				if (
					request.status === BloodRequestStatus.FULFILLED
					|| request.status === BloodRequestStatus.CANCELLED
				) {
					throw new RequestActionError(
						'Cannot accept a closed blood request',
						409,
					);
				}

				const donor = await tx.donor.findUnique({
					where: { id: session.id },
					select: {
						id: true,
						bloodGroup: true,
						verificationStatus: true,
					},
				});
				if (
					!donor
					|| donor.verificationStatus !== 'VERIFIED'
					|| donor.bloodGroup !== request.bloodGroup
				) {
					throw new RequestActionError(
						'A verified donor with a matching blood group is required',
						409,
					);
				}

				const appointment = await tx.appointmentSlot.findUnique({
					where: { id: appointmentSlotId },
					select: {
						id: true,
						hospitalId: true,
						startsAt: true,
						capacity: true,
						_count: { select: { donations: true } },
					},
				});
				if (
					!appointment
					|| appointment.hospitalId !== request.hospitalId
					|| appointment.startsAt <= new Date()
					|| (request.requiredBy !== null
						&& appointment.startsAt > request.requiredBy)
				) {
					throw new RequestActionError(
						'Appointment option is unavailable for this request',
						409,
					);
				}
				if (appointment._count.donations >= appointment.capacity) {
					throw new RequestActionError(
						'Appointment option is at capacity',
						409,
					);
				}

				const existingDonation = await tx.donation.findFirst({
					where: { donorId: donor.id, requestId: request.id },
					select: { id: true },
				});
				if (existingDonation) {
					throw new RequestActionError(
						'You already have a donation for this blood request',
						409,
					);
				}

				return tx.donation.create({
					data: {
						donorId: donor.id,
						hospitalId: request.hospitalId,
						requestId: request.id,
						appointmentSlotId: appointment.id,
						bloodGroup: donor.bloodGroup,
						component: BloodComponent.WHOLE_BLOOD,
						units: 1,
						status: DonationStatus.SCHEDULED,
						scheduledAt: appointment.startsAt,
					},
					include: donationInclude,
				});
			},
			{ isolationLevel: 'Serializable' },
		);
		res.status(201).json({
			ok: true,
			message: 'Blood request accepted and donation booked successfully',
			data: donation,
		});
	} catch (err) {
		if (err instanceof RequestActionError) {
			res.status(err.statusCode).json({ ok: false, message: err.message });
			return;
		}
		if (isSerializationConflict(err)) {
			res.status(409).json({
				ok: false,
				message: 'Request changed while booking; reload and try again',
			});
			return;
		}
		const message =
			err instanceof Error ? err.message : 'Could not book blood request';
		res.status(500).json({ ok: false, message });
	}
};

export const createRequest = async (
	req: Request,
	res: Response<unknown, AuthLocals>,
): Promise<void> => {
	const body = req.body as Record<string, unknown> | undefined;
	if (!body || typeof body !== 'object' || Array.isArray(body)) {
		res.status(400).json({
			ok: false,
			message: 'A JSON object body is required',
		});
		return;
	}

	const { patientName, bloodGroup, units, hospitalId } = body;
	if (
		typeof patientName !== 'string'
		|| patientName.trim().length === 0
		|| !isBloodGroup(bloodGroup)
		|| !Number.isInteger(units)
		|| Number(units) <= 0
		|| typeof hospitalId !== 'string'
		|| !validator.isUUID(hospitalId)
	) {
		res.status(400).json({
			ok: false,
			message:
				'Provide a patient name, valid blood group, positive integer units, and valid hospitalId',
		});
		return;
	}

	let requiredBy: Date | null | undefined;
	if (Object.hasOwn(body, 'requiredBy')) {
		if (body.requiredBy === null) {
			requiredBy = null;
		} else if (
			typeof body.requiredBy === 'string'
			&& validator.isISO8601(body.requiredBy, { strict: true })
		) {
			requiredBy = new Date(body.requiredBy);
		} else {
			res.status(400).json({
				ok: false,
				message: 'requiredBy must be a valid ISO 8601 date-time or null',
			});
			return;
		}
	}

	try {
		const staff = await getStaffForRequest(res);
		if (!staff) {
			res.status(403).json({
				ok: false,
				message: 'Only hospital staff can create blood requests',
			});
			return;
		}
		if (hospitalId !== staff.hospitalId) {
			res.status(403).json({
				ok: false,
				message: 'Blood requests can only be created for your hospital',
			});
			return;
		}

		const request = await prisma.bloodRequest.create({
			data: {
				patientName: patientName.trim(),
				bloodGroup,
				units: Number(units),
				hospitalId: staff.hospitalId,
				status: BloodRequestStatus.PENDING,
				pendingAt: new Date(),
				...(requiredBy !== undefined ? { requiredBy } : {}),
			},
			include: requestInclude,
		});
		res.status(201).json({
			ok: true,
			message: 'Blood request created successfully',
			data: request,
		});
	} catch (err) {
		const message =
			err instanceof Error ? err.message : 'Could not create blood request';
		res.status(500).json({ ok: false, message });
	}
};

export const editRequest = async (
	req: Request,
	res: Response<unknown, AuthLocals>,
): Promise<void> => {
	const id = getRouteParam(req.params.id);
	if (!id || !validator.isUUID(id)) {
		res.status(400).json({
			ok: false,
			message: 'A valid blood request id is required',
		});
		return;
	}

	const body = req.body as Record<string, unknown> | undefined;
	if (!body || typeof body !== 'object' || Array.isArray(body)) {
		res.status(400).json({
			ok: false,
			message: 'A JSON object body is required',
		});
		return;
	}
	const editableFields = ['patientName', 'bloodGroup', 'units', 'requiredBy'];
	if (Object.keys(body).some((field) => !editableFields.includes(field))) {
		res.status(400).json({
			ok: false,
			message: 'Only patientName, bloodGroup, units, and requiredBy can be edited',
		});
		return;
	}

	const data: {
		patientName?: string;
		bloodGroup?: BloodGroupType;
		units?: number;
		requiredBy?: Date | null;
	} = {};

	if (Object.hasOwn(body, 'patientName')) {
		if (
			typeof body.patientName !== 'string'
			|| body.patientName.trim().length === 0
		) {
			res.status(400).json({
				ok: false,
				message: 'patientName must be a non-empty string',
			});
			return;
		}
		data.patientName = body.patientName.trim();
	}
	if (Object.hasOwn(body, 'bloodGroup')) {
		if (!isBloodGroup(body.bloodGroup)) {
			res.status(400).json({ ok: false, message: 'Invalid bloodGroup' });
			return;
		}
		data.bloodGroup = body.bloodGroup;
	}
	if (Object.hasOwn(body, 'units')) {
		if (!Number.isInteger(body.units) || Number(body.units) <= 0) {
			res.status(400).json({
				ok: false,
				message: 'units must be a positive integer',
			});
			return;
		}
		data.units = Number(body.units);
	}
	if (Object.hasOwn(body, 'requiredBy')) {
		if (body.requiredBy === null) {
			data.requiredBy = null;
		} else if (
			typeof body.requiredBy === 'string'
			&& validator.isISO8601(body.requiredBy, { strict: true })
		) {
			data.requiredBy = new Date(body.requiredBy);
		} else {
			res.status(400).json({
				ok: false,
				message: 'requiredBy must be a valid ISO 8601 date-time or null',
			});
			return;
		}
	}
	if (Object.keys(data).length === 0) {
		res.status(400).json({
			ok: false,
			message: 'Provide at least one editable blood request field',
		});
		return;
	}

	try {
		const staff = await getStaffForRequest(res);
		if (!staff) {
			res.status(403).json({
				ok: false,
				message: 'Only hospital staff can edit blood requests',
			});
			return;
		}

		const request = await prisma.bloodRequest.findFirst({
			where: { id, hospitalId: staff.hospitalId },
			select: { id: true, status: true },
		});
		if (!request) {
			res.status(404).json({ ok: false, message: 'Blood request not found' });
			return;
		}
		if (!isEditableRequestStatus(request.status)) {
			res.status(409).json({
				ok: false,
				message: 'Only pending or coordinating requests can be edited',
			});
			return;
		}

		const updated = await prisma.bloodRequest.updateMany({
			where: {
				id,
				hospitalId: staff.hospitalId,
				status: { in: ['PENDING', 'COORDINATING'] },
			},
			data,
		});
		if (updated.count !== 1) {
			res.status(409).json({
				ok: false,
				message: 'Blood request changed while the update was being processed',
			});
			return;
		}

		const updatedRequest = await prisma.bloodRequest.findUnique({
			where: { id },
			include: requestInclude,
		});
		res.status(200).json({
			ok: true,
			message: 'Blood request updated successfully',
			data: updatedRequest,
		});
	} catch (err) {
		const message =
			err instanceof Error ? err.message : 'Could not update blood request';
		res.status(500).json({ ok: false, message });
	}
};

export const updateRequestStatus = async (
	req: Request,
	res: Response<unknown, AuthLocals>,
): Promise<void> => {
	const id = getRouteParam(req.params.id);
	const nextStatus = getRouteParam(req.params.status);
	if (!id || !validator.isUUID(id)) {
		res.status(400).json({
			ok: false,
			message: 'A valid blood request id is required',
		});
		return;
	}
	if (!isBloodRequestStatus(nextStatus)) {
		res.status(400).json({
			ok: false,
			message: 'A valid blood request status is required',
		});
		return;
	}

	try {
		const staff = await getStaffForRequest(res);
		if (!staff) {
			res.status(403).json({
				ok: false,
				message: 'Only hospital staff can update blood request status',
			});
			return;
		}

		const request = await prisma.bloodRequest.findFirst({
			where: { id, hospitalId: staff.hospitalId },
			select: { id: true, status: true },
		});
		if (!request) {
			res.status(404).json({ ok: false, message: 'Blood request not found' });
			return;
		}
		if (!statusTransitions[request.status].includes(nextStatus)) {
			res.status(409).json({
				ok: false,
				message: `Cannot change blood request from ${request.status} to ${nextStatus}`,
			});
			return;
		}

		const updated = await prisma.bloodRequest.updateMany({
			where: {
				id,
				hospitalId: staff.hospitalId,
				status: request.status,
			},
			data: {
				status: nextStatus,
				...getRequestStatusTimestamp(nextStatus, new Date()),
			},
		});
		if (updated.count !== 1) {
			res.status(409).json({
				ok: false,
				message: 'Blood request status changed; reload and try again',
			});
			return;
		}

		const updatedRequest = await prisma.bloodRequest.findUnique({
			where: { id },
			include: requestInclude,
		});
		res.status(200).json({
			ok: true,
			message: `Blood request marked ${nextStatus.toLowerCase()}`,
			data: updatedRequest,
		});
	} catch (err) {
		const message =
			err instanceof Error ? err.message : 'Could not update blood request';
		res.status(500).json({ ok: false, message });
	}
};
