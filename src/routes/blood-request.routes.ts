import { Router } from 'express';
import {
	acceptRequest,
	createAppointmentOption,
	createRequest,
	editRequest,
	getAllRequests,
	getRequest,
	getRequestAppointments,
	updateRequestStatus,
} from '../controllers/blood-request.controller.js';
import { auth } from '../middlewares/auth.middleware.js';

const router: Router = Router();

router.get('/', getAllRequests);

router.get('/:id/appointments', getRequestAppointments);

router.get('/:id', getRequest);

router.post('/appointments', auth, createAppointmentOption);

router.post('/new', auth, createRequest);

router.post('/:id/accept', auth, acceptRequest);

router.patch('/edit/:id', auth, editRequest);

router.patch('/:id/:status', auth, updateRequestStatus);

export default router;
