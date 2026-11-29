import { Router } from 'express';
import {
	createHospital,
	editHospital,
	getAllHospitals,
	getHospitalById,
} from '../controllers/hospital.controller.js';
import { admin, auth } from '../middlewares/auth.middleware.js';

const router: Router = Router();

router.get('/', getAllHospitals);
router.get('/:id', getHospitalById);

router.post('/new', createHospital);
router.post('/edit/:id', auth, admin, editHospital);

export default router;
