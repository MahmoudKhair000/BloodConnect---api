import 'dotenv/config';

import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
	throw new Error('DATABASE_URL is not defined');
}

const prisma = new PrismaClient({
	adapter: new PrismaPg({ connectionString }),
});

const password = process.env.SEED_PASSWORD || 'Password123!';
const passwordHash = await bcrypt.hash(password, 12);

const hospitalId = '10000000-0000-4000-8000-000000000001';
const adminId = '20000000-0000-4000-8000-000000000001';
const coordinatorId = '20000000-0000-4000-8000-000000000002';
const verifierId = '20000000-0000-4000-8000-000000000003';
const donorOneId = '30000000-0000-4000-8000-000000000001';
const donorTwoId = '30000000-0000-4000-8000-000000000002';
const donorThreeId = '30000000-0000-4000-8000-000000000003';
const donorFourId = '30000000-0000-4000-8000-000000000004';
const requestOneId = '40000000-0000-4000-8000-000000000001';
const requestTwoId = '40000000-0000-4000-8000-000000000002';
const requestThreeId = '40000000-0000-4000-8000-000000000003';
const requestFourId = '40000000-0000-4000-8000-000000000004';
const donationId = '50000000-0000-4000-8000-000000000001';
const bookedDonationOneId = '50000000-0000-4000-8000-000000000002';
const bookedDonationTwoId = '50000000-0000-4000-8000-000000000003';
const appointmentSlotOneId = '60000000-0000-4000-8000-000000000001';
const appointmentSlotTwoId = '60000000-0000-4000-8000-000000000002';
const appointmentSlotThreeId = '60000000-0000-4000-8000-000000000003';

const futureAppointment = (daysAhead: number) => {
	const appointment = new Date();
	appointment.setUTCDate(appointment.getUTCDate() + daysAhead);
	appointment.setUTCHours(9, 0, 0, 0);
	return appointment;
};

