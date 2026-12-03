import { Router } from 'express';
import {
	getAllStaff,
	addStaffMember,
	getStaffMember,
	editStaffMember,
	getHospitalStaff,
	loginStaffMember,
	updateStaffRole,
	updateStaffStatus,
} from '../controllers/staff.controller.js';
import { admin, auth } from '../middlewares/auth.middleware.js';

const router: Router = Router();

router.get('/', getAllStaff);
router.get('/hospital/:hid', getHospitalStaff);
router.get('/member/:id', getStaffMember);

router.post('/new', auth, admin, addStaffMember);
router.post('/login', loginStaffMember);
router.post('/edit/:id', editStaffMember);

router.put('/status/:action/:id', auth, admin, updateStaffStatus);

router.patch(
	'/role/admin/:id',
	(req, _res, next) => {
		req.params.role = 'admin';
		next();
	},
	updateStaffRole,
);
router.patch('/role/:role/:id', auth, admin, updateStaffRole);

export default router;
