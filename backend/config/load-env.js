import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