try {
	const hospital = await prisma.hospital.upsert({
		where: { id: hospitalId },
		update: {},
		create: {
			id: hospitalId,
			name: 'Central Blood Center',
			city: 'Amman',
			contactPhone: '+962-6-555-0100',
			inventory: { create: {} },
		},
	});

	const inventory = await prisma.hospitalInventory.findUniqueOrThrow({
		where: { id: hospital.inventoryId },
	});
	await prisma.inventoryStock.createMany({
		data: [
			'A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE',
			'AB_POSITIVE', 'AB_NEGATIVE', 'O_POSITIVE', 'O_NEGATIVE',
		].flatMap((bloodGroup) =>
			['WHOLE_BLOOD', 'RED_CELLS', 'PLATELETS', 'PLASMA'].map(
				(component) => ({
					inventoryId: inventory.id,
					bloodGroup: bloodGroup as
						| 'A_POSITIVE'
						| 'A_NEGATIVE'
						| 'B_POSITIVE'
						| 'B_NEGATIVE'
						| 'AB_POSITIVE'
						| 'AB_NEGATIVE'
						| 'O_POSITIVE'
						| 'O_NEGATIVE',
					component: component as
						| 'WHOLE_BLOOD'
						| 'RED_CELLS'
						| 'PLATELETS'
						| 'PLASMA',
				}),
			),
		),
		skipDuplicates: true,
	});
	await prisma.inventoryStock.updateMany({
		where: {
			inventoryId: inventory.id,
			bloodGroup: 'O_POSITIVE',
			component: 'RED_CELLS',
		},
		data: { availableUnits: 1 },
	});

	await prisma.staffMember.upsert({
		where: { email: 'admin@bloodconnect.local' },
		update: {},
		create: {
			id: adminId,
			firstName: 'Hospital',
			lastName: 'Admin',
			email: 'admin@bloodconnect.local',
			passwordHash,
			hospitalId,
			role: 'HOSPITAL_ADMIN',
			status: 'ACTIVE',
		},
	});

	await prisma.staffMember.upsert({
		where: { email: 'coordinator@bloodconnect.local' },
		update: {},
		create: {
			id: coordinatorId,
			firstName: 'Request',
			lastName: 'Coordinator',
			email: 'coordinator@bloodconnect.local',
			passwordHash,
			hospitalId,
			role: 'COORDINATOR',
			status: 'ACTIVE',
		},
	});

	await prisma.staffMember.upsert({
		where: { email: 'verifier@bloodconnect.local' },
		update: {},
		create: {
			id: verifierId,
			firstName: 'Medical',
			lastName: 'Verifier',
			email: 'verifier@bloodconnect.local',
			passwordHash,
			hospitalId,
			role: 'MEDICAL_VERIFIER',
			status: 'ACTIVE',
		},
	});

	await prisma.donor.upsert({
		where: { email: 'donor.one@bloodconnect.local' },
		update: {},
		create: {
			id: donorOneId,
			firstName: 'Lina',
			lastName: 'Ahmad',
			email: 'donor.one@bloodconnect.local',
			passwordHash,
			contactPhone: '+962-79-555-0101',
			status: 'ACTIVE',
			verificationStatus: 'VERIFIED',
			bloodGroup: 'O_POSITIVE',
		},
	});

	await prisma.donor.upsert({
		where: { email: 'donor.two@bloodconnect.local' },
		update: {},
		create: {
			id: donorTwoId,
			firstName: 'Omar',
			lastName: 'Hassan',
			email: 'donor.two@bloodconnect.local',
			passwordHash,
			contactPhone: '+962-79-555-0102',
			status: 'ACTIVE',
			verificationStatus: 'PENDING',
			bloodGroup: 'A_NEGATIVE',
		},
	});

	await prisma.donor.upsert({
		where: { email: 'donor.three@bloodconnect.local' },
		update: {},
		create: {
			id: donorThreeId,
			firstName: 'Maya',
			lastName: 'Khalil',
			email: 'donor.three@bloodconnect.local',
			passwordHash,
			contactPhone: '+962-79-555-0103',
			status: 'ACTIVE',
			verificationStatus: 'VERIFIED',
			bloodGroup: 'B_POSITIVE',
		},
	});

	await prisma.donor.upsert({
		where: { email: 'donor.four@bloodconnect.local' },
		update: {},
		create: {
			id: donorFourId,
			firstName: 'Yousef',
			lastName: 'Nasser',
			email: 'donor.four@bloodconnect.local',
			passwordHash,
			contactPhone: '+962-79-555-0104',
			status: 'ACTIVE',
			verificationStatus: 'VERIFIED',
			bloodGroup: 'AB_NEGATIVE',
		},
	});

	await prisma.bloodRequest.upsert({
		where: { id: requestOneId },
		update: {},
		create: {
			id: requestOneId,
			patientName: 'Sample Patient One',
			bloodGroup: 'O_POSITIVE',
			units: 2,
			hospitalId,
			createdAt: new Date('2026-11-28T08:00:00.000Z'),
			pendingAt: new Date('2026-11-28T08:00:00.000Z'),
			coordinatingAt: new Date('2026-11-28T12:00:00.000Z'),
			requiredBy: new Date('2027-01-15T12:00:00.000Z'),
			status: 'COORDINATING',
			candidates: {
				connect: [{ id: donorOneId }, { id: donorTwoId }],
			},
		},
	});

	await prisma.bloodRequest.upsert({
		where: { id: requestTwoId },
		update: {},
		create: {
			id: requestTwoId,
			patientName: 'Sample Patient Two',
			bloodGroup: 'A_NEGATIVE',
			units: 1,
			hospitalId,
			createdAt: new Date('2026-11-29T08:00:00.000Z'),
			pendingAt: new Date('2026-11-29T08:00:00.000Z'),
			requiredBy: new Date('2027-02-01T12:00:00.000Z'),
			status: 'PENDING',
		},
	});

	await prisma.bloodRequest.upsert({
		where: { id: requestThreeId },
		update: {},
		create: {
			id: requestThreeId,
			patientName: 'Sample Patient Three',
			bloodGroup: 'B_POSITIVE',
			units: 1,
			hospitalId,
			createdAt: new Date('2026-12-01T08:00:00.000Z'),
			pendingAt: new Date('2026-12-01T08:00:00.000Z'),
			requiredBy: new Date('2027-01-15T12:00:00.000Z'),
			status: 'PENDING',
			candidates: { connect: [{ id: donorThreeId }] },
		},
	});

	await prisma.bloodRequest.upsert({
		where: { id: requestFourId },
		update: {},
		create: {
			id: requestFourId,
			patientName: 'Sample Patient Four',
			bloodGroup: 'AB_NEGATIVE',
			units: 2,
			hospitalId,
			createdAt: new Date('2026-12-02T08:00:00.000Z'),
			pendingAt: new Date('2026-12-02T08:00:00.000Z'),
			coordinatingAt: new Date('2026-12-02T11:00:00.000Z'),
			requiredBy: new Date('2027-02-01T12:00:00.000Z'),
			status: 'COORDINATING',
			candidates: { connect: [{ id: donorFourId }] },
		},
	});

	const appointmentOneAt = futureAppointment(2);
	const appointmentTwoAt = futureAppointment(4);
	const appointmentThreeAt = futureAppointment(6);
	const appointmentOne = await prisma.appointmentSlot.upsert({
		where: { id: appointmentSlotOneId },
		update: { startsAt: appointmentOneAt, capacity: 3 },
		create: {
			id: appointmentSlotOneId,
			hospitalId,
			startsAt: appointmentOneAt,
			capacity: 3,
		},
	});
	await prisma.appointmentSlot.upsert({
		where: { id: appointmentSlotTwoId },
		update: { startsAt: appointmentTwoAt, capacity: 2 },
		create: {
			id: appointmentSlotTwoId,
			hospitalId,
			startsAt: appointmentTwoAt,
			capacity: 2,
		},
	});
	await prisma.appointmentSlot.upsert({
		where: { id: appointmentSlotThreeId },
		update: { startsAt: appointmentThreeAt, capacity: 4 },
		create: {
			id: appointmentSlotThreeId,
			hospitalId,
			startsAt: appointmentThreeAt,
			capacity: 4,
		},
	});

	await prisma.donation.upsert({
		where: { id: donationId },
		update: {},
		create: {
			id: donationId,
			donorId: donorOneId,
			hospitalId,
			requestId: requestOneId,
			bloodGroup: 'O_POSITIVE',
			component: 'RED_CELLS',
			units: 1,
			status: 'VERIFIED',
			createdAt: new Date('2026-11-28T10:00:00.000Z'),
			scheduledAt: new Date('2026-11-28T10:00:00.000Z'),
			donatedAt: new Date('2026-11-29T10:00:00.000Z'),
			collectedAt: new Date('2026-11-29T10:00:00.000Z'),
			verifiedAt: new Date('2026-11-29T11:00:00.000Z'),
			expiresAt: new Date('2027-03-29T10:00:00.000Z'),
		},
	});

	await prisma.donation.upsert({
		where: { id: bookedDonationOneId },
		update: {
			appointmentSlotId: appointmentOne.id,
			scheduledAt: appointmentOne.startsAt,
		},
		create: {
			id: bookedDonationOneId,
			donorId: donorThreeId,
			hospitalId,
			requestId: requestThreeId,
			appointmentSlotId: appointmentOne.id,
			bloodGroup: 'B_POSITIVE',
			component: 'WHOLE_BLOOD',
			units: 1,
			status: 'SCHEDULED',
			scheduledAt: appointmentOne.startsAt,
		},
	});

	await prisma.donation.upsert({
		where: { id: bookedDonationTwoId },
		update: {
			appointmentSlotId: appointmentOne.id,
			scheduledAt: appointmentOne.startsAt,
		},
		create: {
			id: bookedDonationTwoId,
			donorId: donorFourId,
			hospitalId,
			requestId: requestFourId,
			appointmentSlotId: appointmentOne.id,
			bloodGroup: 'AB_NEGATIVE',
			component: 'WHOLE_BLOOD',
			units: 1,
			status: 'SCHEDULED',
			scheduledAt: appointmentOne.startsAt,
		},
	});

	console.log('Database seeded successfully.');
	console.log(`Seed account password: ${password}`);
	console.log('Seed staff accounts:');
	console.log('  admin@bloodconnect.local');
	console.log('  coordinator@bloodconnect.local');
	console.log('  verifier@bloodconnect.local');
	console.log('Seed donor accounts:');
	console.log('  donor.one@bloodconnect.local');
	console.log('  donor.two@bloodconnect.local');
	console.log('  donor.three@bloodconnect.local');
	console.log('  donor.four@bloodconnect.local');
} catch (error) {
	console.error('Database seeding failed:', error);
	process.exitCode = 1;
} finally {
	await prisma.$disconnect();
}
