import 'dotenv/config';
import { createApp } from './createApp.js';

const app = createApp();
const PORT = Number(process.env.SERVER_PORT) || 3001;

app.listen(PORT, () => {
  console.log(`TripleAuth — API sur http://localhost:${PORT}`);
});
