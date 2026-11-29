import type { Request, Response } from 'express';
import { prismaClient as prisma } from '../lib/prisma.js';

export const getAllHospitals = async (
	_req: Request,
	res: Response,
): Promise<void> => {
	// SERVER TRY/CATCH(500) BLOCK
	try {
		const hospitals = await prisma.hospital.findMany();
		if (!hospitals) {
			res.status(404).json({
				ok: false,
				message: 'Error retreiving hospitals!!',
			});
			return;
		}
		if (hospitals.length === 0) {
			res.status(404).json({
				ok: false,
				message: 'No hospitals were found!!',
			});
			return;
		}
		////////////////////
		res.status(200).json({
			ok: true,
			message: 'hospitals retreived successfully!!',
			data: hospitals,
		});
	} catch (err) {
		const errMsg =
			err instanceof Error ? err.message : 'Something went wrong in server!!';
		res.status(500).json({ ok: false, message: errMsg });
	}
};

export const getHospitalById = async (
	req: Request,
	res: Response,
): Promise<void> => {
	// REQUSET VARIABLES
	const { id } = req.params as { id: string };

	// NON-SERVER LOGIC, BEFORE ANY DB OPERATIONS
	if (!id) {
		res.status(404).json({
			ok: false,
			message: 'id was not found!!',
		});
		//////////////////////
		return;
	}

	// SERVER TRY/CATCH(500) BLOCK
	try {
		const hospital = await prisma.hospital.findUnique({ where: { id } });
		if (!hospital) {
			res.status(404).json({
				ok: true,
				message: `hospital ${(id as string).slice(0, 8)}.. could not be found`,
			});
			///////////////////
			return;
		}

		res.status(200).json({
			ok: true,
			message: `hospital ${(id as string).slice(0, 8)}.. retreived successfully!!`,
			data: hospital,
		});
	} catch (err) {
		const errMsg =
			err instanceof Error ? err.message : 'Something went wrong in server!!';
		res.status(500).json({ ok: false, message: errMsg });
	}
};

export const createHospital = async (
	req: Request,
	res: Response,
): Promise<void> => {
	// REQUSET VARIABLES
	const { name, city, contactPhone } = req.body as {
		name: string;
		city: string;
		contactPhone: string;
	};
	// NON-SERVER LOGIC, BEFORE ANY DB OPERATIONS
	if (!name || !city || !contactPhone) {
		res.status(402).json({
			ok: false,
			message: 'Make sure you entered the name, city, and contact phone',
		});
		return;
	}
	// SERVER TRY/CATCH(500) BLOCK
	try {
		// const dbQuery = await prisma
		const newHospital = await prisma.hospital.create({
			data: { name, city, contactPhone },
		});
		/////////////////
		if (!newHospital) {
			res.status(500).json({
				ok: false,
				message: 'Could not create hospital',
			});
			return;
		}
		/////////////////
		res.status(200).json({
			ok: true,
			message: 'Hospital created successfull!!',
			data: newHospital,
		});
	} catch (err) {
		const errMsg =
			err instanceof Error ? err.message : 'Something went wrong in server!!';
		res.status(500).json({ ok: false, message: errMsg });
	}
};

export const editHospital = async (
	req: Request,
	res: Response,
): Promise<void> => {
	// REQUSET VARIABLES
	const { id } = req.params;
	// const { id } = req.params as { id: string };
	const update = req.body as object;

	// NON-SERVER LOGIC, BEFORE ANY DB OPERATIONS
	if (!id || typeof id !== 'string') {
		res.status(400).json({
			ok: false,
			message: 'Request param missing!!',
		});
		return;
	}

	// SERVER TRY/CATCH(500) BLOCK
	try {
		const editedHospital = await prisma.hospital.update({
			where: { id },
			data: update,
		});

		res.status(200).json({
			ok: true,
			message: 'Hospital Updated successfully!',
		});
	} catch (err) {
		const errMsg =
			err instanceof Error ? err.message : 'Something went wrong in server!!';
		res.status(500).json({ ok: false, message: errMsg });
	}
};

// export const tempMethod = async (
// 	req: Request,
// 	res: Response,
// ): Promise<void> => {
// 	// REQUSET VARIABLES
// 	// const { id } = req.params;

// 	// NON-SERVER LOGIC, BEFORE ANY DB OPERATIONS

// 	// SERVER TRY/CATCH(500) BLOCK
// 	try {
// 		// const dbQuery = await prisma
// 	} catch (err) {
// 		const errMsg =
// 			err instanceof Error ? err.message : 'Something went wrong in server!!';
// 		res.status(500).json({ ok: false, message: errMsg });
// 	}
// };
