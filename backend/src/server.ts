

import { app } from "./app.js";

import { db } from "./config/db.js";


await db.$connect();






const server = app.listen(Number(process.env.PORT) || 3000, "127.0.0.1", () =>
  console.log("API FONNO: http://localhost:3000/api"),
);

for (const event of ["SIGINT", "SIGTERM"])
  process.on(event, () => {


    server.close(() => {
      void db.$disconnect().then(() => process.exit(0));
    });
  });
