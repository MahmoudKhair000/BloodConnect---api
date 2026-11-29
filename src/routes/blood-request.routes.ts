import { Router } from 'express';
import {
	createRequest,
	getAllRequests,
	getRequest,
} from '../controllers/blood-request.controller.js';

const router: Router = Router();

router.get('/', getAllRequests);

router.get('/:id', getRequest);

router.post('/new', createRequest);

export default router;
