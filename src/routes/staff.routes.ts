import { Router } from 'express';
import {
	suspend,
	activate,
	makeAdmin,
	inactivate,
	getAllStaff,
	makeVerifier,
	addStaffMember,
	getStaffMember,
	editStaffMember,
	makeCoordinator,
	getHospitalStaff,
	loginStaffMember,
} from '../controllers/staff.controller.js';
import { admin, auth } from '../middlewares/auth.middleware.js';

const router: Router = Router();

/* Account Status Control */
// Get all staff
router.get('/', getAllStaff);
// get hospital staff
router.get('/hospital/:hid', getHospitalStaff);
// get individual staff member
router.get('/member/:id', getStaffMember);

/* Account Status Control */
// Sign up
router.post('/new', auth, admin, addStaffMember);
// Sign in
router.post('/login', loginStaffMember);
// edit staff member info
router.post('/edit/:id', editStaffMember);

/* Account Status Control */
// Suspend staff member
router.put('/status/suspend/:id', auth, admin, suspend);
// Activate staff member
router.put('/status/activate/:id', auth, admin, activate);
// Inactivate staff member
router.put('/status/inactivate/:id', auth, admin, inactivate);

/* Account Role Control */
// Edit role to hopital admin
router.patch('/role/admin/:id', /*auth, admin,*/ makeAdmin);
// Edit role to verifier
router.patch('/role/verifier/:id', auth, admin, makeVerifier);
// Edit role to coordinator
router.patch('/role/coordinator/:id', auth, admin, makeCoordinator);

export default router;
