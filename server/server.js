import express from "express";
import cors from "cors";

import userSrcCode from "./routes/userSrcCode.js";
import testenvconfig from "./routes/testenvconfig.js";
import nds from "./routes/nds.js"

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.use((req, res, next) => {
  res.set("Connection", "close");
  next();
});

app.use("/usersrc", userSrcCode);
app.use("/testenv", testenvconfig);
app.use("/ndsg", nds);

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));