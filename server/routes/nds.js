import { Router } from "express";
const router = Router();

// DS робить GET /usersrc
router.get("/", (req, res) => {
    console.log("DDDDD")
  res.json({
    status: "ok",
    message: "Hello from server",
    timestamp: Date.now(),
  });
});

export default router;