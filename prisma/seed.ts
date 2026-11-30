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
const requestOneId = '40000000-0000-4000-8000-000000000001';
const requestTwoId = '40000000-0000-4000-8000-000000000002';
const donationId = '50000000-0000-4000-8000-000000000001';

try {
	await prisma.hospital.upsert({
		where: { id: hospitalId },
		update: {},
		create: {
			id: hospitalId,
			name: 'Central Blood Center',
			city: 'Amman',
			contactPhone: '+962-6-555-0100',
		},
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

	await prisma.bloodRequest.upsert({
		where: { id: requestOneId },
		update: {},
		create: {
			id: requestOneId,
			patientName: 'Sample Patient One',
			bloodGroup: 'O_POSITIVE',
			units: 2,
			hospitalId,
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
			requiredBy: new Date('2027-02-01T12:00:00.000Z'),
			status: 'PENDING',
		},
	});

	await prisma.donation.upsert({
		where: { id: donationId },
		update: {},
		create: {
			id: donationId,
			donorId: donorOneId,
			requestId: requestOneId,
			units: 1,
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
} catch (error) {
	console.error('Database seeding failed:', error);
	process.exitCode = 1;
} finally {
	await prisma.$disconnect();
}
