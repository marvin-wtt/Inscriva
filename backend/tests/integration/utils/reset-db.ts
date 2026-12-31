import prisma from './prisma.js';
import { truncateTables } from '../../../database/scripts/truncate.js';

export default () => truncateTables(prisma);
