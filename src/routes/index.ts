import { Router } from 'express'
import productRoutes from '../modules/product/product.route'
import reviewRoutes from '../modules/review/review.route'

const router = Router()

router.use('/products', productRoutes)
router.use('/', reviewRoutes)

export default router
