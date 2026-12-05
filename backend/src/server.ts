import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

const app = createApp();

// Serverless compatibility (Vercel): connect lazily on first invocation if not running standalone
if (!process.env.VERCEL) {
  connectDB()
    .then(() => {
      app.listen(env.PORT, () => {
        console.log(`Clinical Scheduling API listening on http://localhost:${env.PORT}/api/v1`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
} else {
  void connectDB();
}

export default app;
