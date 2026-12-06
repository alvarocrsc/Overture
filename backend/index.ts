import 'dotenv/config';
import app from './src/app';

const PORT = process.env['PORT'] ?? '3000';

app.listen(Number(PORT), '0.0.0.0');
