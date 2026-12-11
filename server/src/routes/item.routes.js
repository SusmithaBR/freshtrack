import { Router } from 'express';
import {
  createItem,
  deleteItem,
  getItem,
  getStats,
  listItems,
  updateItem,
} from '../controllers/item.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createItemSchema,
  idParamSchema,
  listItemsQuerySchema,
  statsQuerySchema,
  updateItemSchema,
} from '../validators/item.validators.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: listItemsQuerySchema }), listItems);
router.post('/', validate({ body: createItemSchema }), createItem);
// Must come before "/:id" or Express would treat "stats" as an id.
router.get('/stats', validate({ query: statsQuerySchema }), getStats);
router.get('/:id', validate({ params: idParamSchema }), getItem);
router.patch('/:id', validate({ params: idParamSchema, body: updateItemSchema }), updateItem);
router.delete('/:id', validate({ params: idParamSchema }), deleteItem);

export default router;
