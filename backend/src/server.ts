import "./config/loadEnv";
import app from "./app";
import { env } from "./config/env";

app.listen(env.port, () => {
  // eslint-disable-next-line no-console
  console.log(`Gym API listening on port ${env.port} (${env.nodeEnv})`);
});
